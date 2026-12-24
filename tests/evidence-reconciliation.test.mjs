import test from "node:test";
import assert from "node:assert/strict";
import {submitHomeSearch,refineHomeWorkspace,getHomeWorkspace} from "../packages/application/src/home-workspace.ts";
import {buildRankedSourcedProperties} from "../packages/application/src/sourced-evidence.ts";
const time="2026-12-18T19:00:00Z";
const prop=(i,status="For sale",id="current",date,scope="single-home")=>{
 const source={publisher:"Synthetic "+i,recordId:"record-"+i,observedAt:time,url:"https://example.org/"+i};
 return {address:"12 Synthetic Rd",city:"Test City",state:"CA",source,identity:{propertyScope:scope},bedrooms:3,bathrooms:3,squareFeet:2100,dossier:{claims:[{category:"market",key:"listingStatus",label:"Status",value:status,source,qualifier:"reported",...(id?{listingEventId:id}:{}),...(date?{effectiveDate:date}:{})}]}};
};
const raw=(p,id,content)=>({evidenceId:id,source:p.source,mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true,contentStatus:"supplied",content});
const criterion=(id,field,threshold)=>({id,field,comparison:"at-least",threshold,userText:id,target:String(threshold),importance:"must"});
const input=(properties,rawEvidence=[])=>({properties,reviewedAt:time,criteria:[criterion("beds","bedrooms",3),criterion("baths","bathrooms",3),criterion("area","squareFeet",2000)],rawEvidence});
const submit=(p,r=[])=>submitHomeSearch(input(p,r)).structuredContent;
const claim=(p,key,value,category="price",extra={})=>({key,label:key,category,value,source:p.source,qualifier:"reported",...extra});
const result=(s,p)=>s.results.find(r=>r.source.recordId===p.source.recordId);
test("same property undated contradictory events block all active recommendations without dropping sources",()=>{
 const a=prop(0),b=prop(1,"Sold");
 const s=submit([a,b]);
 assert.equal(s.identityResolution.resolvedGroupCount,1);
 assert.equal(s.reconciliation.groups[0].marketBlock,"conflicting");
 assert.equal(s.decisionView.counts.recommended,0);
 assert.equal(s.results.length,2);
 assert.equal(result(s,a).opportunity.diagnostic,"conflicting");
 assert.deepEqual(s.properties,[a,b]);
 const {rawEvidence,...legacyInput}=input([a,b]);
 const standalone=buildRankedSourcedProperties(legacyInput).structuredContent;
 assert.equal(standalone.decisionView.counts.recommended,0);
});
test("explicit older dated terminal event is kept as history and does not block a separate later active event",()=>{
 const a=prop(0,"For sale","current","2026-11-01"),b=prop(1,"Sold","historical","2020-01-01");
 const s=submit([a,b]);
 assert.equal(s.reconciliation.groups[0].historicalEventIds.length,1);
 assert.equal(s.reconciliation.groups[0].marketBlock,null);
 assert.equal(result(s,a).opportunity.actionable,true);
 assert.equal(result(s,b).opportunity.actionable,false);
 assert.equal(s.decisionView.counts.recommended,1);
 assert.equal(s.reconciliation.observations.filter(o=>o.key==="listingStatus").length,2);
});
test("same namespaced event supports dated sale to pending or sold, not terminal to sale or same-date conflict",()=>{
 const a=prop(0,"For sale",null),b=prop(1,"Sold",null);
 const envelope=(p,id,status,date)=>raw(p,id,"MLS namespace: TEST\nMLS ID: ONE\nListing status: "+status+"\nEffective date: "+date);
 // Legacy reports without dates cannot be assigned to a raw event by guess;
 // use raw-only status here, retain structured sale claim on a separate test.
 a.dossier.claims=[];b.dossier.claims=[];
 let s=submit([a,b],[envelope(a,"a","For sale","2026-10-01"),envelope(b,"b","Sold","2026-11-01")]);
 assert.equal(s.reconciliation.groups[0].events[0].status.value,"sold");
 assert.equal(s.reconciliation.groups[0].events[0].status.supersededIds.length,1);
 assert.equal(s.decisionView.counts.recommended,0);
 s=submit([a,b],[envelope(a,"a2","For sale","2026-11-01"),envelope(b,"b2","Sold","2026-10-01")]);
 assert.equal(s.reconciliation.groups[0].events[0].status.reason,"inconsistent-event-timeline");
 s=submit([a,b],[envelope(a,"a3","For sale","2026-11-01"),envelope(b,"b3","Sold","2026-11-01")]);
 assert.equal(s.reconciliation.groups[0].events[0].status.status,"conflicting");
});
test("physical conflicts downgrade must/prefer evaluations; never combine primary and combined area or full and half baths",()=>{
 const a=prop(0),b=prop(1);
 b.bedrooms=4;b.squareFeet=1800;
 a.dossier.claims.push(claim(a,"fullBathrooms",3,"physical"),claim(a,"halfBathrooms",1,"physical"));
 b.dossier.claims.push(claim(b,"fullBathrooms",2,"physical"),claim(b,"halfBathrooms",1,"physical"),claim(b,"combinedArea",3500,"physical",{units:"sq ft"}));
 const s=submit([a,b]);
 const group=s.reconciliation.groups[0];
 assert.ok(group.physical.conflictingFields.includes("bedrooms"));
 assert.ok(group.physical.conflictingFields.includes("bathrooms"));
 assert.ok(group.physical.conflictingFields.includes("squareFeet"));
 assert.ok(group.physical.facts.some(f=>f.key==="combinedArea"&&f.scope==="combined-buildings"&&f.value===3500));
 assert.ok(group.physical.facts.some(f=>f.key==="halfBathrooms"&&f.value===1));
 assert.equal(result(s,a).eligibility,"needs-verification");
 assert.equal(result(s,a).livingArea,null);
 assert.deepEqual(result(s,a).decision.criteria.map(c=>c.status),["verified","conflicting","conflicting"]);
});
test("asking prices are event/currency scoped and unresolved conflict cannot yield value pick",()=>{
 const a=prop(0),b=prop(1);
 a.dossier.claims.push(claim(a,"askingPrice",900000,"price",{units:"USD"}));
 b.dossier.claims.push(claim(b,"askingPrice",800000,"price",{units:"CAD"}));
 let s=submit([a,b]);
 assert.ok(s.reconciliation.groups[0].priceBlocked);
 assert.equal(result(s,a).askingPrice.amount,null);
 assert.equal(s.decisionView.valuePick,null);
 const rawPrice=(p,id,value,date)=>raw(p,id,"MLS namespace: TEST\nMLS ID: ONE\nAsking price: "+value+"\nCurrency: USD\nEffective date: "+date);
 a.dossier.claims=[];b.dossier.claims=[];
 s=submit([a,b],[rawPrice(a,"price-a",900000,"2026-10-01"),rawPrice(b,"price-b",800000,"2026-11-01")]);
 const price=s.reconciliation.groups[0].events[0].askingPrice;
 assert.equal(price.value,800000);assert.equal(price.supersededIds.length,1);
 assert.equal(result(s,a).askingPrice.amount,null);assert.equal(result(s,b).askingPrice.amount,null); // no positive promotion
});
test("possible duplicate without scope can veto opposing current statuses without transferring facts; distinct explicit units stay separate",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown"),b=prop(1,"Off market",null,undefined,"unknown");
 let s=submit([a,b]);
 assert.equal(s.identityResolution.unresolvedRecordCount,2);
 assert.equal(s.decisionView.counts.recommended,0);
 assert.ok(result(s,a).reconciliationGuard.reasons.includes("possibly-related-identity-status-conflict"));
 a.address="12 Synthetic Rd Apt 1";b.address="12 Synthetic Rd Apt 2";
 s=submit([a,b]);assert.equal(s.decisionView.counts.recommended,1);
});
test("later raw append adds conflict on same revisioned workspace without replacing source claims",()=>{
 const a=prop(0),b=prop(1);
 const s=submit([a,b]);
 assert.equal(s.decisionView.counts.recommended,1);
 assert.equal(s.results.length,2);
 assert.equal(s.propertyResults.length,1);
 const next=refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"append-raw-evidence",entries:[raw(b,"b","Listing status: Off market")]}]}).structuredContent;
 assert.equal(next.decisionView.counts.recommended,0);
 assert.equal(next.workspace.revision,s.workspace.revision+1);
 assert.deepEqual(next.properties,s.properties);
 assert.deepEqual(getHomeWorkspace({sessionId:next.workspace.sessionId}).structuredContent,next);
});

