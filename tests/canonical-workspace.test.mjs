import {assessment} from "./fixtures/assessments.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeWorkspace, selectWorkspaceInput, sourceIdentity } from "../packages/application/src/workspace-state.ts";
import { createMemoryWorkspaceRepository } from "../packages/data/src/workspace-repository.ts";
import { submitHomeSearch, startHomeWorkspace, refineHomeWorkspace, getHomeWorkspace, showHomeWorkspace } from "../packages/application/src/home-workspace.ts";
import { accumulatedRankingInputSchema } from "../packages/application/src/sourced-evidence.ts";

const reviewedAt="2026-12-18T18:00:00.000Z";
const source=(id,publisher="Fixture")=>({publisher,recordId:id,url:"https://example.org/homes/"+encodeURIComponent(id),observedAt:reviewedAt});
const claim=(id,key,value,category="feature",publisher="Fixture")=>({key,label:key,value,category,qualifier:"reported",source:source(id,publisher)});
const property=(i,patio)=>({address:"Synthetic home "+i,city:"Oakland",state:"CA",source:source(String(i)),bedrooms:4,bathrooms:3,squareFeet:2100,garageSpaces:2,
  dossier:{claims:[claim(String(i),"listingStatus","for sale","market"),...(patio===undefined?[]:[assessment(source(String(i)),criteria[1],patio?"supports":"refutes","Explicit source patio observation")])]}});
const criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"Beds",target:"3",importance:"must"},
 {id:"patio",field:"qualitative",comparison:"requires-verification",userText:"Patio",target:"Has a patio",importance:"must"}];
const input=properties=>({properties,criteria,reviewedAt});
const payload=r=>r.structuredContent;
const revise=(s,operations)=>payload(refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations}));

test("canonical state round trip preserves evidence, ordering, provenance and caller isolation",()=>{
 const raw=accumulatedRankingInputSchema.parse(input([property(1,true),property(2)]));
 const state=normalizeWorkspace(raw);
 assert.equal(Object.keys(state.records).length,2);
 assert.equal(state.records[sourceIdentity(raw.properties[0].source)].dossier.claims,undefined);
 assert.equal(state.observations[sourceIdentity(raw.properties[0].source)].length,2);
 assert.deepEqual(selectWorkspaceInput(state),raw);
 const clone=selectWorkspaceInput(state);clone.properties[0].dossier.claims[1].assessment.polarity="refutes";
 assert.equal(selectWorkspaceInput(state).properties[0].dossier.claims[1].assessment.polarity,"supports");
 assert.notEqual(sourceIdentity({publisher:"A:B",recordId:"C"}),sourceIdentity({publisher:"A",recordId:"B:C"}));
});

test("workspace repository clones values, compare-and-swaps, renews on read and expires",()=>{
 let now=0;const repo=createMemoryWorkspaceRepository({ttlMs:10,now:()=>now});
 const original={revision:1,items:[1]};repo.create("a",original); original.items.push(9);
 const row=repo.read("a");row.items.push(2);assert.deepEqual(repo.read("a").items,[1]);
 repo.replace("a",1,{revision:2,items:[1,2]});
 assert.throws(()=>repo.replace("a",1,{revision:2,items:[]}),/STALE/);
 now=9;assert.equal(repo.read("a").revision,2);now=18;assert.equal(repo.read("a").revision,2);
 now=29;assert.equal(repo.read("a"),undefined);
});

