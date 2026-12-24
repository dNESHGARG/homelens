import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {propertyRadius} from "../packages/application/src/property-radius.ts";
import {propertyDistanceToPlace} from "../packages/data/src/place-reference.ts";
import {buildRankedSourcedProperties} from "../packages/application/src/sourced-evidence.ts";

const time="2026-12-23T17:00:00Z";
const must={id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3+ bedrooms",target:"3"};
const radius={id:"radius",field:"qualitative",comparison:"requires-verification",importance:"must",userText:"Within 15 miles of San Francisco",target:"San Francisco",
 radius:{anchor:"San Francisco, CA",distance:15,unit:"mi",method:"straight-line"}};
const q=(id,target)=>({id,userText:target,target,field:"qualitative",comparison:"requires-verification",importance:"prefer"});
const school=q("schools","Highly rated schools"),access=q("access","Full accessibility for elderly family members"),solar=q("solar","Solar panels with battery backup");
const near={latitude:37.80,longitude:-122.28};
const far={latitude:37.90,longitude:-121.90};
const make=(i,publisher)=>({address:(1000+i)+" Synthetic Reviewer Road",city:"Oakland",state:"CA",
 source:{publisher,recordId:"fixture-"+i,url:"https://example.org/"+publisher+"/"+i,observedAt:time},
 facts:[{label:"Beds",value:4},{label:"Baths",value:3},{label:"Asking price",value:1250000},
 {label:"Listing status",value:"For sale"},{label:"Property type",value:"Single Family Residence"}],
 ...(i<27?{coordinates:near}:i<37?{coordinates:far}:{})});
const status=(s,i,id)=>s.results.find(r=>r.source.recordId==="fixture-"+i).decision.criteria.find(c=>c.criterion.id===id).status;

test("explicit radius and narrow legacy labels use unambiguous reference, never a discovery scope or commute",()=>{
 const {radius:_,...legacy}=radius;
 assert.deepEqual(propertyRadius(legacy),{anchor:"San Francisco",distance:15,unit:"mi",method:"straight-line"});
 assert.equal(propertyRadius({...legacy,userText:"Close to San Francisco"}),undefined);
 assert.equal(propertyRadius({...legacy,userText:"Within 15 driving miles of San Francisco"}),undefined);
 assert.equal(propertyRadius({...legacy,target:"Oakland"}),undefined);
 assert.ok(propertyDistanceToPlace(near,"San Francisco, CA").miles<15);
 assert.ok(propertyDistanceToPlace(far,"San Francisco, CA").miles>15);
 assert.equal(propertyDistanceToPlace(near,"Springfield"),null);
 assert.equal(propertyDistanceToPlace({latitude:91,longitude:0},"San Francisco, CA"),null);
});

test("a radius uses own attributable points, ignores unsupported host assertions, and preserves conflicts",()=>{
 const source={publisher:"fixture",recordId:"a",url:"https://example.org/a",observedAt:time};
 const make=(p,point,override={})=>({address:"123 Synthetic Road, Oakland, CA 94602",city:"Oakland",state:"CA",source:p,
 identity:{propertyScope:"single-home"},bedrooms:4,dossier:{claims:[
 {key:"listingStatus",label:"Status",category:"market",source:p,value:"For sale",qualifier:"reported"},
 {key:"criterionAssessment",label:"Distance",category:"feature",source:p,value:"Close to town",sourceText:"Close to town",qualifier:"reported",assessment:{criterionId:radius.id,userText:radius.userText,target:radius.target,polarity:"supports"}}
 ],...(point?{coordinates:{...point,source:p,...override}}:{})}});
 const inspect=(properties,criterion=radius)=>buildRankedSourcedProperties({properties,criteria:[criterion],reviewedAt:time}).structuredContent;
 const a=make(source,near),b=make({...source,publisher:"other",recordId:"b",url:"https://example.org/b"},far);
 assert.equal(inspect([a]).results[0].decision.criteria[0].status,"verified");
 assert.equal(inspect([make(source,far)]).results[0].decision.criteria[0].status,"contradicted");
 assert.equal(inspect([make(source)]).results[0].decision.criteria[0].status,"unknown");
 assert.equal(inspect([make(source,near,{source:{...source,url:"https://example.org/unrelated"}})]).results[0].decision.criteria[0].status,"unknown");
 assert.equal(inspect([a],{...radius,radius:{...radius.radius,anchor:"Springfield"}}).results[0].decision.criteria[0].status,"unknown");
 // Points on either side of the limit but within the identity engine's
 // 500 m agreement tolerance must conflict on eligibility.
 const boundary=37.77493+15/3958.76*180/Math.PI;
 const inner=make(source,{latitude:boundary-.001,longitude:-122.41942});
 const outer=make(b.source,{latitude:boundary+.001,longitude:-122.41942});
 const conflict=inspect([inner,outer]);
 assert.ok(conflict.results.every(r=>r.decision.criteria[0].status==="conflicting"),JSON.stringify(conflict.identityResolution));
 assert.equal(conflict.decisionView.counts.recommended,0);
 assert.ok(inspect([a,b]).results.every(r=>r.decision.criteria[0].status==="conflicting"));
 assert.equal(inspect([a,b]).decisionView.counts.recommended,0);
});

test("offline MCP: 7→28→43 records, research and radius edit preserve canonical workspace and widget findings",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"reviewer-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,3000));return r.structuredContent;};
  const listings=Array.from({length:43},(_,i)=>make(i,i<7?"Native fixture":i<28?"Provider A fixture":"Provider B fixture"));
  let s=await call("submit_discovered_homes",{criteria:[must],reviewedAt:time,listings:listings.slice(0,7)});
  const sessionId=s.workspace.sessionId;
  assert.equal(s.properties.length,7);
  const revise=async(operations,presentation)=>call("refine_home_workspace",{sessionId,expectedRevision:s.workspace.revision,operations,...(presentation?{presentation}:{})});
  s=await revise([{type:"ingest-discovery",listings:listings.slice(7,28)}]);
  assert.equal(s.properties.length,28);
  s=await revise([{type:"ingest-discovery",listings:listings.slice(28)}]);
  assert.equal(s.properties.length,43);
  assert.equal(s.propertyResults.length,43);
  const propertyId=s.propertyResults.find(p=>p.source.recordId==="fixture-0").canonicalProperty.id;
  s=await revise([{type:"set-favorite",propertyId,favorite:true}]);
  s=await revise([school,access,solar,radius].map(criterion=>({type:"add",criterion})));
  assert.equal(s.workspace.sessionId,sessionId);
  assert.equal(s.decisionView.counts.recommended,27);
  assert.equal(s.properties.length,43);
  assert.deepEqual(s.textPresentation.radiusScreenings[0],{criterionId:"radius",radius:radius.radius,scope:"canonical-property-entries",within:27,outside:10,unknown:6,conflicting:0});
  assert.equal(status(s,0,"radius"),"verified");assert.equal(status(s,27,"radius"),"contradicted");assert.equal(status(s,42,"radius"),"unknown");
  assert.deepEqual(s.favorites.propertyIds,[propertyId]);
  const original=structuredClone(s.properties);
  const partial="Downstairs bedroom and full bathroom; step-free entrance not reported.";
  const panel="Rooftop solar array; battery storage not specified.";
  const assessment=(criterion,text)=>({label:criterion.userText,value:text,sourceText:text,assessment:{criterionId:criterion.id,userText:criterion.userText,target:criterion.target,polarity:"unknown"}});
  const result=await revise([{type:"attach-property-research",propertyId,source:{publisher:"Independent research fixture",url:"https://example.org/research",observedAt:time},
    facts:[assessment(access,partial),assessment(solar,panel),{label:"Elementary school rating",value:"8/10"},{label:"Monthly HOA dues",value:125,units:"USD"}]}],"compact");
  assert.equal(result.canonicalRecommendationCount,27);assert.equal(result.propertyEntries,43);
  const focused=result.properties.find(p=>p.id===propertyId);
  assert.equal(focused.savedFactCount,4);assert.ok(focused.savedFacts.some(o=>o.label==="Monthly HOA dues"&&o.value===125));
  const research=focused.researchFindings;
  for(const text of [partial,panel,"8/10"])assert.ok(research.some(f=>f.text.includes(text)),JSON.stringify(research));
  s=await call("get_home_workspace",{sessionId});
  assert.equal(s.workspace.revision,result.workspace.revision);
  assert.equal(status(s,0,"access"),"unknown");assert.equal(status(s,0,"solar"),"unknown");assert.equal(status(s,0,"schools"),"unknown");
  assert.equal(s.properties.length,43);assert.deepEqual(s.favorites.propertyIds,[propertyId]);
  assert.deepEqual(s.properties.slice(1),original.slice(1));
  const widget=await call("get_home_workspace",{sessionId,presentation:"widget"});
  assert.equal(widget.workspace.revision,result.workspace.revision);
  assert.deepEqual(widget.textPresentation.radiusScreenings,s.textPresentation.radiusScreenings);
  assert.equal(widget.decisionView.counts.recommended,result.canonicalRecommendationCount);
  assert.deepEqual(widget.textPresentation.properties.find(p=>p.id===propertyId).researchFindings,research);
  const report=await call("get_home_comparison",{sessionId,expectedRevision:s.workspace.revision});
  assert.equal(report.comparison.rows.length,43);
  assert.match(report.markdown,/straight-line radius/);
 }finally{await client.close();await server.close();}
});