test("canonical projection uses one stable property key, complete membership and identical summary/order across input ordering",()=>{
 const a=prop(0), b=prop(1), c=prop(2); c.address="20 Synthetic Rd";
 const s=submit([a,b,c]), t=submit([c,b,a]);
 assert.equal(s.results.length,3); assert.equal(s.propertyResults.length,2);
 assert.equal(s.decisionView.counts.resolvedProperties,2);assert.equal(s.decisionView.counts.unresolvedIdentities,0);
 assert.equal(s.decisionView.counts.recommended,2);assert.equal(s.decisionView.counts.deduplicatedHomes,null);
 assert.deepEqual(s.decisionView,t.decisionView);
 const group=s.propertyResults.find(x=>x.canonicalProperty.sourceRecordIds.length===2);
 assert.equal(group.canonicalProperty.status,"resolved-reported");
 assert.ok(s.decisionView.groups.recommended.includes(group.canonicalProperty.id));
 assert.equal(new Set(s.propertyResults.flatMap(x=>x.canonicalProperty.sourceRecordIds)).size,3);
 assert.equal(s.decisionSummary.text.split("12 Synthetic Rd").length,2);
});
test("separate historical event cannot become the current card or transfer its price or other facts",()=>{
 const a=prop(0,"For sale","current","2026-11-01"),b=prop(1,"Sold","historical","2020-01-01");
 b.dossier.claims.push(claim(b,"askingPrice",800000,"price",{units:"USD"}));
 const s=submit([a,b]);assert.equal(s.propertyResults.length,1);
 assert.equal(s.propertyResults[0].source.recordId,a.source.recordId);
 assert.equal(s.propertyResults[0].askingPrice.amount,null);
 assert.equal(s.decisionView.counts.recommended,1);assert.equal(s.decisionView.groups.sold.length,0);
 assert.equal(s.results.length,2);
});
test("ambiguous addresses stay separate and are never counted as distinct resolved homes",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown"),b=prop(1,"For sale",null,undefined,"unknown");
 const s=submit([a,b]);assert.equal(s.propertyResults.length,2);
 assert.equal(s.decisionView.counts.resolvedProperties,0);assert.equal(s.decisionView.counts.unresolvedIdentities,2);
 assert.equal(s.decisionView.counts.deduplicatedHomes,null);
 assert.ok(s.propertyResults.every(r=>r.canonicalProperty.status==="unresolved"));
});
test("appending a compatible second source keeps the resolved card key and initial source record",()=>{
 const a=prop(0),b=prop(1);const s=submit([a]);
 const next=refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"append-discovery",properties:[b],candidates:[],passes:[{id:"follow-b",kind:"follow-up",sourceLabel:"Synthetic lookup",outcome:"completed",candidates:[{publisher:b.source.publisher,recordId:b.source.recordId}]}]}]}).structuredContent;
 assert.equal(next.propertyResults.length,1);assert.equal(next.results.length,2);
 assert.equal(next.propertyResults[0].canonicalProperty.id,s.propertyResults[0].canonicalProperty.id);
 assert.equal(next.workspace.revision,s.workspace.revision+1);
 assert.deepEqual(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.propertyResults,next.propertyResults);
});