test("staged 29 discovered / 25 full / 4 metadata: no early widget or false complete handoff",()=>{
 const all=Array.from({length:29},(_,i)=>property(i+1,i===2?true:undefined));
 const identities=all.map(p=>p.source);
 const discoveryPasses=["broad","targeted","complementary"].map((kind,i)=>({id:kind,kind,sourceLabel:"Fixture "+kind,outcome:"completed",
   candidates:identities.slice(i*10,(i+1)*10).map(({publisher,recordId})=>({publisher,recordId}))}));
 const candidates=all.map(p=>({address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,discoveredFields:["address"],...(Number(p.source.recordId)>25?{omittedReason:"Metadata only in fixture"}:{})}));
 let s=payload(startHomeWorkspace({...input(all.slice(0,12)),discoveryPasses,discoveryAudit:{candidates}},true));
 assert.equal(s.workspace.phase,"collecting");
 assert.throws(()=>showHomeWorkspace({sessionId:s.workspace.sessionId}),/DISCOVERY_IN_PROGRESS/);
 s=revise(s,[{type:"append-discovery",properties:all.slice(12,24)}]);
 s=revise(s,[{type:"append-discovery",properties:all.slice(24,25)}]);
 assert.equal(s.discoveryReceipt.fullRecords,25);
 assert.equal(s.discoveryReceipt.metadataOnly,4);
 assert.equal(s.discoveryReceipt.reportedPassIdentities,29);
 assert.equal(s.discoveryReceipt.unaccounted.length,0);
 assert.throws(()=>revise(s,[{type:"complete-discovery"}]),/DISCOVERY_INCOMPLETE/);
 assert.equal(payload(getHomeWorkspace({sessionId:s.workspace.sessionId})).workspace.revision,s.workspace.revision);
 s=revise(s,[{type:"complete-discovery",limitation:"Four metadata-only candidates; coverage unknown"}]);
 const shown=showHomeWorkspace({sessionId:s.workspace.sessionId});
 assert.deepEqual(payload(shown),s);
 assert.equal(s.workspace.phase,"partial");
 assert.equal(s.decisionView.counts.evaluated,25);
 assert.equal(s.decisionView.counts.eligible,1);
 assert.equal(s.decisionView.orders["best-match"][0],sourceIdentity(all[2].source));
 assert.match(shown.content[0].text,/source-reported-support/);
 const detail=s.results.find(r=>r.decision.property.sourceId==="3").decision.criteria.find(c=>c.criterion.id==="patio");
 assert.equal(detail.status,"verified");
 assert.equal(detail.reportStatus,"source-reported-support");
 assert.equal(detail.evidence[0].source.reference,"3");
 assert.equal(detail.featureReports[0].sourceText,"Explicit source patio observation");
});

test("deck-only, negative and conflicting reports never become supported patios; atomic snapshots agree",()=>{
 const deck=property(1);deck.dossier.claims.push(claim("1","deck",true));
 const negative=property(2,false);const positive=property(3,true);
 let s=payload(startHomeWorkspace(input([deck,negative,positive])));
 const detail=id=>s.results.find(r=>r.decision.property.sourceId===id).decision.criteria.find(c=>c.criterion.id==="patio");
 assert.equal(detail("1").reportStatus,undefined);
 assert.equal(detail("2").reportStatus,"source-reported-refutation");
 assert.equal(detail("2").status,"contradicted");
 assert.equal(detail("3").reportStatus,"source-reported-support");
 assert.equal(detail("3").status,"verified");
 s=revise(s,[{type:"attach-evidence",propertySourceId:"3",propertyPublisher:"Fixture",claim:assessment(source("3"),criteria[1],"refutes","No patio.")}]);
 assert.equal(detail("3").status,"conflicting");assert.equal(detail("3").reportStatus,"conflicting-reports");
 assert.equal(detail("3").evidence.length,2);
 assert.equal(s.decisionView.counts.eligible,0);
 assert.deepEqual(payload(getHomeWorkspace({sessionId:s.workspace.sessionId})),s);
});

test("complete staged handoff still does not imply market coverage",()=>{
 const p=property(1,true);
 const discoveryPasses=["broad","targeted","complementary"].map(kind=>({id:kind,kind,sourceLabel:kind,outcome:"completed",candidates:[{publisher:p.source.publisher,recordId:p.source.recordId}]}));
 let s=payload(startHomeWorkspace({...input([p]),discoveryPasses,discoveryAudit:{candidates:[{address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,discoveredFields:["address"]}]}},true));
 s=revise(s,[{type:"complete-discovery"}]);
 assert.equal(s.workspace.phase,"ready");assert.equal(s.discoveryReceipt.marketCoverage,"unknown");
 assert.deepEqual(payload(showHomeWorkspace({sessionId:s.workspace.sessionId})),s);
});