test("100-record workspace labels eligibility separately, warns about multi-residence totals and deduplicates findings",async t=>{
 const server=createHomeLensServer(),client=new Client({name:"presentation-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const garden=q("garden","Front garden preferred"),rear=q("rear","Rear garden preferred");
  const listings=Array.from({length:100},(_,i)=>make(i,"Fixture"));
  const wording="Very large backyard. Two separate tenant-occupied houses; front 2 beds/2 baths, rear 3 beds/1 bath.";
  listings[0].facts.push({label:"Outdoor spaces and listing context",value:wording},
    {label:"Accessibility feature",value:"Bedroom and full bath on each floor."},{label:"Elementary school rating",value:"8/10"});
  const s=(await client.callTool({name:"submit_discovered_homes",arguments:{criteria:[must,radius,garden,rear,access,school],reviewedAt:time,listings}})).structuredContent;
  assert.equal(s.properties.length,100);
  assert.deepEqual(s.textPresentation.workspaceCapacity,{limit:100,used:100,remaining:0});
  assert.deepEqual(s.textPresentation.preferenceSummary,{eligible:27,allPreferencesSupported:0,preferencesUnconfirmedOrNotMet:27});
  const state=await client.callTool({name:"get_home_workspace_state",arguments:{sessionId:s.workspace.sessionId}});
  const full=await client.callTool({name:"get_home_workspace",arguments:{sessionId:s.workspace.sessionId}});
  assert.ok(!state.isError && !full.isError);
  assert.equal(state.structuredContent.propertyEntries,100);
  assert.equal(state.structuredContent.canonicalRecommendationCount,27);
  assert.equal(state.structuredContent.workspace.revision,s.workspace.revision);
  assert.deepEqual(state.structuredContent.criteria,s.criteria);
  const bytes=r=>Buffer.byteLength(JSON.stringify(r));
  t.diagnostic("100-record serialized state response "+bytes(state)+" bytes; detailed read "+bytes(full)+" bytes");
  assert.ok(bytes(state)<6000);
  assert.ok(bytes(state)<bytes(full)/100);
  const card=s.textPresentation.properties.find(p=>p.source.recordId==="fixture-0");
  assert.match(card.multiResidenceNotice,/Multiple residences reported/);
  assert.equal(card.researchFindings.filter(f=>f.text.includes(wording)).length,1);
  assert.ok(card.researchFindings.filter(f=>f.criterionId==="radius").every(f=>f.kind==="radius"));
  assert.ok(card.researchFindings.some(f=>f.text.includes("Bedroom and full bath")));
  assert.ok(card.observations.some(o=>o.value===wording));
  assert.equal(s.decisionView.browse.find(b=>b.id==="recommended-details").label,"Eligible · Preferences Not Established");
  const updated=(await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,
    operations:[{type:"set-importance",criterionId:"schools",importance:"must"},{type:"set-importance",criterionId:"access",importance:"must"}]}})).structuredContent;
  assert.equal(updated.properties.length,100);
  assert.equal(updated.workspace.sessionId,s.workspace.sessionId);
  assert.equal(updated.decisionView.counts.recommended,0);
  assert.equal(updated.textPresentation.preferenceSummary.eligible,0);
  assert.equal(updated.decisionView.browse.some(b=>b.id==="top"||b.id==="recommended-details"),false);
  const verification=updated.decisionView.browse.find(b=>b.id==="closer-look");
  assert.equal(verification.label,"Worth a Closer Look");
  assert.match(verification.description,/Not recommendations/);
  assert.ok(s.decisionView.browse.find(b=>b.id==="recommended-details").ids.every(id=>verification.ids.includes(id)));
 }finally{await client.close();await server.close();}
});