test("explicit asking price in other category or numeric text remains resolved and attributed; generic prices do not",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown");
 a.dossier.claims.push(claim(a,"askingPrice","1,198,888","other",{units:"USD"}));
 const s=submit([a]);
 assert.equal(result(s,a).askingPrice.status,"resolved");
 assert.equal(result(s,a).askingPrice.amount,1198888);
 assert.match(s.decisionSummary.text,/1198888/);
 assert.deepEqual(s.properties[0].dossier.claims,a.dossier.claims);
 a.dossier.claims.push(claim(a,"askingPrice",1198888,"price",{units:"USD"}));
 assert.equal(result(submit([a]),a).askingPrice.amount,1198888);
});
test("same-record structured omissions use exact typed claims without rounding, and conflicts stay unresolved",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown");delete a.bathrooms;delete a.squareFeet;
 a.dossier.claims.push(claim(a,"bathrooms",3.5,"physical"),claim(a,"squareFeet",2143,"physical",{units:"sq ft"}),claim(a,"garageSpaces",0,"physical"));
 let s=submit([a]);let r=result(s,a);
 assert.equal(r.dwelling.primary.bathrooms,3.5);assert.equal(r.dwelling.primary.squareFeet,2143);assert.equal(r.dwelling.primary.garageSpaces,0);
 assert.equal(r.decision.criteria.find(c=>c.criterion.id==="baths").status,"verified");
 assert.equal(s.properties[0].bathrooms,undefined);
 a.bathrooms=4;s=submit([a]);r=result(s,a);
 assert.equal(r.decision.criteria.find(c=>c.criterion.id==="baths").status,"verified");
 assert.equal(r.dwelling.primary.bathrooms,null);
});
test("listed-for-rent, coming-soon and removed status preserve conservative disposition",()=>{
 for(const [label,expected] of [["Listed for rent","rental-reported"],["Coming soon","unknown"],["Listing removed","off-market"]]){
  const a=prop(0,label,null,undefined,"unknown");const s=submit([a]);
  assert.equal(result(s,a).opportunity.status,expected);assert.equal(s.decisionView.counts.recommended,0);
  assert.equal(s.handoffWarnings.length,0);
 }
});