test("generic patio report cannot establish a compound patio requirement",()=>{
 const data=input([property(1,true)]);
 data.criteria=[...criteria.slice(0,1),{...criteria[1],userText:"Covered patio with garden",target:"Covered patio with garden"}];
 const s=payload(startHomeWorkspace(data));
 const detail=s.results[0].decision.criteria.find(c=>c.criterion.id==="patio");
 assert.equal(detail.reportStatus,undefined);assert.equal(detail.status,"unknown");
 assert.equal(detail.evidence.length,0);assert.equal(detail.featureReports,undefined);
});

test("audit regression: US asking amount defaults to USD; exact attributed enrichment is atomic and non-destructive",()=>{
 const p=property(1);
 const raw=claim("1","askingPrice",2488000,"price");
 p.dossier.claims.push(raw);
 let s=payload(startHomeWorkspace(input([p]),true));
 assert.equal(s.results[0].askingPrice.status,"resolved");assert.equal(s.results[0].askingPrice.amount,2488000);
 assert.equal(s.results[0].askingPrice.currency,"USD");assert.equal(s.results[0].askingPrice.currencyAssumed,true);assert.equal(s.decisionView.valuePick,null);
 assert.equal(s.handoffWarnings.length,0);
 s=revise(s,[{type:"attach-evidence",propertyPublisher:"Fixture",propertySourceId:"1",claim:{...raw,units:"USD",sourceText:"USD 2,488,000"}}]);
 assert.equal(s.results[0].askingPrice.status,"resolved");assert.equal(s.results[0].askingPrice.currency,"USD");
 assert.equal(s.handoffWarnings.length,0);
 assert.equal(s.properties[0].dossier.claims.filter(c=>c.key==="askingPrice").length,2);
 assert.throws(()=>revise(s,[{type:"attach-evidence",propertyPublisher:"Fixture",propertySourceId:"1",claim:{...raw,units:"USD",sourceText:"USD 2,488,000"}}]),/Duplicate evidence/);
});

test("audit regression: keep combined room counts, exclude proposed project from recommendations, don't infer from guest suite",()=>{
 const p=property(1);
 delete p.bedrooms;delete p.bathrooms;
 p.dossier.claims.push(claim("1","combinedBedrooms",4,"physical"),claim("1","combinedBathrooms",3,"physical"),claim("1","condition","Separate guest suite with kitchenette","condition"));
 const project=property(2);project.dossier.claims.push(claim("2","condition","Proposed 5 bed, 4 bath project only. Verify permits and plans.","condition"));
 const s=payload(startHomeWorkspace(input([p,project])));
 assert.deepEqual(s.decisionView.groups.unverified,[sourceIdentity(p.source)]);
 assert.deepEqual(s.decisionView.groups["proposed-or-land-only"],[sourceIdentity(project.source)]);
 const actual=s.results.find(r=>r.decision.property.sourceId==="1");
 assert.equal(actual.dwelling.combinedBedrooms.value,4);assert.equal(actual.dwelling.combinedBathrooms.value,3);
 assert.equal(actual.decision.criteria[0].status,"verified");assert.match(actual.decision.criteria[0].caveat,/combined buildings/);
 const plan=s.results.find(r=>r.decision.property.sourceId==="2");
 assert.equal(plan.eligibility,"excluded");assert.equal(plan.livingArea,null);
 assert.equal(plan.decision.criteria[0].status,"unknown");
 assert.match(plan.decision.dataWarnings.join(" "),/not established existing home/);
});

test("audit regression: attributed patio text supports fit, not physical verification; preserve original wording through enrichment",()=>{
 const p=property(1);const raw=claim("1","patio","Patio");
 p.dossier.claims.push(raw);
 let s=payload(startHomeWorkspace(input([p]),true));
 assert.equal(s.results[0].decision.criteria[1].status,"unknown");
 assert.equal(s.handoffWarnings[0].claimKey,"patio");
 s=revise(s,[{type:"attach-evidence",propertyPublisher:"Fixture",propertySourceId:"1",claim:assessment(source("1"),criteria[1],"supports","Patio & porch: Patio")}]);
 assert.equal(s.results[0].decision.criteria[1].reportStatus,"source-reported-support");
 assert.equal(s.results[0].decision.criteria[1].status,"verified");
 assert.equal(s.properties[0].dossier.claims.filter(c=>c.key==="patio"||c.assessment).length,2);
});