test("HL-048: main-residence refinement preserves single-home headline fit without promoting combined or unknown scope",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"dwelling-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,2000));return r.structuredContent;};
  const baths={...must,id:"baths",field:"bathrooms",userText:"3+ bathrooms"};
  const listings=Array.from({length:7},(_,i)=>make(i,"Dwelling fixture"));
  listings[1].facts.push({label:"Listing remarks",value:"Two separate tenant-occupied houses; front 2 beds/2 baths, rear 3 beds/1 bath."});
  listings[2].facts.push({label:"Listing remarks",value:"Includes a detached ADU."});
  listings[3].facts=listings[3].facts.filter(f=>f.label!=="Property type");
  listings[4].facts.push({label:"Listing remarks",value:"Includes a guest house."},{label:"Main residence bedrooms",value:3},{label:"Main residence bathrooms",value:3});
  listings[5].facts.push({label:"Combined bedrooms",value:4},{label:"Combined bathrooms",value:3});
  listings[6].facts.find(f=>f.label==="Baths").value=2;
  let s=await call("submit_discovered_homes",{criteria:[must,baths],reviewedAt:time,listings});
  assert.equal(s.decisionView.counts.recommended,6);
  const initial=s;
  s=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[
    {type:"remove",criterionId:"beds"},{type:"remove",criterionId:"baths"},
    {type:"add",criterion:{...must,dwellingScope:"main-residence"}},
    {type:"add",criterion:{...baths,dwellingScope:"main-residence"}}]});
  assert.equal(s.properties.length,7);assert.deepEqual(s.properties,initial.properties);
  assert.equal(s.workspace.sessionId,initial.workspace.sessionId);assert.equal(s.workspace.revision,initial.workspace.revision+1);
  assert.equal(s.decisionView.counts.recommended,2);
  for(const i of [0,4])for(const field of ["beds","baths"])assert.equal(status(s,i,field),"verified",i+" "+field);
  for(const i of [1,2,3,5])for(const field of ["beds","baths"])assert.equal(status(s,i,field),"unknown",i+" "+field);
  assert.equal(status(s,6,"baths"),"contradicted");
  assert.match(s.results.find(r=>r.source.recordId==="fixture-0").decision.criteria.find(c=>c.criterion.id==="beds").caveat,/Source reports a single home/);
 }finally{await client.close();await server.close();}
});

