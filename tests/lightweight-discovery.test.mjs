import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {normalizeLightweightBatch} from "../packages/application/src/lightweight-discovery.ts";
const time="2026-12-19T09:00:00Z";
const source={publisher:"Fixture",url:"https://example.org/a",observedAt:time};
const listing={address:"100 Synthetic Fixture Rd",city:"Example City",state:"CA",source,facts:[
  {label:"Beds",value:"4"},{label:"Baths",value:3},{label:"Living area",value:"2,100 sq ft"},
  {label:"Asking price",value:895000,units:"USD"},{label:"Listing status",value:"For sale"},
  {label:"School rating",value:"9/10"},{label:"Garden",value:"Mature fruit trees"},
  {label:"Garden",value:"Front garden not described",qualifier:"unverified"}
]};
const criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"},
 {id:"school",field:"qualitative",comparison:"requires-verification",userText:"Good school",target:"Good school",importance:"must"}];
test("lightweight ingestion preserves exact original facts, unknown labels and contradictions",()=>{
 const batch=normalizeLightweightBatch({listings:[listing]});
 const p=batch.properties[0], claims=p.dossier.claims;
 assert.equal(claims.length,listing.facts.length);
 assert.equal(claims[0].value,4);assert.equal(claims[0].originalValue,"4");
 assert.equal(claims[2].value,2100);assert.equal(claims[2].originalValue,"2,100 sq ft");
 assert.equal(claims[2].units,"sq ft");
 assert.equal(claims[5].key,"sourceFact");assert.equal(claims[5].label,"School rating");
 assert.equal(claims[7].qualifier,"unverified");
 assert.match(p.source.recordId,/^url:/);
 assert.deepEqual(batch,normalizeLightweightBatch({listings:[listing]}));
 assert.equal(batch.rawEvidence.length,0);
 assert.throws(()=>normalizeLightweightBatch({listings:[listing,listing]}),/Duplicate listing/);
});
test("actual MCP default path shares revisioned workspace, preserves facts and accepts discovery enrichment",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"lightweight-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const start=await call("submit_discovered_homes",{criteria,reviewedAt:time,listings:[listing],searchContext:{questions:[{question:"What school rating is acceptable?"}]}});
  assert.equal(start.properties.length,1);
  assert.equal(start.propertyResults[0].decision.criteria[0].status,"verified");
  assert.equal(start.propertyResults[0].decision.criteria[1].status,"unknown");
  assert.equal(start.decisionView.counts.recommended,0);
  const additional={...listing,facts:[{label:"Lot area",value:"0.28 acres"}]};
  const op={type:"ingest-discovery",listings:[additional,{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/b"}}],searchContext:{observations:[]}};
  const next=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[op]});
  assert.equal(next.workspace.sessionId,start.workspace.sessionId);
  assert.deepEqual(next.criteria,start.criteria);
  assert.equal(next.properties.length,2);
  assert.equal(next.properties[0].dossier.claims.length,listing.facts.length+1);
  assert.deepEqual(next.searchContext,start.searchContext);
  const replay=await call("refine_home_workspace",{sessionId:next.workspace.sessionId,expectedRevision:next.workspace.revision,operations:[op]});
  assert.deepEqual(replay.properties,next.properties);
  assert.deepEqual(await call("get_home_workspace",{sessionId:next.workspace.sessionId}),replay);
 }finally{await client.close();await server.close();}
});