test("an amount-only report with another listing's currency is not resolved",async()=>{
 const {resolveAskingPrice}=await import("../packages/application/src/asking-price.ts");
 const a=claim("1","askingPrice",100000,"price");
 const b={...a,source:source("2"),units:"USD"};
 assert.equal(resolveAskingPrice([a,b]).status,"unknown");
 assert.equal(resolveAskingPrice([a,{...a,value:200000}]).amount,null);
});

test("HL-020 single call retains all 30 full records and publishes only the final revision",()=>{
  const all=Array.from({length:30},(_,i)=>property(i+1,i===0?true:undefined));
  const discoveryPasses=["broad","targeted","complementary"].map((kind,i)=>({id:kind,kind,sourceLabel:kind,outcome:"completed",
    candidates:all.slice(i*10,(i+1)*10).map(p=>({publisher:p.source.publisher,recordId:p.source.recordId}))}));
  const candidates=all.map(p=>({address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,discoveredFields:["address"]}));
  const s=payload(submitHomeSearch({...input(all),discoveryPasses,discoveryAudit:{candidates}}));
  assert.equal(s.workspace.phase,"ready");
  assert.equal(s.workspace.revision,1);
  assert.equal(s.discoveryReceipt.fullRecords,30);
  assert.equal(s.discoveryReceipt.marketCoverage,"unknown");
  assert.equal(s.decisionView.counts.eligible,1);
  assert.deepEqual(payload(getHomeWorkspace({sessionId:s.workspace.sessionId})),s);
  assert.deepEqual(payload(showHomeWorkspace({sessionId:s.workspace.sessionId})),s);
});
test("HL-020 30 identities / 2 records: one widget-ready partial revision, never false coverage",()=>{
  const all=Array.from({length:30},(_,i)=>property(i+1));
  const discoveryPasses=[{id:"broad",kind:"broad",sourceLabel:"Synthetic connector",outcome:"completed",
    candidates:all.map(p=>({publisher:p.source.publisher,recordId:p.source.recordId}))}];
  const partial=submitHomeSearch({...input(all.slice(0,2)),discoveryPasses});
  const s=payload(partial);
  assert.equal(s.workspace.phase,"partial");
  assert.equal(s.workspace.revision,1);
  assert.equal(s.discoveryReceipt.fullRecords,2);
  assert.equal(s.discoveryReceipt.reportedPassIdentities,30);
  assert.equal(s.discoveryReceipt.unaccounted.length,28);
  assert.match(s.workspace.discoveryLimitation,/28 reported identities not saved/);
  assert.match(partial.content[0].text,/28 reported identities not saved/);
  assert.deepEqual(payload(showHomeWorkspace({sessionId:s.workspace.sessionId})),s);
  const metadata=all.map(p=>({address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,discoveredFields:["address"]}));
  const m=payload(submitHomeSearch({...input(all.slice(0,2)),discoveryPasses,discoveryAudit:{candidates:metadata}}));
  assert.equal(m.workspace.phase,"partial");
  assert.equal(m.discoveryReceipt.unaccounted.length,0);
  assert.equal(m.discoveryReceipt.metadataOnly,28);
  assert.equal(m.decisionView.counts.evaluated,2);
  assert.match(m.workspace.discoveryLimitation,/28 metadata-only/);
});
test("HL-020 unreported discovery and dropped known fields remain explicitly partial",()=>{
  const p=property(1,true);
  const n=payload(submitHomeSearch(input([p])));
  assert.equal(n.workspace.phase,"partial");
  assert.equal(n.discoveryReceipt.reportedPassIdentities,null);
  assert.match(n.workspace.discoveryLimitation,/No search-pass trace/);
  const discoveryPasses=["broad","targeted","complementary"].map(kind=>({id:kind,kind,sourceLabel:kind,outcome:"completed",candidates:[{publisher:p.source.publisher,recordId:p.source.recordId}]}));
  const candidate={address:p.address,publisher:p.source.publisher,recordId:p.source.recordId,discoveredFields:["address","askingPrice"]};
  const dropped=payload(submitHomeSearch({...input([p]),discoveryPasses,discoveryAudit:{candidates:[candidate]}}));
  assert.equal(dropped.workspace.phase,"partial");
  assert.match(dropped.workspace.discoveryLimitation,/Discovered fields not fully transferred/);
});