test("HL-051 lightweight state read supports a revision-checked multi-criterion edit and preserves all saved evidence",async t=>{
 const server=createHomeLensServer(),client=new Client({name:"state-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,1000));return r;};
  const listings=Array.from({length:7},(_,i)=>make(i,"State fixture"));
  const initial=(await call("submit_discovered_homes",{criteria:[must],reviewedAt:time,listings})).structuredContent;
  const sessionId=initial.workspace.sessionId;
  const state=await call("get_home_workspace_state",{sessionId});
  const full=await call("get_home_workspace",{sessionId});
  const data=state.structuredContent;
  assert.equal(data.kind,"home-workspace-state");
  assert.deepEqual(Object.keys(data).sort(),["kind","workspace","runtimeReceipt","transactionIntent","criteria","propertyEntries","sourceRecords","canonicalRecommendationCount","preferenceSummary"].sort());
  assert.equal(data.workspace.sessionId,sessionId);
  assert.equal(data.workspace.revision,initial.workspace.revision);
  assert.equal(data.runtimeReceipt.version,"0.2.116");
  assert.deepEqual(data.criteria,full.structuredContent.criteria);
  assert.deepEqual(data.preferenceSummary,full.structuredContent.textPresentation.preferenceSummary);
  assert.equal(data.propertyEntries,7);
  assert.equal(data.sourceRecords,7);
  assert.equal(data.canonicalRecommendationCount,initial.decisionView.counts.recommended);
  assert.deepEqual(state,(await call("get_home_workspace_state",{sessionId})));
  assert.deepEqual(full.structuredContent.properties,initial.properties);
  const bytes=r=>Buffer.byteLength(JSON.stringify(r));
  t.diagnostic("7-record serialized state response "+bytes(state)+" bytes; detailed read "+bytes(full)+" bytes");
  assert.ok(bytes(state)<6000);
  assert.ok(bytes(state)<bytes(full)/20);
  const operations=[radius,school,access].map(criterion=>({type:"add",criterion}));
  const update=(await call("refine_home_workspace",{sessionId,expectedRevision:data.workspace.revision,operations,presentation:"compact"})).structuredContent;
  const next=(await call("get_home_workspace_state",{sessionId})).structuredContent;
  assert.equal(next.workspace.revision,data.workspace.revision+1);
  assert.equal(update.workspace.revision,next.workspace.revision);
  assert.equal(next.propertyEntries,7);
  assert.deepEqual(next.criteria.map(c=>c.id),[must.id,radius.id,school.id,access.id]);
  const details=(await call("get_home_workspace",{sessionId})).structuredContent;
  assert.deepEqual(details.properties,full.structuredContent.properties);
  const stale=await client.callTool({name:"refine_home_workspace",arguments:{sessionId,expectedRevision:data.workspace.revision,operations}});
  assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
  assert.equal(stale.structuredContent.saved,false);
  assert.equal((await call("get_home_workspace_state",{sessionId})).structuredContent.workspace.revision,next.workspace.revision);
  const missing=await client.callTool({name:"get_home_workspace_state",arguments:{sessionId:"00000000-0000-4000-8000-000000000000"}});
  assert.equal(missing.structuredContent.code,"WORKSPACE_UNAVAILABLE");
  assert.equal(missing.structuredContent.saved,false);
  const tool=(await client.listTools()).tools.find(t=>t.name==="get_home_workspace_state");
  assert.deepEqual(tool.annotations,{readOnlyHint:true,destructiveHint:false,openWorldHint:false});
 }finally{await client.close();await server.close();}
});

test("HL-052: compact criteria mutation receipt and read-back preserve six saved records",async t=>{
 const server=createHomeLensServer(),client=new Client({name:"mutation-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,1200));return r;};
  const price={id:"price",field:"askingPrice",comparison:"at-most",threshold:1750000,importance:"must",userText:"At most $1,750,000",target:"1750000"};
  const listings=Array.from({length:6},(_,i)=>make(i,"Mutation fixture"));
  listings[0].facts.find(f=>f.label==="Asking price").value=1750000;
  const initial=(await call("submit_discovered_homes",{criteria:[must,price,radius,school,access],reviewedAt:time,listings})).structuredContent;
  const sessionId=initial.workspace.sessionId;
  const args={sessionId,expectedRevision:1,presentation:"compact",operations:[{type:"set-numeric-threshold",criterionId:"price",threshold:1700000,userText:"At most $1,700,000",target:"1700000"}]};
  const receipt=await call("refine_home_workspace",args);
  assert.equal(receipt.structuredContent.kind,"home-workspace-mutation-receipt");
  assert.equal(receipt.structuredContent.saved,true);
  assert.equal(receipt.structuredContent.previousRevision,1);
  assert.equal(receipt.structuredContent.workspace.revision,2);
  assert.equal(receipt.structuredContent.propertyEntries,6);
  assert.ok(!receipt.structuredContent.properties&&!receipt.structuredContent.propertyIndex);
  const bytes=Buffer.byteLength(JSON.stringify(receipt));t.diagnostic("Mutation receipt: "+bytes+" bytes");assert.ok(bytes<5000);
  // Simulate a lost acknowledgement: read current state, not a duplicate write.
  const state=(await call("get_home_workspace_state",{sessionId})).structuredContent;
  assert.equal(state.workspace.revision,2);assert.equal(state.criteria.find(c=>c.id==="price").threshold,1700000);
  assert.deepEqual(state.criteria.filter(c=>c.id!=="price"),initial.criteria.filter(c=>c.id!=="price"));
  const full=(await call("get_home_workspace",{sessionId})).structuredContent;
  assert.deepEqual(full.properties,initial.properties);assert.equal(status(full,0,"price"),"contradicted");
  assert.equal((await client.callTool({name:"refine_home_workspace",arguments:args})).structuredContent.code,"STALE_WORKSPACE_REVISION");
 }finally{await client.close();await server.close();}
});

test("HL-052: explicit full-bath counts support only justified thresholds, without inventing totals",async()=>{
 const {normalizeLightweightBatch}=await import("../packages/application/src/lightweight-discovery.ts");
 const listing=(i,facts)=>({...make(i,"Bath fixture"),facts:[{label:"Listing status",value:"For sale"},...facts]});
 const properties=normalizeLightweightBatch({listings:[
  listing(0,[{label:"Bathrooms",value:"3 full"},{label:"Property type",value:"Single Family Home"}]),
  listing(1,[{label:"Full bathrooms",value:3},{label:"Property type",value:"Single Family Home"}]),
  listing(2,[{label:"Bathrooms",value:"3 full"},{label:"Property type",value:"Duplex"}]),
  listing(3,[{label:"Bathrooms",value:"3 full",qualifier:"historical"}]),
  listing(4,[{label:"Full bathrooms",value:3},{label:"Full bathrooms",value:2}]),
  listing(5,[{label:"Bathrooms",value:"3 full or partial"}]),
  listing(6,[{label:"Bathrooms",value:"3 full"},{label:"Property type",value:"Single Family Home"},{label:"Description",value:"Separate guest house"}])
 ]}).properties;
 const bath={id:"bath",field:"bathrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3+ bathrooms",target:"3"};
 const inspect=c=>buildRankedSourcedProperties({properties,criteria:[c],reviewedAt:time}).structuredContent;
 const s=inspect(bath);
 for(const i of [0,1,2,6])assert.equal(status(s,i,"bath"),"verified",String(i));
 for(const i of [3,4,5])assert.notEqual(status(s,i,"bath"),"verified",String(i));
 assert.equal(s.results.find(r=>r.source.recordId==="fixture-0").decision.criteria[0].actual,undefined);
 assert.equal(inspect({...bath,threshold:4}).results.find(r=>r.source.recordId==="fixture-0").decision.criteria[0].status,"unknown");
 assert.equal(status(inspect({...bath,comparison:"at-most"}),0,"bath"),"unknown");
 assert.equal(status(inspect({...bath,comparison:"at-most",threshold:2}),0,"bath"),"contradicted");
 const main=inspect({...bath,dwellingScope:"main-residence"});
 assert.equal(status(main,0,"bath"),"verified");assert.equal(status(main,2,"bath"),"unknown");assert.equal(status(main,6,"bath"),"unknown");
});

test("HL-052: explicit radius check reuses exact map geocodes, persists estimates separately and preserves criteria",async()=>{
 const {createMapLocator}=await import("../apps/mcp-server/src/map-locator.ts");
 let calls=0;
 const listings=Array.from({length:6},(_,i)=>({...make(i,"Radius fixture"),coordinates:undefined}));
 const maps=createMapLocator([{id:"fixture",async geocode(q){calls++;const i=listings.findIndex(p=>p.address===q.streetAddress);
  if(i===5)return null;
  return {...(i<3?near:far),match:"exact",source:{publisher:"Synthetic geocoder",recordId:"geo-"+i,url:"https://example.org/geo/"+i,observedAt:time}};
 }}]);
 const server=createHomeLensServer(undefined,maps),client=new Client({name:"radius-fixture",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,1200));return r.structuredContent;};
  const initial=await call("submit_discovered_homes",{criteria:[must,radius],reviewedAt:time,listings});
  const sessionId=initial.workspace.sessionId, args={sessionId,expectedRevision:1};
  await call("locate_saved_homes",{...args,propertyIds:initial.propertyResults.map(p=>p.canonicalProperty.id)});
  assert.equal(calls,6);
  const read=await call("get_home_workspace",{sessionId});
  assert.equal(read.workspace.revision,1);assert.equal(read.textPresentation.radiusScreenings[0].unknown,6);
  const receipt=await call("check_saved_home_distances",args);
  assert.equal(receipt.workspace.revision,2);assert.equal(receipt.addressEstimatesSaved,5);assert.equal(calls,6);
  const full=await call("get_home_workspace",{sessionId});
  assert.deepEqual(full.properties,initial.properties);assert.deepEqual(full.criteria,initial.criteria);
  assert.equal(full.textPresentation.radiusScreenings[0].within,3);
  assert.equal(full.textPresentation.radiusScreenings[0].outside,2);
  assert.equal(full.textPresentation.radiusScreenings[0].unknown,1);
  assert.match(full.results.find(r=>r.source.recordId==="fixture-0").decision.criteria.find(c=>c.criterion.id==="radius").explanation,/exact-address estimate/);
  assert.equal(Object.keys(full.addressEstimates).length,5);
  const again=await call("check_saved_home_distances",{sessionId,expectedRevision:2});
  assert.equal(again.workspace.revision,2);assert.equal(again.addressEstimatesSaved,0);
  assert.equal((await client.callTool({name:"check_saved_home_distances",arguments:args})).structuredContent.code,"STALE_WORKSPACE_REVISION");
  const after=await call("refine_home_workspace",{sessionId,expectedRevision:2,operations:[{type:"set-numeric-threshold",criterionId:"beds",threshold:4,userText:"4+ bedrooms",target:"4"}]});
  assert.deepEqual(after.addressEstimates,full.addressEstimates);assert.deepEqual(after.textPresentation.radiusScreenings,full.textPresentation.radiusScreenings);
 }finally{await client.close();await server.close();}
});