test("canonical text retains all observations, separates unresolved features, shows metadata-only leads and does not mount a widget",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"text-first-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try {
  await client.connect(ct);
  const tools=(await client.listTools()).tools;
  assert.equal(tools.find(t=>t.name==="submit_discovered_homes")._meta?.ui?.resourceUri,undefined);
  assert.ok(tools.find(t=>t.name==="show_home_workspace")._meta?.ui?.resourceUri);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const p={...listing,source:{...source,recordId:"a"},facts:[...listing.facts,
    {label:"Property type",value:"Single-family"},{label:"Mystery feature",value:false},{label:"Front yard",value:"landscaped"}]};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{criteria:[...criteria,q("house","houses"),q("front","front garden"),q("region","Northern California")],reviewedAt:time,listings:[p],discoveryAudit:{coverageIncomplete:true,candidates:[
    {address:p.address,publisher:"Fixture",recordId:"a",discoveredFields:["School rating","Mystery feature","Lot area"]},
    {address:"Another lead",publisher:"Fixture",recordId:"b",discoveredFields:[],omittedReason:"Not opened"}
  ]}}});
  assert.equal(r.isError,undefined,JSON.stringify(r));
  const s=r.structuredContent, row=s.textPresentation.properties[0];
  assert.equal(s.ingestionReceipt.receivedFacts,p.facts.length);
  assert.equal(row.observations.length,p.facts.length);
  assert.equal(row.observations.find(o=>o.label==="Mystery feature").value,false);
  assert.equal(row.criteria.find(c=>c.id==="house").status,"verified");
  assert.equal(row.criteria.find(c=>c.id==="front").status,"unknown");
  assert.ok(row.criteria.find(c=>c.id==="front").relatedObservationIndices.length);
  assert.equal(row.criteria.find(c=>c.id==="region").status,"unknown");
  assert.equal(row.criteria.find(c=>c.id==="school").status,"unknown");
  assert.ok(row.criteria.find(c=>c.id==="school").relatedObservationIndices.length);
  assert.equal(s.decisionView.counts.recommended,0);
  assert.equal(r.content[0].text,s.textPresentation.text);
  assert.match(r.content[0].text,/School rating: 9\/10/);
  assert.match(r.content[0].text,/Another lead/);
  assert.deepEqual(s.discoveryAudit.candidates[0].missingFields,["Lot area"]);
  const next=await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"ingest-discovery",listings:[{...p,facts:[{label:"Property type",value:"Condominium",qualifier:"conflicting"}]}]}]}});
  assert.notEqual(next.structuredContent.textPresentation.properties[0].criteria.find(c=>c.id==="house").status,"verified");
  assert.equal(next.structuredContent.ingestionReceipt.receivedFacts,p.facts.length+1);
 }finally{await client.close();await server.close();}
});