test("explicit Listed price key and label variants resolve without treating sale, fee or historical claims as current asks",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown");
 for(const [key,category,label] of [["listedPrice","price","Listed price"],["listing_amount","other","Listed price"],["listPrice","market","Listed price"]]){
   a.dossier.claims=[claim(a,"listingStatus","For sale","market"),claim(a,key,1234000,category,{label,units:"USD"})];
   const s=submit([a]);
   assert.equal(result(s,a).askingPrice.amount,1234000);
   assert.match(s.decisionSummary.text,/1234000/);
 }
 for(const [key,label] of [["soldPrice","Listed price"],["price","Sold price"],["hoaFee","Listed price"],["previousListPrice","Listed price"]]){
   a.dossier.claims=[claim(a,key,1234000,"price",{label,units:"USD"})];
   assert.equal(result(submit([a]),a).askingPrice.amount,null);
 }
});
test("canonical summary separates stated full baths from unsupported total",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown");
 a.dossier.claims.push(claim(a,"fullBathrooms",3,"physical"));
 const s=submit([a]);const r=result(s,a);
 assert.equal(r.dwelling.fullBathrooms,3);
 assert.equal(r.dwelling.halfBathrooms,null);
 assert.match(s.decisionSummary.text,/3 full baths; total bathroom count not established/);
});

test("threshold agreement is independent of exact value; no invented exact area or value calculation",()=>{
 const a=prop(0,"For sale",null,undefined,"unknown"),b=prop(1,"For sale",null,undefined,"unknown");
 a.squareFeet=2150;b.squareFeet=2300;
 let s=submit([a,b]);
 const area=()=>result(s,a).decision.criteria.find(c=>c.criterion.id==="area");
 assert.equal(area().status,"verified");assert.equal(area().actual,undefined);assert.match(area().explanation,/2150, 2300/);
 assert.equal(result(s,a).livingArea,null);assert.equal(s.identityResolution.possibleLinks.length,1);
 assert.equal(s.properties.length,2);assert.equal(s.identityResolution.resolvedGroupCount,0);
 b.squareFeet=1950;s=submit([a,b]);assert.equal(area().status,"conflicting");
 a.squareFeet=1800;s=submit([a,b]);assert.equal(area().status,"contradicted");
 a.squareFeet=2150;b.squareFeet=2300;
 b.dossier.claims.push(claim(b,"squareFeet",2400,"physical",{units:"sq m"}));s=submit([a,b]);assert.equal(area().status,"conflicting");
 b.dossier.claims.pop();b.dossier.claims.push(claim(b,"squareFeet",2400,"physical",{units:"sq ft",qualifier:"conflicting"}));s=submit([a,b]);assert.equal(area().status,"conflicting");
});

test("availability and explicit same-snapshot transaction semantics remain conservative",()=>{
 const make=(i,status,extra=[])=>{const p=prop(i,status,null);p.address=(100+i)+" Synthetic Status Rd";p.dossier.claims.push(...extra.map(([key,value,qualifier="reported",different=false])=>claim(p,key,value,"market",{qualifier,...(different?{source:{...p.source,observedAt:"2026-12-17T19:00:00Z"}}:{})})));return p;};
 const fixtures=[
  make(1,"Active",[["listingStatus","Active for sale"]]),
  make(2,"Active",[["transactionType","sale"]]),
  make(3,"Active",[["transactionType","rental"]]),
  make(4,"Active",[["transactionType","sale","reported",true]]),
  make(5,"Active",[["listingStatus","Sold"]]),
  make(6,"Active for sale",[["listingStatus","Active for rent"]]),
  make(7,"For sale",[["listingStatus","Active for sale"]]),
  make(8,"Active",[["transactionType","sale","unverified"]]),
  make(9,"Active for sale",[["transactionType","rental"]]),
  make(10,"Active",[["transactionType","sale"],["transactionType","rental"]]),
  make(11,"Active",[["listingStatus","Active for sale","conflicting"]]),
  make(12,"Active",[["transactionType","both"]])
 ];
 const s=submit(fixtures);
 const expected=["sale-reported","sale-reported","rental-reported","active-reported","conflicting","conflicting","sale-reported","active-reported","conflicting","conflicting","conflicting","both-reported"];
 for(let i=0;i<fixtures.length;i++)assert.equal(result(s,fixtures[i]).opportunity.status,expected[i],"fixture "+(i+1));
 assert.equal(result(s,fixtures[2]).opportunity.actionable,false);
 assert.equal(result(s,fixtures[3]).opportunity.actionable,false);
 assert.equal(result(s,fixtures[11]).opportunity.actionable,true);
 assert.deepEqual(s.properties,fixtures);
});