// Synthetic reproduction: two retained homes, no recommendation because
// transaction/status is unknown or conflicting, and a missing qualitative check.
test("HL-020 live regression: nonempty default gallery, canonical prose and exact warning data",async()=>{
 const {chooseGalleryGroup}=await import("../packages/application/src/decision-view.ts");
 const a=property(1), b=property(2);
 a.dossier.claims=[claim("1","listingStatus","Active","market"),claim("1","askingPrice",2400000,"price"),assessment(source("1"),criteria[1],"supports","Patio"),claim("1","patio","Patio")];
 b.dossier.claims=[claim("2","listingStatus","For sale","market"),claim("2","listingStatus","Sold","market","Another publisher"),claim("2","askingPrice",1295000,"price")];
 const r=submitHomeSearch(input([a,b]));const s=payload(r);
 assert.equal(s.decisionView.counts.recommended,0);
 assert.equal(s.decisionView.counts.eligible,1);
 assert.equal(s.decisionView.presentation.defaultGroup,"unknown-status");
 assert.equal(s.decisionView.groups["unknown-status"].length,2);
 assert.match(s.decisionSummary.text,/No recommended source-reported opportunities yet/);
 assert.match(s.decisionSummary.text,/Saved alternative, not recommended/);
 assert.match(s.decisionSummary.text,/transaction is not established/);
 assert.match(s.decisionSummary.text,/Listing-status reports conflict/);
 assert.match(s.decisionSummary.text,/USD assumed/);
 assert.ok(r.content[0].text.startsWith("USER-FACING CANONICAL SUMMARY"));
 assert.ok(r.content[0].text.includes(s.decisionSummary.text));
 assert.equal(s.decisionSummary.revision,s.workspace.revision);
 assert.equal(s.handoffWarnings.length,1);
 assert.equal(s.handoffWarnings[0].code,"missing-feature-wording");
 assert.equal(s.handoffWarnings[0].sourceText,null);
 assert.deepEqual(payload(getHomeWorkspace({sessionId:s.workspace.sessionId})),s);
 const sections=[{id:"recommended",count:0},{id:"unknown-status",count:2},{id:"all",count:2}];
 assert.equal(chooseGalleryGroup(sections,"recommended"),"unknown-status");
 assert.equal(chooseGalleryGroup(sections,"all"),"all");
 assert.equal(chooseGalleryGroup([{id:"recommended",count:0},{id:"sold",count:2},{id:"all",count:2}]),"all");
 assert.equal(chooseGalleryGroup([{id:"recommended",count:1},{id:"unknown-status",count:2},{id:"all",count:3}]),"recommended");
});

test("canonical summary distinguishes recommended opportunities from fully supported requirements",()=>{
 const r=submitHomeSearch(input([property(1,true),property(2)]));const s=payload(r);
 assert.equal(s.decisionView.presentation.defaultGroup,"recommended");
 assert.equal(s.decisionView.presentation.recommendedEligible,1);
 assert.match(s.decisionSummary.text,/1 unverified candidate requiring further evidence/);
 assert.equal(s.decisionView.counts.recommended,1);
 assert.equal(s.decisionView.groups.unverified.length,1);
 assert.match(s.decisionSummary.text,/not recommended/);
 assert.doesNotMatch(s.decisionSummary.text,/meets all requirements/);
});