test("MCP geographic refinement is optional, preserves evidence and orders region-specific research",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"geography-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const note=(area,direction,anchor="Example Center")=>({topic:"Neighborhood research",title:area,detail:"Reported garden options; school assignment unknown.",geography:{area,anchor,direction},source});
  const east=note("East Fixture","east"),west=note("West Fixture","west"),other=note("Other East","east","Different Center");
  const s=await call("submit_discovered_homes",{criteria,reviewedAt:time,listings:[listing],searchContext:{geography:{region:"Example Region",anchor:"Example Center"},observations:[east,other,west]}});
  assert.match(s.textPresentation.text,/15 \/ 30 \/ 50 miles/);
  assert.equal(s.searchContext.geography.radius,undefined);
  assert.deepEqual(s.textPresentation.defaultDiscoveryRadius,{distance:30,unit:"mi",anchor:"Example Center",origin:"default"});
  assert.match(s.textPresentation.text,/Discovery starting radius: 30 mi/);
  const revise=(current,operations)=>call("refine_home_workspace",{sessionId:current.workspace.sessionId,expectedRevision:current.workspace.revision,operations});
  const geo={...s.searchContext.geography,radius:{distance:30,unit:"mi"},directions:["west"],areas:["Custom Fixture"],commute:{destination:"Example Center",minutes:45,mode:"transit"}};
  const next=await revise(s,[{type:"update-search-context",geography:geo}]);
  assert.deepEqual(next.searchContext.geography,geo);
  assert.equal(next.textPresentation.defaultDiscoveryRadius,null);
  assert.deepEqual(next.searchContext.observations,s.searchContext.observations);
  assert.deepEqual(next.properties,s.properties);
  assert.deepEqual(next.criteria,s.criteria);
  assert.deepEqual(next.decisionView,s.decisionView);
  const output=next.textPresentation.text;
  assert.match(output,/Radius: 30 mi/);
  assert.match(output,/45 minutes to Example Center by transit/);
  assert.match(output,/Selected areas: Custom Fixture/);
  assert.ok(output.indexOf("West of Example Center")<output.indexOf("East of Example Center"));
  assert.match(output,/East of Different Center/);
  assert.doesNotMatch(output,/15 \/ 30 \/ 50 miles/);
  const appended=await revise(next,[{type:"ingest-discovery",listings:[{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/b"}}],searchContext:{observations:[note("Another West","west")]}}]);
  assert.equal(appended.properties.length,2);
  assert.deepEqual(appended.searchContext.geography,geo);
  assert.equal(appended.searchContext.observations.length,4);
  assert.deepEqual((await call("get_home_workspace",{sessionId:s.workspace.sessionId})).searchContext,appended.searchContext);
  const invalid=await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:appended.workspace.revision,operations:[{type:"update-search-context",geography:{directions:["west"]}}]}});
  assert.ok(invalid.isError);
  const same=await call("get_home_workspace",{sessionId:s.workspace.sessionId});
  assert.equal(same.workspace.revision,appended.workspace.revision);
  const flexible=await revise(same,[{type:"update-search-context",geography:{region:"Example Region",anchor:"Example Center",radius:null,directions:[],commute:null}}]);
  assert.match(flexible.textPresentation.text,/Radius: Flexible/);
  assert.equal(flexible.textPresentation.defaultDiscoveryRadius,null);
  assert.doesNotMatch(flexible.textPresentation.text,/15 \/ 30 \/ 50 miles/);
  const cleared=await revise(flexible,[{type:"update-search-context",geography:null}]);
  assert.equal(cleared.searchContext.geography,null);
  assert.deepEqual(cleared.searchContext.observations,flexible.searchContext.observations);
 }finally{await client.close();await server.close();}
});

test("MCP comparison inventory includes all 40 saved records, not merely featured leads",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"inventory-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const listings=Array.from({length:40},(_,i)=>({...listing,address:(100+i)+" Synthetic Fixture Rd",source:{...source,url:"https://example.org/listing/"+i},
    facts:i===39?[{label:"Listing status",value:"Sold"}]:listing.facts}));
  const result=await client.callTool({name:"submit_discovered_homes",arguments:{criteria,reviewedAt:time,listings}});
  assert.ok(!result.isError,JSON.stringify(result));
  const s=result.structuredContent, text=result.content[0].text;
  assert.equal(s.properties.length,40);
  assert.equal(s.textPresentation.inventory.length,40);
  assert.equal(s.textPresentation.defaultDiscoveryRadius,null);
  const table=text.split("All saved properties — compact comparison (debug)")[1];
  const rows=table.split("\n").filter(l=>/^\| \d+ Synthetic Fixture Rd/.test(l));
  assert.equal(rows.length,40);
  assert.equal(new Set(rows).size,40);
  assert.equal(s.textPresentation.inventory.reduce((n,p)=>n+p.sourceRecordCount,0),40);
  assert.match(table,/40 property entries from 40 saved listing records/);
  assert.match(table,/\$895,000 \| 4 \| 3 \| 2,100 \| For sale/);
  assert.match(table,/139 Synthetic Fixture Rd.*\| — \| — \| — \| — \| Sold/);
  assert.equal(text,s.textPresentation.text);
  const get=await client.callTool({name:"get_home_workspace",arguments:{sessionId:s.workspace.sessionId}});
  assert.deepEqual(get.structuredContent.textPresentation.inventory,s.textPresentation.inventory);
 }finally{await client.close();await server.close();}
});