test("HL-053: separate chat submissions isolate criteria, geography, listings, favorites and revisions",async()=>{
 const connect=async name=>{
  const server=createHomeLensServer(),client=new Client({name,version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  return {server,client,call:async(name,args)=>{
   const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r).slice(0,1000));return r.structuredContent;
  }};
 };
 const a=await connect("synthetic-chat-one"), b=await connect("synthetic-chat-two");
 try{
  const price={id:"price",field:"askingPrice",comparison:"at-most",threshold:1750000,importance:"must",userText:"Under $1.75M",target:"1750000"};
  const baths={id:"baths",field:"bathrooms",comparison:"at-least",threshold:3,importance:"must",userText:"At least 3 bathrooms",target:"3"};
  const first=await a.call("submit_discovered_homes",{criteria:[must,baths,price,q("garden","Front and rear gardens"),q("near","Proximity to San Francisco")],reviewedAt:time,
    searchContext:{geography:{region:"Northern California",anchor:"San Francisco"}},listings:[make(0,"Chat one")]});
  await a.call("refine_home_workspace",{sessionId:first.workspace.sessionId,expectedRevision:1,operations:[{type:"set-favorite",propertyId:first.propertyResults[0].canonicalProperty.id,favorite:true}],presentation:"favorite-receipt"});
  const nextCriteria=[{...must,threshold:2,userText:"At least 2 bedrooms",target:"2"},{...baths,threshold:2,userText:"At least 2 bathrooms",target:"2"}];
  const second=await b.call("submit_discovered_homes",{criteria:nextCriteria,reviewedAt:time,searchContext:{geography:{region:"East Bay, California"}},listings:[make(1,"Chat two")]});
  assert.notEqual(first.workspace.sessionId,second.workspace.sessionId);
  assert.equal(second.workspace.revision,1);
  assert.deepEqual(second.criteria,nextCriteria);
  assert.deepEqual(second.searchContext.geography,{region:"East Bay, California"});
  assert.equal(second.properties.length,1);
  assert.equal(second.properties[0].source.publisher,"Chat two");
  assert.deepEqual(second.favorites.propertyIds,[]);
  const edit={type:"add",criterion:q("schools","Good schools")};
  const changed=await b.call("refine_home_workspace",{sessionId:second.workspace.sessionId,expectedRevision:1,operations:[edit],presentation:"compact"});
  assert.equal(changed.workspace.revision,2);
  assert.deepEqual(changed.criteria,[...nextCriteria,edit.criterion]);
  const old=await a.call("get_home_workspace",{sessionId:first.workspace.sessionId});
  assert.deepEqual(old.criteria,first.criteria);
  assert.deepEqual(old.properties,first.properties);
  assert.deepEqual(old.searchContext.geography,first.searchContext.geography);
  assert.equal(old.favorites.propertyIds.length,1);
  assert.equal(old.workspace.revision,2);
  // Explicit selection of a prior session remains supported; no implicit latest-session lookup.
  const resumed=await b.call("get_home_workspace_state",{sessionId:first.workspace.sessionId});
  assert.deepEqual(resumed.criteria,first.criteria);
 }finally{await a.client.close();await a.server.close();await b.client.close();await b.server.close();}
});