test("HL-020 latest audit: listed price alias preserved, combined floor area separate, explicit patio source-supported", async()=>{
 const {groupReportedPrices}=await import("../clients/chatgpt/property-evidence.ts");
 const {dwellingDescription}=await import("../packages/application/src/dwelling-context.ts");
 const a=property(1,true), b=property(2,true);
 const ask={...claim("1","price",900000,"price"),label:"Listed price",units:"USD",sourceText:"$900,000"};
 a.dossier.claims.push(ask);
 b.dossier.claims.push({...claim("2","price",899000,"price"),label:"Listed price",units:"USD",sourceText:"$899,000"});
 b.bedrooms=3; b.bathrooms=3; delete b.squareFeet;
 b.dossier.claims.push(claim("2","combinedBedrooms",5,"physical"),claim("2","combinedBathrooms",5,"physical"),
   {...claim("2","combinedArea",2802,"physical"),units:"sq ft"},
   claim("2","condition","Separate guest unit","condition"));
 const area={id:"area",field:"squareFeet",comparison:"at-least",threshold:2000,userText:"Living area",target:"2000",importance:"must"};
 const r=submitHomeSearch({...input([a,b]),criteria:[...criteria,area]}); const s=payload(r);
 const [first,second]=["1","2"].map(id=>s.results.find(x=>x.decision.property.sourceId===id));
 assert.equal(first.askingPrice.amount,900000); assert.equal(first.askingPrice.currency,"USD"); assert.equal(first.askingPrice.effectiveDate,null);
 assert.equal(second.askingPrice.amount,899000);
 assert.deepEqual(s.properties[0].dossier.claims.find(c=>c.key==="price"),ask);
 assert.equal(groupReportedPrices([ask]).purchase.length,1);
 assert.equal(first.eligibility,"eligible"); assert.equal(second.eligibility,"eligible");
 assert.equal(second.dwelling.combinedArea.value,2802); assert.equal(second.livingArea,null);
 assert.match(dwellingDescription(second.dwelling),/2,802 sq ft; main residence: 3 bedrooms · 3 bathrooms · living area unknown/);
 assert.match(r.content[0].text,/USD 900000/); assert.match(s.decisionView.presentation.explanations.find(x=>x.address===b.address).dwellingDescription,/2,802 sq ft/);
 assert.equal(s.handoffWarnings.length,0);
 assert.deepEqual(payload(showHomeWorkspace({sessionId:s.workspace.sessionId})),s);
});

test("generic price is not guessed, combined area units and disagreement remain unresolved",async()=>{
 const {resolveAskingPrice}=await import("../packages/application/src/asking-price.ts");
 const {dwellingContext}=await import("../packages/application/src/dwelling-context.ts");
 const p=property(1); const generic={...claim("1","price",900000,"price"),units:"USD",label:"Price"};
 p.dossier.claims.push(generic);
 const s=payload(submitHomeSearch(input([p])));
 assert.equal(s.results[0].askingPrice.status,"unknown");
 assert.equal(s.handoffWarnings[0].code,"unrecognized-price-semantics");
 for(const label of ["Sold price","Estimated value","Monthly fee","Previous list price"])
   assert.equal(resolveAskingPrice([{...generic,label}]).status,"unknown");
 assert.equal(resolveAskingPrice([{...generic,label:"Listed price",qualifier:"historical"}]).status,"unknown");
 const area={...claim("1","combinedArea",2802,"physical"),units:"sq ft"};
 assert.equal(dwellingContext([{...area,units:undefined}]).combinedArea.value,null);
 assert.equal(dwellingContext([area,{...area,value:2900}]).combinedArea.value,null);
});

test("bound source assessment supports fit; unbound feature has no polarity",()=>{
 const p=property(1);p.dossier.claims.push(assessment(source("1"),criteria[1],"supports","Patio: yes"),{...claim("1","sunset view",true),sourceText:"Sunset view"});
 const s=payload(submitHomeSearch({...input([p]),criteria:[criteria[1],{...criteria[1],id:"sunset view",userText:"sunset view",target:"sunset view"}]}));
 assert.deepEqual(s.results[0].decision.criteria.map(c=>c.status),["verified","unknown"]);
});

test("44-record live audit regression: statusConflict is consumed, unknown inventory is audited, value pick excludes conflict",()=>{
 const items=Array.from({length:44},(_,i)=>property(i+1,i<4?true:undefined));
 const [a,b,c,d,e]=items;
 a.dossier.claims.push(claim("1","statusConflict","Pending","market"),{...claim("1","askingPrice",900000,"price"),units:"USD"});
 b.dossier.claims.push({...claim("2","askingPrice",2488000,"price"),units:"USD"});
 for(const p of [c,d,e])p.dossier.claims[0].value="Sold";
 for(const p of items.slice(5))p.dossier.claims=p.dossier.claims.filter(x=>x.category!=="market");
 const s=payload(submitHomeSearch(input(items)));
 assert.equal(s.properties.length,44);
 assert.equal(s.decisionView.counts.eligible,4);
 assert.equal(s.decisionView.counts.recommended,1);
 assert.equal(s.decisionView.groups.sold.length,3);
 assert.equal(s.decisionView.groups["unknown-status"].length,40);
 assert.equal(s.marketStatusAudit.counts.missing,39);
 assert.equal(s.marketStatusAudit.counts.conflicting,1);
 assert.equal(s.marketStatusAudit.supported,4);
 assert.equal(s.decisionView.valuePick,null);
 const conflicting=s.results.find(r=>r.decision.property.sourceId==="1");
 assert.equal(conflicting.opportunity.status,"conflicting");
 assert.equal(conflicting.opportunity.actionable,false);
 assert.equal(conflicting.eligibility,"eligible");
 assert.deepEqual(conflicting.opportunity.statusReports.map(x=>x.value),["for sale","Pending"]);
 assert.deepEqual(s.properties[0].dossier.claims,a.dossier.claims);
 assert.equal(s.investigationPlan[0].propertySourceId,"1");
 assert.equal(s.investigationPlan[0].criterionId,"__homelens_market_status__");
 assert.ok(s.investigationPlan.length<=3);
 assert.match(s.decisionSummary.text,/39 lack status claims/);
 assert.deepEqual(payload(showHomeWorkspace({sessionId:s.workspace.sessionId})),s);
 const after=revise(s,[{type:"record-investigation-attempt",propertySourceId:"1",propertyPublisher:"Fixture",criterionId:"__homelens_market_status__",outcome:"not-found"}]);
 assert.ok(!after.investigationPlan.some(x=>x.propertySourceId==="1"&&x.criterionId==="__homelens_market_status__"));
 assert.equal(after.marketStatusAudit.counts.conflicting,1);
});

test("market semantics distinguish missing, unknown, historical, unrecognized and explicit conflict without inferring sale",()=>{
 const list=Array.from({length:8},(_,i)=>property(i+1,true));
 const set=(i,key,value,qualifier="reported",category="market")=>list[i].dossier.claims=[{...claim(String(i+1),key,value,category),qualifier},list[i].dossier.claims[1]];
 set(0,"status","For sale");set(1,"listingStatus","Not for sale");
 set(2,"listingStatus","For sale", "historical");set(3,"marketStatus","unknown");
 set(4,"listingStatus","Possibly for sale");set(5,"weirdStatus","For sale");
 set(6,"marketStatus","For sale","conflicting");set(7,"statusConflict","Pending");
 const s=payload(submitHomeSearch(input(list))); const byId=id=>s.results.find(r=>r.decision.property.sourceId===String(id)).opportunity;
 assert.equal(byId(1).status,"sale-reported");assert.equal(byId(2).actionable,false);
 assert.equal(byId(3).diagnostic,"no-current-report");assert.equal(byId(4).diagnostic,"unknown-value");
 assert.equal(byId(5).diagnostic,"unrecognized-value");assert.equal(byId(6).diagnostic,"unrecognized-key");
 assert.equal(byId(7).status,"conflicting");assert.equal(byId(8).status,"conflicting");
 assert.equal(s.decisionView.counts.recommended,1);
 assert.deepEqual(s.handoffWarnings.map(w=>w.code),["unrecognized-market-status-value","unrecognized-market-status-key"]);
 assert.ok(s.investigationPlan.length<=3);
 assert.equal(s.marketStatusAudit.counts.conflicting,2);
});

test("recognized active status never hides an unrecognized supplemental status; historical conflict does not block",()=>{
 const a=property(1,true), b=property(2,true), c=property(3,true);
 c.dossier.claims.push(claim("3","marketStatus","Maybe for sale","market"));
 a.dossier.claims.push(claim("1","statusConflict","Pending","market"));
 b.dossier.claims.push({...claim("2","statusConflict","Pending","market"),qualifier:"historical"});
 const s=payload(submitHomeSearch(input([a,b,c])));
 assert.equal(s.results.find(r=>r.decision.property.sourceId==="3").opportunity.status,"unknown");
 assert.equal(s.results.find(r=>r.decision.property.sourceId==="1").opportunity.status,"conflicting");
 assert.equal(s.results.find(r=>r.decision.property.sourceId==="2").opportunity.status,"sale-reported");
 assert.equal(s.decisionView.counts.recommended,1);
});
