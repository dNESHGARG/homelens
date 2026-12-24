import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {normalizeLightweightBatch} from "../packages/application/src/lightweight-discovery.ts";
const time="2026-12-19T09:00:00Z";
const unavailableDebug={status:"unavailable",reason:"Synthetic test fixture has no native research answer."};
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
  const start=await call("submit_discovered_homes",{chatgptResponse:unavailableDebug,criteria,reviewedAt:time,listings:[listing],searchContext:{questions:[{question:"What school rating is acceptable?"}]}});
  assert.equal(start.properties.length,1);
  assert.equal(start.propertyResults[0].decision.criteria[0].status,"verified");
  assert.equal(start.propertyResults[0].decision.criteria[1].status,"unknown");
  assert.equal(start.decisionView.counts.recommended,0);
  const additional={...listing,facts:[{label:"Lot area",value:"0.28 acres"}]};
  const op={type:"ingest-discovery",listings:[additional,{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/b"}}],searchContext:{observations:[]}};
  const next=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[op],chatgptResponse:unavailableDebug});
  assert.equal(next.workspace.sessionId,start.workspace.sessionId);
  assert.deepEqual(next.criteria,start.criteria);
  assert.equal(next.properties.length,2);
  assert.equal(next.properties[0].dossier.claims.length,listing.facts.length+1);
  assert.deepEqual(next.searchContext,start.searchContext);
  const replay=await call("refine_home_workspace",{sessionId:next.workspace.sessionId,expectedRevision:next.workspace.revision,operations:[op],chatgptResponse:unavailableDebug});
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
  for(const name of ["submit_discovered_homes","submit_home_search","get_home_workspace","refine_home_workspace","get_home_comparison","get_home_input_debug","get_home_discovery_debug","get_homelens_runtime"])
    {const meta=tools.find(t=>t.name===name)._meta;assert.equal(meta?.ui?.resourceUri,undefined,name+" must not advertise an app resource");assert.equal(meta?.["ui/resourceUri"],undefined);}
  assert.ok(tools.find(t=>t.name==="show_home_workspace")._meta?.ui?.resourceUri);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const p={...listing,source:{...source,recordId:"a"},facts:[...listing.facts,
    {label:"Property type",value:"Single-family"},{label:"Mystery feature",value:false},{label:"Front yard",value:"landscaped"}]};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,criteria:[...criteria,q("house","houses"),q("front","front garden"),q("region","Northern California")],reviewedAt:time,listings:[p],discoveryAudit:{coverageIncomplete:true,candidates:[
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
  assert.ok(r.content[0].text.endsWith(s.textPresentation.text));
  assert.match(r.content[0].text,/School rating: 9\/10/);
  assert.match(r.content[0].text,/Another lead/);
  assert.deepEqual(s.discoveryAudit.candidates[0].missingFields,["Lot area"]);
  const next=await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,chatgptResponse:unavailableDebug,operations:[{type:"ingest-discovery",listings:[{...p,facts:[{label:"Property type",value:"Condominium",qualifier:"conflicting"}]}]}]}});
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
  const s=await call("submit_discovered_homes",{chatgptResponse:unavailableDebug,criteria,reviewedAt:time,listings:[listing],searchContext:{geography:{region:"Example Region",anchor:"Example Center"},observations:[east,other,west]}});
  assert.match(s.textPresentation.text,/15 \/ 30 \/ 50 miles/);
  assert.equal(s.searchContext.geography.radius,undefined);
  assert.deepEqual(s.textPresentation.defaultDiscoveryRadius,{distance:30,unit:"mi",anchor:"Example Center",origin:"default"});
  assert.match(s.textPresentation.text,/Discovery starting radius: 30 mi/);
  const revise=(current,operations)=>call("refine_home_workspace",{sessionId:current.workspace.sessionId,expectedRevision:current.workspace.revision,operations,...(operations.some(op=>op.type==="ingest-discovery")?{chatgptResponse:unavailableDebug}:{})});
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
  const result=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,criteria,reviewedAt:time,listings}});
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
  assert.ok(text.endsWith(s.textPresentation.text));
  const get=await client.callTool({name:"get_home_workspace",arguments:{sessionId:s.workspace.sessionId}});
  assert.deepEqual(get.structuredContent.textPresentation.inventory,s.textPresentation.inventory);
 }finally{await client.close();await server.close();}
});

test("audit-shaped qualitative evidence is visible without upgrading fit; comparison columns follow requirements",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"evidence-projection-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,text,importance="must")=>({id,userText:text,target:text,importance,field:"qualitative",comparison:"requires-verification"});
  const req=[...criteria,q("house","Houses"),q("region","Northern California"),q("front","Front garden"),q("rear","Rear garden"),q("near","Close to Example Center","prefer"),q("solar","Solar panels")];
  const p={...listing,facts:[
    {label:"Beds",value:5},{label:"Baths",value:4},{label:"Property type",value:"Single-family"},
    {label:"Listing status",value:"For sale"},{label:"Asking price",value:1180000},
    {label:"Outdoor features",value:"Front and back yard, low-maintenance landscaping"},
    {label:"Assigned elementary school",value:"Fixture Elementary Public K-5 • Assigned • 0.1mi 9/10"},
    {label:"Solar panels",value:"Leased solar"},
    {label:"Listing status",value:"Pending",qualifier:"historical",effectiveDate:"2026-11-20",listingEventId:"fixture-event"}
  ]};
  const back={...p,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/back"},facts:[{label:"Backyard",value:"Mature trees"},{label:"Front garden",value:"No front garden",qualifier:"conflicting"}]};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,criteria:req,reviewedAt:time,listings:[p,back],searchContext:{geography:{region:"Northern California",anchor:"Example Center"}}}});
  assert.ok(!r.isError,JSON.stringify(r));
  const s=r.structuredContent,model=s.textPresentation, row=model.properties.find(x=>x.address===p.address);
  const comparison=model.inventory.find(x=>x.id===row.id).criterionComparison;
  const find=id=>comparison.find(c=>c.criterionId===id);
  for(const id of ["school","front","rear","region","near","solar"])assert.equal(find(id).status,"unknown");
  assert.match(find("front").preview,/Front and back yard/);
  assert.match(find("rear").preview,/Front and back yard/);
  assert.match(find("school").preview,/9\/10/);
  assert.match(find("region").preview,/Example City, CA/);
  assert.match(find("solar").preview,/Leased solar/);
  const second=model.inventory.find(x=>x.id!==row.id).criterionComparison;
  assert.match(second.find(c=>c.criterionId==="front").preview,/conflicting/);
  assert.match(second.find(c=>c.criterionId==="rear").preview,/Mature trees/);
  assert.doesNotMatch(second.find(c=>c.criterionId==="rear").preview,/No front garden/);
  assert.equal(row.observations.find(o=>o.qualifier==="historical").effectiveDate,"2026-11-20");
  assert.equal(row.observations.find(o=>o.qualifier==="historical").listingEventId,"fixture-event");
  assert.equal(s.decisionView.counts.recommended,0);
  assert.match(model.text,/Front garden \| Rear garden \| Close to Example Center \(preferred\) \| Solar panels/);
  assert.match(model.text,/Retrieval trace not supplied/);
  assert.match(model.text,/Saved inventory by reported location.*Example City, CA: 2/);
  assert.equal(s.ingestionReceipt.receivedFacts,p.facts.length+back.facts.length);
 }finally{await client.close();await server.close();}
});

test("explicit region classification supports exact criterion; missing or contradictory geography is not inferred",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"exact-region-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const region={id:"region",userText:"Northern California",target:"Northern California",importance:"must",field:"qualitative",comparison:"requires-verification"};
  const p={...listing,facts:[...listing.facts,{label:"Region",value:"Northern California"}]};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,criteria:[region],reviewedAt:time,listings:[p]}});
  assert.ok(!r.isError,JSON.stringify(r));
  const s=r.structuredContent;
  const c=s.textPresentation.properties[0].criteria[0];
  assert.equal(c.status,"verified");
  assert.equal(c.derivedObservationIds.length,1);
  const next=await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,chatgptResponse:unavailableDebug,operations:[{type:"ingest-discovery",listings:[{...listing,facts:[{label:"Region",value:"Southern California",qualifier:"conflicting"}]}]}]}});
  assert.ok(!next.isError,JSON.stringify(next));
  assert.notEqual(next.structuredContent.textPresentation.properties[0].criteria[0].status,"verified");
 }finally{await client.close();await server.close();}
});

test("MCP exact comparison is revision-bound, complete, repeatable, and runtime/refinement receipts are truthful",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"comparison-receipt",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=(name,args={})=>client.callTool({name,arguments:args});
  const ok=async(name,args)=>{const r=await call(name,args);assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const runtime=await ok("get_homelens_runtime");
  assert.equal(runtime.version,"0.2.116");assert.equal(runtime.persistence,"process-local");
  const listings=Array.from({length:40},(_,i)=>({...listing,address:(i+1)+" Synthetic Fixture Rd",source:{...source,recordId:String(i),url:"https://example.org/"+i}}));
  const start=await ok("submit_discovered_homes",{chatgptResponse:unavailableDebug,criteria,reviewedAt:time,listings,searchContext:{geography:{anchor:"Example Center"}}});
  assert.deepEqual(start.runtimeReceipt,runtime);
  const args={sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision};
  const a=await ok("get_home_comparison",args);
  assert.deepEqual(a,await ok("get_home_comparison",args));
  assert.deepEqual(a.comparison,start.textPresentation.comparison);
  assert.equal(a.comparison.rows.length,40);
  assert.ok(a.comparison.rows.every(row=>row.cells.length===a.comparison.columns.length));
  assert.equal(new Set(a.comparison.rows.map(r=>r.id)).size,40);
  assert.ok(start.textPresentation.text.includes(a.comparison.markdown));
  assert.ok(a.markdown.includes(a.comparison.markdown));
  assert.deepEqual(await ok("get_home_workspace",{sessionId:args.sessionId}),start);
  const next=await ok("refine_home_workspace",{...args,operations:[{type:"update-search-context",geography:{anchor:"Example Center",radius:{distance:25,unit:"mi"}}}]});
  assert.equal(next.workspace.revision,args.expectedRevision+1);
  assert.equal(next.searchContext.geography.radius.distance,25);
  assert.deepEqual(next.properties,start.properties);
  assert.deepEqual(next.runtimeReceipt,runtime);
  for(const name of ["get_home_comparison","refine_home_workspace"]){
    const stale=await call(name,name==="get_home_comparison"?args:{...args,operations:[{type:"update-search-context",geography:{anchor:"Example Center",radius:{distance:15,unit:"mi"}}}]});
    assert.equal(stale.isError,true);
    assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
    assert.equal(stale.structuredContent.saved,false);
    assert.equal(stale.structuredContent.currentRevision,next.workspace.revision);
  }
  const unknown=await call("refine_home_workspace",{sessionId:"00000000-0000-4000-8000-000000000001",expectedRevision:1,operations:[{type:"update-search-context",geography:{anchor:"Example Center"}}]});
  assert.equal(unknown.isError,true);assert.equal(unknown.structuredContent.code,"WORKSPACE_UNAVAILABLE");assert.equal(unknown.structuredContent.saved,false);
  assert.deepEqual(await ok("get_home_workspace",{sessionId:args.sessionId}),next);
  const revised=await ok("get_home_comparison",{...args,expectedRevision:next.workspace.revision});
  assert.equal(revised.workspace.revision,next.workspace.revision);assert.deepEqual(revised.comparison,next.textPresentation.comparison);
 }finally{await client.close();await server.close();}
});

test("ChatGPT discovery debug archive preserves verbatim text per search without affecting HomeLens decisions",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"discovery-debug",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=(name,args)=>client.callTool({name,arguments:args});
  const original="  Native draft\r\n\n- Unselected home: 99 Fixture Rd — $1.2M\n- School not verified.\n[Source](https://example.org/a)\n  ";
  const debug={status:"complete",provenance:"native-draft",text:original,retentionAuthorized:true};
  const request={criteria,reviewedAt:time,listings:[listing]};
  const omitted=await call("submit_discovered_homes",request);
  assert.ok(!omitted.isError);
  const schema=(await client.listTools()).tools.find(t=>t.name==="submit_discovered_homes").inputSchema;
  assert.ok(!schema.required.includes("chatgptResponse"));
  const baseline=await call("submit_discovered_homes",{...request,chatgptResponse:unavailableDebug});
  assert.ok(!baseline.isError,JSON.stringify(baseline));
  const started=await call("submit_discovered_homes",{...request,chatgptResponse:debug});
  assert.ok(!started.isError,JSON.stringify(started));
  const s=started.structuredContent;
  assert.deepEqual(s.propertyResults,baseline.structuredContent.propertyResults);
  assert.deepEqual(s.textPresentation,baseline.structuredContent.textPresentation);
  assert.equal(s.properties.length,1); // The unselected narrative lead is not fabricated into a record.
  assert.equal(started.content.at(-1).text,original);
  assert.equal(s.chatgptDebugReceipt.entries[0].bytes,Buffer.byteLength(original,"utf8"));
  assert.equal(s.chatgptDebugReceipt.entries[0].provenance,"native-draft");
  assert.equal(s.chatgptDebugReceipt.hiddenToolResultsAvailable,false);
  assert.equal(s.chatgptDebugReceipt.finalHostResponseAvailable,false);
  const args={sessionId:s.workspace.sessionId,expectedRevision:1};
  const read=await call("get_home_discovery_debug",args);
  assert.equal(read.structuredContent.archive[0].text,original);
  assert.equal(read.content.at(-1).text,original);
  assert.deepEqual(read.structuredContent, (await call("get_home_discovery_debug",args)).structuredContent);
  const missing=await call("get_home_discovery_debug",{sessionId:baseline.structuredContent.workspace.sessionId,expectedRevision:1});
  assert.equal(missing.structuredContent.archive[0].status,"unavailable");
  assert.equal(missing.structuredContent.archive[0].text,null);
  const partial="More homes found — garden uncertain.\n";
  const next=await call("refine_home_workspace",{...args,operations:[{type:"ingest-discovery",listings:[{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/b"}}]}],
    chatgptResponse:{status:"partial",provenance:"native-response",text:partial,reason:"Only this excerpt was available",retentionAuthorized:true}});
  assert.ok(!next.isError,JSON.stringify(next));
  assert.equal(next.content.at(-1).text,partial);
  const archive=await call("get_home_discovery_debug",{...args,expectedRevision:2});
  assert.deepEqual(archive.structuredContent.archive.map(e=>[e.revision,e.status,e.text]),[[1,"complete",original],[2,"partial",partial]]);
  const stale=await call("get_home_discovery_debug",args);assert.equal(stale.isError,true);
  assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
  const refine=await call("refine_home_workspace",{...args,expectedRevision:2,operations:[{type:"update-search-context",geography:{anchor:"Example"}}]});
  assert.ok(!refine.isError);assert.deepEqual(refine.structuredContent.chatgptDebugReceipt,next.structuredContent.chatgptDebugReceipt);
  const denied=await call("refine_home_workspace",{...args,expectedRevision:3,operations:[{type:"update-search-context",geography:{anchor:"Other"}}],chatgptResponse:{...debug,retentionAuthorized:false}});
  assert.equal(denied.isError,true);
  const post=await call("get_home_workspace",{sessionId:args.sessionId});
  assert.deepEqual(post.structuredContent,refine.structuredContent);
  const optional=await call("refine_home_workspace",{...args,expectedRevision:3,operations:[{type:"ingest-discovery",listings:[listing]}]});
  assert.ok(!optional.isError);
  assert.equal(optional.structuredContent.chatgptDebugReceipt.entries.at(-1).status,"not-supplied");
  const final=await call("get_home_discovery_debug",{...args,expectedRevision:4});
  assert.equal(final.structuredContent.archive[2].text,null);
  assert.equal(final.structuredContent.archive[0].sha256,read.structuredContent.archive[0].sha256);
 }finally{await client.close();await server.close();}
});

test("debug response size and authorization limits never silently truncate or replace archived text",async()=>{
 const {chatgptDebugSchema,appendChatGPTDebug}=await import("../packages/application/src/chatgpt-debug.ts");
 const {createHash}=await import("node:crypto");
 const input={status:"complete",provenance:"native-response",text:"é".repeat(65536),retentionAuthorized:true};
 const valid=chatgptDebugSchema.parse(input);
 const archive=appendChatGPTDebug([],1,"initial-search",valid);
 assert.equal(archive[0].text,input.text);
 assert.equal(archive[0].bytes,131072);
 assert.equal(archive[0].sha256,createHash("sha256").update(input.text).digest("hex"));
 assert.equal(chatgptDebugSchema.safeParse({...input,text:input.text+"é"}).success,false);
 assert.equal(chatgptDebugSchema.safeParse({...input,retentionAuthorized:false}).success,false);
 assert.equal(chatgptDebugSchema.safeParse({...input,status:"partial"}).success,false);
 assert.equal(chatgptDebugSchema.safeParse({status:"unavailable",reason:"Not exposed by host"}).success,true);
 let full=archive;
 for(let i=2;i<=4;i++)full=appendChatGPTDebug(full,i,"additional-discovery",valid);
 assert.throws(()=>appendChatGPTDebug(full,5,"additional-discovery",valid),/DEBUG_ARCHIVE_CAPACITY/);
 assert.equal(full.length,4);assert.equal(full[0].text,input.text);
});

test("exact pre-normalization accepted packet and all 42 submitted facts survive; generic sale price is evaluated",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"input-archive",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=(name,args)=>client.callTool({name,arguments:args});
  const budget={id:"budget",field:"askingPrice",comparison:"at-most",threshold:1749999,userText:"under $1.75 million",target:"property",importance:"must"};
  const listings=Array.from({length:7},(_,i)=>({...listing,address:i+" Example Rd",source:{...source,url:source.url+"/"+i},facts:[
    {label:" Price ",value:"$1,498,000"},{label:"Beds",value:4},{label:"Baths",value:3},{label:"Status",value:"For sale"},
    {label:"Assigned elementary",value:"Example Elementary 1.2mi"},{label:"Outdoor",value:"Landscaping front and back"}]}));
  const request={criteria:[budget,...criteria],reviewedAt:time,listings};
  const result=await call("submit_discovered_homes",request);assert.ok(!result.isError,JSON.stringify(result));
  const s=result.structuredContent;
  assert.equal(s.textPresentation.inventory.length,7);
  assert.ok(s.textPresentation.inventory.every(r=>r.price.includes("1,498,000")));
  assert.ok(s.textPresentation.properties.every(r=>r.criteria.find(c=>c.id==="budget").status==="verified"));
  assert.ok(s.textPresentation.properties.every(r=>r.criteria.find(c=>c.id==="school").status==="unknown"));
  const args={sessionId:s.workspace.sessionId,expectedRevision:1};
  const debug=await call("get_home_input_debug",args);assert.ok(!debug.isError,JSON.stringify(debug));
  const d=debug.structuredContent;
  assert.deepEqual(d.archive[0].arguments,request);
  assert.equal(d.lineage.received,42);assert.equal(d.lineage.canonicalPreserved,42);assert.equal(d.lineage.presentationPreserved,42);
  const updated=await call("refine_home_workspace",{...args,operations:[{type:"ingest-discovery",listings:[{...listings[0],facts:[{label:"School rating",value:"8/10"}]}]}]});
  assert.ok(!updated.isError,JSON.stringify(updated));
  const after=await call("get_home_input_debug",{...args,expectedRevision:2});
  assert.equal(after.structuredContent.lineage.received,43);assert.equal(after.structuredContent.lineage.presentationPreserved,43);
  assert.deepEqual(after.structuredContent.archive[0].arguments,request);
  assert.equal((await call("get_home_input_debug",args)).isError,true);
 }finally{await client.close();await server.close();}
});
test("generic Price must not become an asking price without consistent reported sale status",()=>{
 for(const statuses of [[],[{label:"Status",value:"Sold"}],[{label:"Status",value:"For rent"}],
  [{label:"Status",value:"Active"}],[{label:"Status",value:"For sale"},{label:"Status",value:"Sold",qualifier:"conflicting"}],
  [{label:"Status",value:"For sale",qualifier:"historical"}]]){
  const p=normalizeLightweightBatch({listings:[{...listing,facts:[{label:"Price",value:"$1,000,000"},...statuses]}]}).properties[0];
  assert.equal(p.dossier.claims[0].key,"sourceFact");
 }
});
test("input archive capacity is explicit and retains earlier accepted arguments",async()=>{
 const {appendInputArchive,inputArchiveReceipt}=await import("../packages/application/src/input-archive.ts");
 const small={text:" original "},first=appendInputArchive([],1,"submit_discovered_homes",small);
 const second=appendInputArchive(first,2,"refine_home_workspace",{text:"x".repeat(2*1024*1024)});
 assert.deepEqual(second[0].arguments,small);
 assert.equal(second[1].status,"capacity-omitted");assert.equal(second[1].arguments,null);
 assert.equal(inputArchiveReceipt(second).entries[1].sha256.length,64);
 assert.equal("arguments" in inputArchiveReceipt(second).entries[0],false);
});

test("audit replay shape: exact discovery limitation, explicit listing bathroom equivalents, unknown area units and school rating",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"audit-p0",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=(name,args)=>client.callTool({name,arguments:args});
  const baths={id:"bath",field:"bathrooms",comparison:"at-least",threshold:3,userText:"At least 3 bathrooms",target:"property",importance:"must"};
  const area={id:"area",field:"squareFeet",comparison:"at-least",threshold:2000,userText:"At least 2,000 sq ft",target:"property",importance:"must"};
  const cases=[
    [{label:"Full bathrooms",value:"2"},{label:"Partial bathrooms",value:"1"},{label:"Bathroom layout",value:"2 full and 1 half"}],
    [{label:"Full bathrooms",value:3}],
    [{label:"Full bathrooms",value:2},{label:"Partial bathrooms",value:1}],
    [{label:"Full bathrooms",value:3},{label:"Bathroom layout",value:"2 full and 1 half"}],
    [{label:"Full bathrooms",value:2},{label:"Half bathrooms",value:1}]
  ];
  const listings=cases.map((facts,i)=>({...listing,address:i+" Synthetic Audit Rd",source:{...source,url:source.url+"/"+i},facts:[
    {label:"Beds",value:4},{label:"Baths",value:3},{label:"Living area",value:2714},{label:"Status",value:"For sale"},
    {label:"Assigned elementary school",value:"Example Elementary"},{label:"GreatSchools rating",value:"8/10"},{label:"School distance",value:"0.4mi"},
    ...facts]}));
  const input={criteria:[...criteria,baths,area],reviewedAt:time,listings,discoveryLimitation:"Partial region search; source unavailable."};
  const result=await call("submit_discovered_homes",input);assert.ok(!result.isError,JSON.stringify(result));
  const s=result.structuredContent,p=s.textPresentation.properties;
  assert.match(s.workspace.discoveryLimitation,/Partial region search/);
  assert.match(s.textPresentation.text,/Partial region search; source unavailable/);
  const row=i=>p.find(x=>x.address===i+" Synthetic Audit Rd"),detail=(i,id)=>row(i).criteria.find(c=>c.id===id);
  assert.equal(detail(0,"bath").status,"contradicted");assert.equal(row(0).listingFacts.bathrooms,3);
  assert.equal(row(0).dwelling.listingBathroomLayout.equivalent,2.5);
  assert.equal(detail(1,"bath").status,"verified");
  assert.equal(detail(2,"bath").status,"verified"); // generic partial is not necessarily half
  assert.equal(row(2).dwelling.listingBathroomLayout,null);
  assert.equal(detail(3,"bath").status,"conflicting");
  assert.equal(detail(4,"bath").status,"contradicted");
  for(let i=0;i<cases.length;i++){
    assert.equal(detail(i,"area").status,"unknown");assert.equal(detail(i,"school").status,"unknown");
    const inv=s.textPresentation.inventory.find(x=>x.id===row(i).id);
    assert.equal(inv.area,"2,714 (unit unknown)");
    assert.match(inv.criterionComparison.find(c=>c.criterionId==="school").preview,/8\/10/);
  }
  const readArgs={sessionId:s.workspace.sessionId,expectedRevision:1};
  const audit=await call("get_home_input_debug",readArgs);
  assert.deepEqual(audit.structuredContent.archive[0].arguments,input);
  assert.equal(audit.structuredContent.lineage.canonicalPreserved,listings.reduce((n,x)=>n+x.facts.length,0));
  assert.equal(audit.structuredContent.lineage.presentationPreserved,audit.structuredContent.lineage.received);
  const comparison=await call("get_home_comparison",readArgs);
  assert.deepEqual(comparison.structuredContent.comparison,s.textPresentation.comparison);
  assert.equal(comparison.structuredContent.comparison.rows.length,5);
 }finally{await client.close();await server.close();}
});

test("text-first comparison calculates budget differences and groups all relevant school and garden evidence without changing fit",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"comparison-insights",version:"1"}); 
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const budget={id:"budget",field:"askingPrice",comparison:"at-most",threshold:1749999,userText:"Under $1.75 million",target:"purchase price",importance:"must"};
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const facts=[{label:"Beds",value:4},{label:"Baths",value:3},{label:"Assigned elementary school",value:"Fixture Elementary"},{label:"School rating",value:"9/10"},{label:"School distance",value:"0.3 mi"},
     {label:"Nearby elementary school",value:"Another Elementary"},{label:"Front yard",value:"Landscaped"},{label:"Outdoor",value:"Mature fruit trees"},{label:"Backyard",value:"Fenced garden"}];
  const make=(id,price,status="For sale",units="USD")=>({address:id+" Fixture Rd",city:"Example City",state:"CA",source:{...source,url:"https://example.org/"+id},
    facts:[...facts,{label:"Asking price",value:price,units},{label:"Listing status",value:status}]});
  const listings=[make("100",1498000),make("200",1800000),make("300",1749999),make("400",1000000,"Sold"),make("500",1000000,"For sale","CAD"),make("600",1000000,"Pending")];
  const req=[...criteria,budget,q("front","Front garden"),q("rear","Rear garden")];
  const start=await call("submit_discovered_homes",{criteria:req,reviewedAt:time,listings,transactionIntent:"buy"});
  const m=start.textPresentation;
  const row=id=>m.inventory.find(p=>p.address.startsWith(id+" "));
  assert.equal(row("100").budgetDifferences[0].difference,251999);
  assert.equal(row("100").budgetDifferences[0].direction,"below");
  assert.equal(row("200").budgetDifferences[0].direction,"above");
  assert.equal(row("200").budgetDifferences[0].difference,50001);
  assert.equal(row("300").budgetDifferences[0].direction,"at");
  for(const id of ["400","500","600"])assert.deepEqual(row(id).budgetDifferences,[]);
  const widget=await call("get_home_workspace",{sessionId:start.workspace.sessionId,presentation:"widget"});
  const cardBudget=id=>widget.textPresentation.properties.find(p=>p.id===row(id).id).budgetDifferences;
  assert.equal(cardBudget("100")[0].difference,251999);
  assert.equal(cardBudget("100")[0].direction,"below");
  for(const id of ["400","500","600"])assert.deepEqual(cardBudget(id),[]);
  assert.ok(!widget.textPresentation.properties.some(p=>p.observations||p.criteria));

  const comp=id=>row("100").criterionComparison.find(c=>c.criterionId===id);
  assert.match(comp("school").preview,/Fixture Elementary/);
  assert.match(comp("school").preview,/Another Elementary/);
  assert.match(comp("school").preview,/9\/10/);
  assert.match(comp("school").preview,/0.3 mi/);
  assert.equal(comp("school").status,"unknown");
  assert.equal(comp("school").evidenceGroups[0].source.url,"https://example.org/100");
  assert.equal(comp("front").status,"unknown");
  assert.equal(comp("rear").status,"unknown");
  assert.match(comp("front").preview,/Landscaped/);
  assert.match(comp("front").preview,/Mature fruit trees/);
  assert.doesNotMatch(comp("front").preview,/Fenced garden/);
  assert.match(comp("rear").preview,/Fenced garden/);
  assert.match(comp("rear").preview,/Mature fruit trees/);
  assert.doesNotMatch(comp("rear").preview,/Landscaped/);
  assert.equal(start.decisionView.counts.recommended,0);
  assert.match(m.comparison.markdown,/\$251,999 below maximum/);
  assert.match(m.comparison.markdown,/\$50,001 above maximum/);
  assert.equal(m.properties.flatMap(x=>x.observations).length,listings.flatMap(x=>x.facts).length);
  const read=await call("get_home_comparison",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision});
  assert.deepEqual(read.comparison,m.comparison);
  const revised=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,
    operations:[{type:"set-numeric-threshold",criterionId:"budget",threshold:2000000,userText:"At most $2 million",target:"purchase price"}]});
  assert.deepEqual(revised.properties,start.properties);
  assert.equal(revised.textPresentation.inventory.find(p=>p.address.startsWith("100 ")).budgetDifferences[0].difference,502000);
 }finally{await client.close();await server.close();}
});

test("related observation previews preserve differing school reports by source snapshot, without merging ratings",async()=>{
 const {groupComparisonEvidence,evidenceGroupPreview}=await import("../packages/application/src/comparison-insights.ts");
 const obs=[
  {label:"Assigned elementary school",value:"School A",units:null,qualifier:"reported",source},
  {label:"School rating",value:"9/10",units:null,qualifier:"reported",source},
  {label:"School rating",value:"4/10",units:null,qualifier:"historical",source:{...source,observedAt:"2025-01-01T00:00:00Z"}},
  {label:"Nearby school",value:"School B",units:null,qualifier:"reported",source:{...source,url:"https://example.org/b",recordId:"b"}}
 ];
 const groups=groupComparisonEvidence(obs,[0,1,2,3]);
 assert.equal(groups.length,3);
 assert.deepEqual(groups.map(g=>g.observationIndices),[[0,1],[2],[3]]);
 assert.match(evidenceGroupPreview(groups),/snapshot 1.*School A.*9\/10.*snapshot 2.*4\/10 \(historical\).*snapshot 3.*School B/);
 assert.equal(groups[0].source,source);
});

test("generic detail classification and partial evidence order preserve source facts without promoting unknown criteria",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"partial-evidence-audit",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const req=[criteria[0],q("house","House"),q("front","Front garden"),q("rear","Rear garden"),q("school","Good elementary schools")];
  const type={label:"Property detail",value:"Single-family Property Type"};
  const detail=value=>({label:"Property detail",value});
  const school={label:"Elementary school rating",value:"9/10"};
  const make=(id,facts)=>({...listing,address:id+" Fixture Rd",source:{...source,url:source.url+"/"+id},facts:[{label:"Beds",value:4},{label:"Listing status",value:"For sale"},...facts]});
  const listings=[
   make("100",[type,detail("* Landscaped front and back"),school]),
   make("200",[type,detail("* Front yard"),detail("Landscaped backyard"),school]),
   make("300",[type,detail("* Front yard"),detail("* Back yard"),school]),
   make("400",[type]),
   make("500",[detail("Not single-family Property Type"),detail("A nearby single-family residence")]),
   make("600",[type,{label:"Property detail",value:"Condominium Property Type",qualifier:"conflicting"}]),
   make("700",[type,detail("No front garden"),detail("Landscaped front and back")]),
   make("800",[type,detail("Front yard and landscaped backyard")]),
   make("900",[{...type,qualifier:"historical"},detail("Potential front garden")])
  ];
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{criteria:req,reviewedAt:time,listings}});
  assert.ok(!r.isError,JSON.stringify(r));
  const s=r.structuredContent,m=s.textPresentation;
  const row=id=>m.properties.find(p=>p.address.startsWith(id+" "));
  const criterion=(id,c)=>row(id).criteria.find(x=>x.id===c);
  for(const id of ["100","200","300","400","700","800"])assert.equal(criterion(id,"house").status,"verified");
  for(const id of ["500","600","900"])assert.notEqual(criterion(id,"house").status,"verified");
  assert.equal(row("100").observations.find(o=>o.value===type.value).label,type.label);
  for(const id of ["100","200","300","400","700","800"])for(const c of ["front","rear","school"])assert.equal(criterion(id,c).status,"unknown");
  assert.equal(criterion("100","front").partialEvidence.strength,"specific");
  assert.equal(criterion("100","rear").partialEvidence.strength,"specific");
  assert.equal(criterion("200","front").partialEvidence.strength,"related");
  assert.equal(criterion("200","rear").partialEvidence.strength,"specific");
  assert.equal(criterion("300","front").partialEvidence.strength,"related");
  assert.equal(criterion("400","front").partialEvidence,null);
  assert.equal(criterion("700","front").partialEvidence,null);
  assert.equal(criterion("800","front").partialEvidence.strength,"related");
  assert.equal(criterion("800","rear").partialEvidence.strength,"specific");
  assert.equal(criterion("900","front").partialEvidence,null);
  const order=m.inventory.map(p=>p.address.split(" ")[0]);
  assert.ok(order.indexOf("100")<order.indexOf("200")&&order.indexOf("200")<order.indexOf("300")&&order.indexOf("300")<order.indexOf("400"),order.join(","));
  assert.equal(s.decisionView.counts.recommended,0);
  assert.equal(m.inventory.length,listings.length);
  assert.equal(m.properties.flatMap(x=>x.observations).length,listings.flatMap(x=>x.facts).length);
  assert.match(m.comparison.markdown,/specific partial evidence/);
 }finally{await client.close();await server.close();}
});

test("same-address compatible cross-publisher records appear once without resolving identity or transferring facts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"possible-identity",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const shared=[{label:"Beds",value:5},{label:"Baths",value:4},{label:"Square feet",value:1934},{label:"Asking price",value:1180000},{label:"Listing status",value:"For sale"}];
  const make=(n,publisher,extra=[],replace={},address=n+" Synthetic Road")=>({
    address,city:"Example City",state:"CA",source:{publisher,url:"https://example.org/"+publisher+"/"+n+"/"+encodeURIComponent(address),observedAt:time},
    facts:[...shared.map(f=>({...f,value:replace[f.label]??f.value})),...extra]});
  const house={label:"Property type",value:"Single Family Residence"},garden={label:"Outdoor space",value:"Landscaped front yard"};
  const pair=(n,override={},extra=[],address)=>[make(n,"A",[house]),make(n,"B",extra,override,address)];
  const listings=[
   make("100","A",[house]),make("100","B",[garden]),
   ...pair("200",{"Asking price":1200000}),
   ...pair("300",{"Beds":4}),
   ...pair("400",{"Listing status":"Sold"}),
   ...pair("500",{},[],"500 Synthetic Road Unit 2"),
   ...pair("600"),make("600","C"),
   ...pair("700",{},[{label:"Property type",value:"Condominium"}]),
   ...pair("800",{},[{label:"Square feet",value:2000}]),
   make("900","A",[house]),{...make("900","B"),facts:shared.filter(f=>f.label!=="Square feet")}
  ];
  const req=[...criteria,q("house","houses"),q("front","front garden")];
  const input={criteria:req,reviewedAt:time,listings};
  const response=await client.callTool({name:"submit_discovered_homes",arguments:input});
  assert.ok(!response.isError,JSON.stringify(response));const s=response.structuredContent;
  assert.equal(s.properties.length,listings.length);assert.equal(s.results.length,listings.length);
  assert.equal(s.propertyResults.length,listings.length-3);
  const grouped=s.propertyResults.filter(r=>r.canonicalProperty.possibleDuplicate);
  assert.equal(grouped.length,2);
  const pairCard=grouped.find(r=>r.decision.property.address==="100 Synthetic Road"),tripleCard=grouped.find(r=>r.decision.property.address==="600 Synthetic Road");
  assert.equal(tripleCard.canonicalProperty.sourceRecordIds.length,3);
  assert.equal(pairCard.canonicalProperty.status,"unresolved");assert.equal(pairCard.canonicalProperty.sourceRecordIds.length,2);
  assert.equal(s.identityResolution.duplicateSourceRecordCount,0);
  assert.equal(pairCard.decision.criteria.find(c=>c.criterion.id==="front").status,"unknown");
  assert.equal(s.textPresentation.properties.flatMap(p=>p.observations).length,listings.reduce((n,p)=>n+p.facts.length,0));
  assert.match(s.textPresentation.comparison.markdown,/2 \(possible duplicate; identity unresolved\)/);
  const row=s.textPresentation.properties.find(p=>p.address==="100 Synthetic Road");
  assert.equal(row.sourceRecords.length,2);assert.equal(row.observations.filter(o=>o.label==="Outdoor space").length,1);
  const d=await client.callTool({name:"get_home_input_debug",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision}});
  assert.deepEqual(d.structuredContent.archive[0].arguments,input);
  assert.equal(d.structuredContent.lineage.received,d.structuredContent.lineage.presentationPreserved);
  assert.equal(d.structuredContent.lineage.received,d.structuredContent.lineage.canonicalPreserved);
  // New contradiction must split the provisional display association, not erase the old source.
  const next=await client.callTool({name:"refine_home_workspace",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,
    operations:[{type:"ingest-discovery",listings:[{...listings[1],facts:[{label:"Asking price",value:1250000}]}]}]}});
  assert.ok(!next.isError,JSON.stringify(next));
  assert.equal(next.structuredContent.propertyResults.length,listings.length-2);
  assert.equal(next.structuredContent.properties.length,listings.length);
 }finally{await client.close();await server.close();}
});

test("missing context derives a soft radius from one clear proximity preference, not a verified search area",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"anchor-fallback",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const near=(userText)=>({id:"near",userText,target:userText,field:"qualitative",comparison:"requires-verification",importance:"prefer"});
  const input={criteria:[...criteria,near("close to Example City")],reviewedAt:time,listings:[listing]};
  const s=await call("submit_discovered_homes",input);
  assert.equal(s.searchContext,undefined);
  assert.deepEqual(s.textPresentation.defaultDiscoveryRadius,{distance:30,unit:"mi",anchor:"Example City",origin:"default"});
  assert.match(s.textPresentation.text,/Proximity reference from your preference: Example City/);
  assert.match(s.textPresentation.text,/15 \/ 30 \/ 50 miles/);
  assert.equal(s.results[0].decision.criteria.find(c=>c.criterion.id==="near").status,"unknown");
  const snapshot=await call("get_home_input_debug",{sessionId:s.workspace.sessionId,expectedRevision:1});
  assert.deepEqual(snapshot.archive[0].arguments,input);
  const next=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:1,operations:[{type:"update-search-context",geography:{anchor:"Example City",radius:{distance:25,unit:"mi"},directions:["east"]}}]});
  assert.equal(next.textPresentation.defaultDiscoveryRadius,null);
  assert.equal(next.textPresentation.preferenceAnchor,null);
  assert.match(next.textPresentation.text,/Radius: 25 mi/);
  assert.deepEqual(next.properties,s.properties);assert.deepEqual(next.criteria,s.criteria);
  const cleared=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:next.workspace.revision,operations:[{type:"update-search-context",geography:null}]});
  assert.equal(cleared.textPresentation.defaultDiscoveryRadius,null);
  for(const label of ["near good schools","near Example City or Other City","near Downtown","near Example City within 20 miles"]){
    const testResult=await call("submit_discovered_homes",{...input,criteria:[...criteria,near(label)]});
    assert.equal(testResult.textPresentation.defaultDiscoveryRadius,null,label);
  }
 }finally{await client.close();await server.close();}
});

test("generic house requests accept single and multi-family classifications without inferring unit scope",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"house-type",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const types=["Single-family","Multi-family","Duplex","Triplex","Fourplex","Condominium","Not single-family",null];
  const listings=types.map((type,i)=>({...listing,address:(100+i)+" Type Rd",source:{...source,url:source.url+"/type/"+i},facts:[
    {label:"Listing status",value:"For sale"},{label:"Price",value:1000000},{label:"Beds",value:4},
    ...(type?[{label:"Property type",value:type}]:[])]}));
  const call=async userText=>{
    const r=await client.callTool({name:"submit_discovered_homes",arguments:{criteria:[q("house",userText)],reviewedAt:time,listings}});
    assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;
  };
  const s=await call("houses");
  const status=(s,i)=>s.textPresentation.properties.find(p=>p.address===(100+i)+" Type Rd").criteria[0].status;
  for(let i=0;i<5;i++)assert.equal(status(s,i),"verified",types[i]);
  for(let i=5;i<types.length;i++)assert.notEqual(status(s,i),"verified",types[i]);
  for(let i=0;i<5;i++)assert.equal(s.textPresentation.inventory.find(p=>p.address.startsWith((100+i)+" ")).propertyType,types[i]);
  const single=await call("single-family houses"),multi=await call("multi-family houses");
  assert.equal(status(single,0),"verified");assert.notEqual(status(single,1),"verified");
  assert.notEqual(status(multi,0),"verified");assert.equal(status(multi,1),"verified");assert.equal(status(multi,2),"verified");
 }finally{await client.close();await server.close();}
});

test("outdoor-only same-address secondary publishers remain source-attributed, not separate availability leads",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"supplemental-yard",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,userText)=>({id,userText,target:userText,importance:"must",field:"qualitative",comparison:"requires-verification"});
  const make=(n,publisher,facts,address=n+" Fixture Road")=>({address,city:"Example City",state:"CA",source:{publisher,url:"https://example.org/"+publisher+"/"+n+"/"+encodeURIComponent(address),observedAt:time},facts});
  const active=[{label:"Property type",value:"Single-family"},{label:"Listing status",value:"For sale"},{label:"Price",value:1000000},{label:"Beds",value:4},{label:"Baths",value:3}];
  const yard={label:"Yard",value:"Front Yard, Back Yard, Landscape Back, Landscape Front, Garden/Play"};
  const pair=(n,facts,address)=>[make(n,"A",active),make(n,"B",facts,address)];
  const listings=[...pair(100,[yard]),...pair(200,[yard,{label:"Listing status",value:"Sold"}]),...pair(300,[yard,{label:"Price",value:900000}]),
    ...pair(400,[yard],"400 Fixture Road Unit B"),...pair(500,[]),...pair(600,[yard]),make(600,"C",[yard]),
    ...pair(700,[{...yard,qualifier:"conflicting"}])];
  const input={criteria:[criteria[0],q("front","Front garden")],reviewedAt:time,listings};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:input});
  assert.ok(!r.isError,JSON.stringify(r));const s=r.structuredContent;
  assert.equal(s.properties.length,listings.length);assert.equal(s.propertyResults.length,listings.length-1);
  const group=s.propertyResults.filter(p=>p.canonicalProperty.supplementalEvidence);
  assert.equal(group.length,1);assert.equal(group[0].decision.property.address,"100 Fixture Road");assert.equal(group[0].opportunity.status,"sale-reported");
  assert.equal(group[0].decision.criteria.find(c=>c.criterion.id==="front").status,"unknown");
  const row=s.textPresentation.properties.find(p=>p.address==="100 Fixture Road");
  assert.equal(row.sourceRecords.length,2);assert.equal(row.observations.find(o=>o.label==="Yard").source.publisher,"B");
  assert.match(s.textPresentation.comparison.markdown,/supplemental evidence; identity unresolved/);
  assert.equal(s.textPresentation.properties.flatMap(p=>p.observations).length,listings.reduce((n,p)=>n+p.facts.length,0));
  const debug=await client.callTool({name:"get_home_input_debug",arguments:{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision}});
  assert.deepEqual(debug.structuredContent.archive[0].arguments,input);
 }finally{await client.close();await server.close();}
});

test("every saved search revision offers the exact non-enumerated Markdown report with receipt before large content",async()=>{
 const {createHash}=await import("node:crypto");
 const server=createHomeLensServer(),client=new Client({name:"report-artifact",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const listings=Array.from({length:40},(_,i)=>({...listing,address:(i+100)+" Report Road",source:{...source,url:source.url+"/report/"+i}}));
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r;};
  const start=await call("submit_discovered_homes",{criteria,reviewedAt:time,listings});
  const verify=async r=>{
   const s=r.structuredContent,report=s.comparisonExport;
   assert.equal(report.revision,s.workspace.revision);
   assert.equal(report.sourceRecords,40);assert.equal(report.propertyEntries,40);
   assert.match(report.filename,/^HomeLens-.*-revision-\d+\.md$/);
   assert.ok(r.content[0].text.startsWith("HomeLens 0.2.116 · session "+s.workspace.sessionId));
   assert.ok(r.content[0].text.indexOf(report.filename)<r.content[0].text.indexOf(s.textPresentation.text));
   assert.ok(r.content[0].text.endsWith(s.textPresentation.text));
   const link=r.content.find(c=>c.type==="resource_link");
   assert.equal(link.uri,report.uri);assert.equal(link.name,report.filename);assert.equal(link.mimeType,"text/markdown");
   const read=await client.readResource({uri:report.uri});
   const comparison=await call("get_home_comparison",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision});
   assert.deepEqual(comparison.structuredContent.comparisonExport,report);
   const markdown=read.contents[0].text;
   assert.equal(markdown,comparison.structuredContent.markdown);
   assert.equal(comparison.content[0].text,markdown);
   assert.equal(Buffer.byteLength(markdown,"utf8"),report.bytes);
   assert.equal(createHash("sha256").update(markdown).digest("hex"),report.sha256);
   assert.equal(comparison.structuredContent.comparison.rows.length,40);
   const resources=await client.listResources();assert.ok(!resources.resources.some(r=>r.uri===report.uri));
   return report;
  };
  const report=await verify(start);
  const next=await call("refine_home_workspace",{sessionId:start.structuredContent.workspace.sessionId,expectedRevision:1,operations:[{type:"update-search-context",geography:{region:"Example Region"}}]});
  const revised=await verify(next);
  assert.notEqual(revised.uri,report.uri);assert.notEqual(revised.filename,report.filename);
  await assert.rejects(client.readResource({uri:report.uri}));
  await assert.rejects(client.readResource({uri:"homelens://workspace/00000000-0000-4000-8000-000000000001/1/comparison.md"}));
 }finally{await client.close();await server.close();}
});

test("abbreviated school fact labels from native discovery are visible without inventing rating thresholds or school linkage",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"compact-school-labels",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const facts=[{label:"status",value:"For sale"},{label:"askingPrice",value:1500000},{label:"bedrooms",value:5},{label:"bathrooms",value:3},
    {label:"assignedSchool",value:"Fixture Elementary School"},{label:"grades",value:"K-5"},{label:"distance",value:"0.4 mi"},
    {label:"GreatSchools",value:"9/10"},{label:"outdoors",value:"Landscaped front and back yards"},{label:"propertyType",value:"Single-family"}];
  const make=(i,fs)=>({...listing,address:(100+i)+" School Rd",source:{...source,url:source.url+"/school/"+i},facts:fs});
  const listings=[make(0,facts),make(1,facts.map(f=>f.label==="GreatSchools"?{...f,value:"4/10"}:f)),make(2,[{label:"distance",value:"3 mi"},{label:"grades",value:"K-5"}]),make(3,[{label:"assignedSchool",value:"Other Elementary"},{label:"distance",value:"2 mi"}])];
  const input={criteria,reviewedAt:time,listings};
  const r=await client.callTool({name:"submit_discovered_homes",arguments:input});
  assert.ok(!r.isError,JSON.stringify(r));const s=r.structuredContent;
  const row=i=>s.textPresentation.inventory.find(p=>p.address.startsWith((100+i)+" "));
  const school=(i)=>row(i).criterionComparison.find(c=>c.criterionId==="school");
  assert.match(school(0).preview,/assignedSchool: Fixture Elementary School/);
  assert.match(school(0).preview,/GreatSchools: 9\/10/);
  assert.match(school(0).preview,/distance \(target unspecified\): 0.4 mi/);
  assert.match(school(0).preview,/grades \(school linkage unconfirmed\): K-5/);
  assert.match(school(1).preview,/GreatSchools: 4\/10/);
  assert.equal(school(0).status,"unknown");assert.equal(school(1).status,"unknown");
  assert.equal(school(0).partialEvidence.strength,school(1).partialEvidence.strength);
  assert.doesNotMatch(school(2).preview,/3 mi|K-5/);assert.doesNotMatch(school(3).preview,/2 mi/);
  assert.equal(row(0).area,"—");assert.equal(s.decisionView.counts.recommended,0);
  assert.match(s.textPresentation.comparison.markdown,/GreatSchools: 9\/10/);
  const debug=await client.callTool({name:"get_home_input_debug",arguments:{sessionId:s.workspace.sessionId,expectedRevision:1}});
  assert.deepEqual(debug.structuredContent.archive[0].arguments,input);
  assert.equal(debug.structuredContent.lineage.received,debug.structuredContent.lineage.presentationPreserved);
  assert.equal(debug.structuredContent.lineage.received,debug.structuredContent.lineage.canonicalPreserved);
 }finally{await client.close();await server.close();}
});

test("lossless downloadable comparison exposes ambiguous labels, repeated observations and coverage independently of interpretation",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"evidence-export",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const c=[...criteria,{id:"house",field:"qualitative",comparison:"requires-verification",userText:"houses",target:"houses",importance:"must"}];
  const unknown={label:"Unfamiliar feature",value:"Original detail | not classified"};
  const make=(i,facts)=>({...listing,address:(100+i)+" Evidence Road",source:{...source,url:source.url+"/evidence/"+i},facts});
  const base=[{label:"Status",value:"For sale"},{label:"Price",value:1100000},{label:"Beds",value:3}];
  const input={criteria:c,reviewedAt:time,discoveryLimitation:"Another publisher reported pending; other candidates omitted.",listings:[
    make(0,[...base,{label:"Type",value:"Single-family"},{label:"Assigned elementary school",value:"Fixture School"},{label:"Rating",value:"7/10"},{label:"School miles",value:0.4},unknown,unknown]),
    make(1,[...base,{label:"Type",value:"Duplex"},{label:"Rating",value:"6/10"}]),
    make(2,[...base,{label:"Type",value:"Roof tile"},{label:"Assigned school",value:"Other School"},{label:"Rating",value:"4/5"}]),
    make(3,[...base,{label:"Type",value:"Condominium"},{label:"Assigned school",value:"Other School"},{label:"Rating",value:"6/10"}])
  ]};
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const s=await call("submit_discovered_homes",input),args={sessionId:s.workspace.sessionId,expectedRevision:1};
  const row=i=>s.textPresentation.inventory.find(p=>p.address.startsWith((100+i)+" "));
  const check=(i,id)=>row(i).criterionComparison.find(c=>c.criterionId===id);
  assert.equal(row(0).propertyType,"Single-family");assert.equal(row(1).propertyType,"Duplex");
  assert.equal(check(0,"house").status,"verified");assert.equal(check(1,"house").status,"verified");
  assert.equal(row(2).propertyType,"—");assert.equal(check(2,"house").status,"unknown");
  assert.equal(check(3,"house").status,"unknown");
  assert.match(check(0,"school").preview,/Rating \(school linkage unconfirmed\): 7\/10/);
  assert.doesNotMatch(check(1,"school").preview,/6\/10/);assert.doesNotMatch(check(2,"school").preview,/4\/5/);
  assert.equal(check(0,"school").status,"unknown");
  const comparison=await call("get_home_comparison",args);
  const report=comparison.markdown;
  assert.match(report,/Workspace phase: partial/);
  assert.match(report,/Another publisher reported pending; other candidates omitted/);
  assert.match(report,/Unstructured limitations are not reconciled listing-status evidence/);
  const ledger=report.split("## Retained source observations")[1];
  assert.equal(ledger.split("\n").filter(line=>line.includes("| Unfamiliar feature |")).length,2);
  assert.match(ledger,/Roof tile/);assert.match(ledger,/4\/5/);assert.match(ledger,/School miles/);
  const rows=ledger.split("\n").filter(line=>line.startsWith("| ")&&!line.startsWith("| Original label")&&!line.startsWith("| ---"));
  assert.equal(rows.length,input.listings.reduce((total,p)=>total+p.facts.length,0));
  assert.equal((await client.readResource({uri:s.comparisonExport.uri})).contents[0].text,report);
  const debug=await call("get_home_input_debug",args);
  assert.deepEqual(debug.archive[0].arguments,input);
  assert.equal(debug.lineage.received,rows.length);
  assert.equal(debug.lineage.canonicalPreserved,rows.length);
  assert.equal(debug.lineage.presentationPreserved,rows.length);
 }finally{await client.close();await server.close();}
});

test("place-reference distance and regional support use known localities, not the search anchor or invented school matches",async()=>{
 const {approximateCityDistance,geographicPlace}=await import("../packages/data/src/place-reference.ts");
 const distance=approximateCityDistance("Concord","CA","San Francisco");
 assert.ok(distance.miles>=24&&distance.miles<=29); // catches offshore Census SF point
 assert.equal(approximateCityDistance("San Francisco","CA","San Francisco").miles,0);
 assert.equal(approximateCityDistance("Springfield","IL","Springfield"),null);
 assert.equal(approximateCityDistance("Example City","CA","San Francisco"),null);
 assert.equal(geographicPlace("Concord","CA",[{city:"Oakland",state:"CA"}]),null);
 assert.equal(geographicPlace("Los Angeles","CA").bayArea,false);
 const server=createHomeLensServer(),client=new Client({name:"place-reference-test",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const q=(id,label,importance="must")=>({id,field:"qualitative",comparison:"requires-verification",userText:label,target:label,importance});
  const make=(i,city,facts)=>({...listing,city,address:(100+i)+" Fixture Rd",source:{...source,url:source.url+"/geo/"+i},facts});
  const facts=[{label:"Status",value:"For sale"},{label:"Beds",value:4},{label:"Assigned elementary school",value:"Fixture Elementary"},{label:"Rating",value:"8/10"},{label:"School miles",value:0.4}];
  const input={criteria:[criteria[0],q("region","Northern California"),q("near","Close to San Francisco","prefer")],reviewedAt:time,searchContext:{geography:{anchor:"San Francisco"}},listings:[make(0,"Concord",facts),make(1,"Los Angeles",facts),make(2,"Example City",[{label:"Rating",value:"8/10"}]),make(3,"Concord",[...facts,{label:"Region",value:"Southern California",qualifier:"conflicting"}])]};
  const call=async(name,arguments_)=>{const r=await client.callTool({name,arguments:arguments_});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const s=await call("submit_discovered_homes",input);
  const row=i=>s.textPresentation.inventory.find(p=>p.address.startsWith((100+i)+" "));
  const status=(i,id)=>row(i).criterionComparison.find(c=>c.criterionId===id).status;
  assert.equal(status(0,"region"),"verified");assert.equal(status(0,"near"),"unknown");
  for(const i of [1,2,3])assert.equal(status(i,"region"),"unknown");
  assert.equal(row(0).cityDistance.miles,distance.miles);
  assert.equal(row(2).cityDistance,null);
  assert.match(row(0).schoolFacts,/Fixture Elementary/);assert.match(row(0).schoolFacts,/8\/10/);assert.match(row(0).schoolFacts,/School miles: 0.4/);
  assert.equal(row(2).schoolFacts,"—");
  const report=await call("get_home_comparison",{sessionId:s.workspace.sessionId,expectedRevision:1});
  assert.match(report.markdown,/Approx\. city distance to San Francisco/);assert.match(report.markdown,/Reported school information/);
  const debug=await call("get_home_input_debug",{sessionId:s.workspace.sessionId,expectedRevision:1});
  assert.deepEqual(debug.archive[0].arguments,input);
  assert.equal(debug.lineage.received,debug.lineage.presentationPreserved);
 }finally{await client.close();await server.close();}
});

test("widget range mutation round trip preserves eight saved homes and returns new bounds",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"range-widget",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const start=await call("submit_discovered_homes",{criteria:[criteria[0],{id:"price",field:"askingPrice",comparison:"at-most",threshold:2500000,userText:"Up to $2.5 million",target:"Up to $2.5 million",importance:"must"}],reviewedAt:time,transactionIntent:"buy",listings:Array.from({length:8},(_,i)=>({...listing,address:(i+100)+" Synthetic Rd",source:{...source,url:"https://example.org/range-"+i}}))});
  const sessionId=start.workspace.sessionId;
  const args={sessionId,expectedRevision:start.workspace.revision,presentation:"widget",operations:[{type:"set-purchase-price-range",minimum:522000,maximum:2750000}]};
  const next=await call("refine_home_workspace",args);
  assert.equal(next.workspace.revision,start.workspace.revision+1);
  assert.equal(next.properties.length,8);
  const {priceBounds}=await import("../clients/chatgpt/price-range.ts");
  assert.deepEqual(priceBounds(next.criteria),{minimum:522000,maximum:2750000});
  const stale=await client.callTool({name:"refine_home_workspace",arguments:args});
  assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
  const refreshed=await call("get_home_workspace",{sessionId,presentation:"widget"});
  assert.deepEqual(refreshed,next);
 }finally{await client.close();await server.close();}
});

test("cumulative four-source discovery groups compatible cards, preserves favorites and all listing URLs",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"multi-source-inventory",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const facts=[{label:"Beds",value:4},{label:"Baths",value:3},{label:"Square feet",value:2100},{label:"Asking price",value:1250000},{label:"Listing status",value:"For sale"}];
  const make=(publisher,n,known=false)=>({address:n+" Synthetic Road",city:"Example City",state:"CA",source:{publisher,url:"https://example.org/"+publisher+"/"+n,observedAt:time},facts:[...facts,...(known?[{label:"Property type",value:"Single Family Residence"}]:[])]});
  const first=make("native",100);
  const start=await call("submit_discovered_homes",{criteria:[criteria[0]],reviewedAt:time,listings:[first,make("native",200,true)]});
  const card=start.propertyResults.find(r=>r.decision.property.address===first.address);
  const refine=(s,operations)=>call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations});
  const starred=await refine(start,[{type:"set-favorite",propertyId:card.canonicalProperty.id,favorite:true}]);
  const next=await refine(starred,[{type:"ingest-discovery",listings:[make("supplier-a",100,true),make("supplier-b",100),make("supplier-c",100),make("supplier-c",300,true)]}]);
  assert.equal(next.properties.length,6);
  assert.equal(next.propertyResults.length,3);
  const combined=next.propertyResults.find(r=>r.decision.property.address===first.address);
  assert.equal(combined.canonicalProperty.sourceRecordIds.length,4);
  assert.deepEqual(next.favorites.propertyIds,[combined.canonicalProperty.id]);
  const {propertySourceLinks}=await import("../clients/chatgpt/property-source-links.ts");
  const links=propertySourceLinks({...combined.source,recordId:combined.decision.property.sourceId},combined.canonicalProperty.sourceRecordIds,next.properties,next.results);
  assert.equal(links.length,4);assert.equal(new Set(links.map(l=>l.url)).size,4);
  assert.deepEqual((await call("get_home_workspace",{sessionId:next.workspace.sessionId,presentation:"widget"})).favorites,next.favorites);
 }finally{await client.close();await server.close();}
});

test("two revisions reconcile Active with Active for sale without discarding facts or genuine conflicts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"active-refinement-regression",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const facts=[{label:"Beds",value:4},{label:"Baths",value:3},{label:"Price",value:895000,units:"USD"}];
  const statuses=["Active","Active","Active","Active","Active","Active","Active","Current status unconfirmed","Reported active five months ago; current status unconfirmed","Sold","Sold"];
  const listings=statuses.map((status,i)=>({address:(100+i)+" Synthetic Status Rd",city:"Example City",state:"CA",source:{...source,recordId:"status-"+i,url:source.url+"/status/"+i},facts:[...facts,{label:"Listing status",value:status}]}));
  const start=await call("submit_discovered_homes",{criteria:[criteria[0],{id:"baths",field:"bathrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3 bathrooms",target:"3 bathrooms"},{id:"price",field:"askingPrice",comparison:"at-most",threshold:1750000,importance:"must",userText:"Under $1.75M",target:"Under $1.75M"}],reviewedAt:time,transactionIntent:"buy",transactionIntentConfirmedByUser:true,listings});
  assert.equal(start.decisionView.counts.recommended,0);
  const operations=listings.slice(0,7).map(l=>({type:"attach-property-research",propertyId:start.propertyResults.find(r=>r.source.recordId===l.source.recordId).canonicalProperty.id,source:l.source,facts:[{label:"Listing status",value:"Active for sale"},{label:"Transaction type",value:"sale"},{label:"Asking price",value:895000,units:"USD"}]}));
  const next=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations});
  assert.equal(next.workspace.revision,start.workspace.revision+1);
  assert.equal(next.properties.length,11);assert.equal(next.decisionView.counts.recommended,7);
  for(const l of listings.slice(0,7)){
   const r=next.results.find(r=>r.source.recordId===l.source.recordId);
   assert.equal(r.opportunity.status,"sale-reported");assert.equal(r.opportunity.actionable,true);
   assert.deepEqual(r.opportunity.statusReports.map(s=>s.value),["Active","Active for sale"]);
   const p=next.properties.find(p=>p.source.recordId===l.source.recordId);
   assert.ok(p.dossier.claims.some(c=>c.key==="transactionType"&&c.value==="sale"));
   assert.equal(p.dossier.claims.length,7);
  }
  assert.equal(next.marketStatusAudit.counts.conflicting,0);
  assert.equal(next.results.filter(r=>r.opportunity.status==="sold").length,2);
  assert.equal(next.results.filter(r=>r.opportunity.status==="unknown").length,2);
 }finally{await client.close();await server.close();}
});

test("bare Price is a sale asking amount only with compatible explicit sale context",()=>{
 const base={...listing,facts:[{label:"Listing status",value:"Active"},{label:"Price",value:895000,units:"USD"}]};
 const claims=(x)=>normalizeLightweightBatch({listings:[x]}).properties[0].dossier.claims;
 assert.equal(claims(base)[1].key,"sourceFact");
 for(const context of [{label:"Listing status",value:"Active for sale"},{label:"Transaction type",value:"sale"}])assert.equal(claims({...base,facts:[...base.facts,context]})[1].key,"askingPrice");
 assert.equal(claims({...base,facts:[...base.facts,{label:"Transaction type",value:"rental"}]})[1].key,"sourceFact");
});

test("default MCP handoff binds qualitative evidence, preserves partials, photo policy and real market conflicts",async()=>{
 const previous=process.env.HOMELENS_PHOTO_ORIGINS;
 process.env.HOMELENS_PHOTO_ORIGINS="https://photos.example.org,https://*.invalid.example,https://example.org/path";
 const server=createHomeLensServer(),client=new Client({name:"p0-handoff",version:"1"});
 if(previous===undefined)delete process.env.HOMELENS_PHOTO_ORIGINS;else process.env.HOMELENS_PHOTO_ORIGINS=previous;
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const garden={id:"garden",field:"qualitative",comparison:"requires-verification",userText:"Front and rear gardens",target:"Front and rear gardens",importance:"prefer"};
  const assessment=(polarity,sourceText,extra={})=>({label:"Outdoor space",value:"Reported outdoor space",sourceText,assessment:{criterionId:garden.id,userText:garden.userText,target:garden.target,polarity},...extra});
  const base=[{label:"Beds",value:4},{label:"Listing status",value:"Active (for sale)"},{label:"Transaction type",value:"Sale"}];
  const rows=[
   [...base,assessment("supports","Landscaped front and rear gardens")],
   [...base,assessment("unknown","Rear garden with mature trees")],
   [...base,assessment("supports","Front and rear gardens",{qualifier:"historical"})],
   [...base,assessment("supports","Front and rear gardens"),assessment("refutes","No rear garden")],
   [...base,assessment("supports","Front and rear gardens"),{label:"Listing status",value:"Pending"}],
   [...base,{label:"Listing status",value:"For rent"}],
   [...base,{label:"Transaction type",value:"Rent"}]
  ];
  const listings=rows.map((facts,i)=>({address:(100+i)+" Synthetic Garden Rd",city:"Example City",state:"CA",source:{...source,recordId:"garden-"+i,url:source.url+"/garden/"+i},facts,...(i===0?{photo:{url:"https://photos.example.org/house.jpg",sourceUrl:source.url+"/garden/0",attribution:"Fixture",displayAuthorized:true}}:{})}));
  const start=await call("submit_discovered_homes",{criteria:[criteria[0],garden],reviewedAt:time,listings});
  const row=i=>start.results.find(r=>r.source.recordId==="garden-"+i);
  const fit=i=>row(i).decision.criteria.find(c=>c.criterion.id===garden.id).status;
  assert.equal(fit(0),"verified");assert.equal(fit(1),"unknown");assert.equal(fit(2),"unknown");assert.equal(fit(3),"conflicting");
  assert.equal(row(0).opportunity.status,"sale-reported");
  for(const i of [4,5,6])assert.equal(row(i).opportunity.status,"conflicting");
  assert.equal(row(6).opportunity.statusReports[0].transactionConflict,true);
  assert.equal(start.properties[0].dossier.claims[3].originalValue,"Reported outdoor space");
  assert.equal(start.properties[0].dossier.claims[3].sourceText,"Landscaped front and rear gardens");
  const widget=await call("get_home_workspace",{sessionId:start.workspace.sessionId,presentation:"widget"});
  assert.deepEqual(widget.photoDelivery.allowedOrigins,["https://photos.example.org"]);
  assert.equal(widget.visualHandoff.authorizedPhotos,1);
  assert.deepEqual(widget.properties[0].photo,listings[0].photo);
  const next=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[{type:"attach-property-research",propertyId:start.propertyResults.find(r=>r.source.recordId==="garden-1").canonicalProperty.id,source:listings[1].source,facts:[assessment("supports","Both front and rear gardens")]}]});
  assert.equal(next.results.find(r=>r.source.recordId==="garden-1").decision.criteria.find(c=>c.criterion.id===garden.id).status,"verified");
  assert.equal(next.properties.length,listings.length);
  assert.throws(()=>normalizeLightweightBatch({listings:[{...listings[0],facts:[assessment("supports",undefined)]}]}),/Assessment requires/);
 }finally{await client.close();await server.close();}
});

test("live-shaped descriptions without quotes trigger one saved-observation review, then bind assessments without new facts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"saved-description-review",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r;};
  const q=(id,target)=>({id,field:"qualitative",comparison:"requires-verification",userText:target,target,importance:"prefer"});
  const description="Established gardens surround the house; large rear yard and highway access toward the city.";
  const facts=[{label:"Beds",value:4},{label:"Listing status",value:"for sale"},{label:"description",value:description}];
  const packet={criteria:[criteria[0],q("gardens","Established gardens"),q("front","Front garden"),q("proximity","Close to the city")],reviewedAt:time,
    listings:[{...listing,facts},{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:source.url+"/second"},facts:[...facts,{label:"description",value:"No front garden",qualifier:"historical"}]}],presentation:"compact"};
  const start=await call("submit_discovered_homes",packet),s=start.structuredContent;
  assert.match(start.content[0].text,/ACTION REQUIRED BEFORE FINAL RECOMMENDATIONS/);
  assert.equal(s.qualitativeReview.length,2);
  const task=s.qualitativeReview.find(t=>t.address===listing.address);
  assert.equal(task.observations.length,1);assert.equal(task.observations[0].value,description);
  const observationId=task.observations[0].observationId;
  const base={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,presentation:"compact"};
  const attempt=assessments=>client.callTool({name:"refine_home_workspace",arguments:{...base,operations:[{type:"assess-saved-observations",assessments}]}});
  assert.equal((await attempt([{observationId:"invented",criterionId:"gardens",polarity:"supports"}])).isError,true);
  assert.equal((await attempt([{observationId,criterionId:"beds",polarity:"supports"}])).isError,true);
  const updated=await attempt([{observationId,criterionId:"gardens",polarity:"supports"},{observationId,criterionId:"front",polarity:"unknown"},{observationId,criterionId:"proximity",polarity:"unknown"}]);
  assert.ok(!updated.isError,JSON.stringify(updated));
  assert.equal(updated.structuredContent.workspace.revision,2);
  assert.deepEqual(updated.structuredContent.qualitativeReview,[]);
  assert.doesNotMatch(updated.content[0].text,/ACTION REQUIRED BEFORE FINAL RECOMMENDATIONS/);
  const read=await call("get_home_workspace",{sessionId:s.workspace.sessionId});
  const full=read.structuredContent,p=full.properties.find(p=>p.address===listing.address),r=full.results.find(r=>r.decision.property.address===listing.address);
  assert.equal(full.properties.length,2);assert.deepEqual(full.criteria,packet.criteria);
  const derived=p.dossier.claims.find(c=>c.assessment?.criterionId==="gardens");
  assert.equal(derived.assessmentBasis,observationId);assert.equal(derived.value,description);assert.equal(derived.sourceText,undefined);
  assert.equal(r.decision.criteria.find(d=>d.criterion.id==="gardens").status,"verified");
  assert.equal(r.decision.criteria.find(d=>d.criterion.id==="front").status,"unknown");
  assert.equal(r.decision.criteria.find(d=>d.criterion.id==="proximity").status,"unknown");
  assert.match(r.decision.criteria.find(d=>d.criterion.id==="gardens").explanation,/Listing reports/);
  const debug=await call("get_home_input_debug",{sessionId:s.workspace.sessionId,expectedRevision:2});
  assert.equal(debug.structuredContent.archive.length,2);
  assert.equal(debug.structuredContent.archive[0].arguments.listings[0].facts[2].value,description);
 }finally{await client.close();await server.close();}
});

test("explicit sale badge refines Active and attributed remarks supply missing room counts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"badge-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const facts=[{label:"Status",value:"Active"},{label:"Listing badge",value:"For sale"},
   {label:"Listing remarks",value:"A three-story home offering 3 bedrooms, 3.5 bathrooms, and a deck."}];
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,
   criteria:[criteria[0],{...criteria[0],id:"baths",field:"bathrooms",target:"3 bathrooms",userText:"3 bathrooms"}],
   transactionIntent:"buy",reviewedAt:time,listings:[{...listing,facts}]}});
  assert.ok(!r.isError,JSON.stringify(r.content).slice(0,400));
  assert.equal(r.structuredContent.decisionView.counts.recommended,1);
  const claims=fs=>normalizeLightweightBatch({listings:[{...listing,facts:fs}]}).properties[0].dossier.claims;
  assert.equal(claims(facts).find(c=>c.key==="listingBathrooms").value,3.5);
  for(const remark of [{...facts[2],qualifier:"historical"},{...facts[2],value:"Duplex "+facts[2].value}]){
   assert.equal(claims([remark]).length,1);
  }
  assert.equal(claims([facts[2],{label:"Beds",value:2}]).filter(c=>c.key==="listingBedrooms").length,1);
 }finally{await client.close();await server.close();}
});

test("room totals survive later layout details and unrelated landscaping potential",async()=>{
 const remarks="Offering 2,971 square feet of living space, this 3 bedroom, 3 bathroom residence features a flexible layout. A downstairs bedroom and full bathroom plus a loft that could be an additional bedroom. Yard with potential for landscaping.";
 const records=value=>({...listing,facts:[{label:"Status",value:"Active"},{label:"Listing remarks",value}]});
 const rooms=value=>normalizeLightweightBatch({listings:[records(value)]}).properties[0].dossier.claims.filter(c=>c.category==="physical").map(c=>c.value);
 for(const value of [remarks,"This 3-bed, 3-bath house has a patio.","Home with 3 beds and 3 baths.","Home features 3 BR / 3 BA."])assert.deepEqual(rooms(value),[3,3]);
 for(const value of [remarks+" Also includes an ADU.",remarks+" Actual total: 2 bedrooms.","Proposed home with 3 beds and 3 baths.","Previously marketed with 3 beds and 3 baths."])assert.deepEqual(rooms(value),[]);
 const server=createHomeLensServer(),client=new Client({name:"remarks-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const r=await client.callTool({name:"submit_discovered_homes",arguments:{chatgptResponse:unavailableDebug,
   criteria:[criteria[0],{...criteria[0],id:"baths",field:"bathrooms",target:"3 bathrooms",userText:"3 bathrooms"}],
   transactionIntent:"buy",reviewedAt:time,listings:[records(remarks)]}});
  assert.ok(!r.isError);
  assert.deepEqual(r.structuredContent.propertyResults[0].decision.criteria.map(c=>c.status),["verified","verified"]);
  assert.equal(r.structuredContent.decisionView.counts.recommended,0);
 }finally{await client.close();await server.close();}
});

test("widget preparation asks the host once for unresolved room totals only",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"room-review",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content).slice(0,400));return r.structuredContent};
  const facts=[{label:"Beds",value:3},{label:"Listing status",value:"For sale"},{label:"Listing remarks",value:"The home has three bedrooms and three bathrooms."}];
  const args={presentation:"widget-preparation",chatgptResponse:unavailableDebug,criteria:[criteria[0],{...criteria[0],id:"baths",field:"bathrooms",target:"3 bathrooms",userText:"3 bathrooms"}],transactionIntent:"buy",reviewedAt:time};
  const start=await call("submit_discovered_homes",{...args,listings:[{...listing,facts}]});
  const task=start.roomReview[0];
  assert.deepEqual(task.fields,["bathrooms"]);
  const next=await call("refine_home_workspace",{presentation:"widget-preparation",sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[{type:"attach-property-research",propertyId:task.propertyId,source:task.source,facts:[{label:"Bathrooms",value:3,sourceText:"three bathrooms"}]}]});
  assert.equal(next.roomReview,undefined);
  assert.equal(next.recommended,1);
  const clear=await call("submit_discovered_homes",{...args,listings:[{...listing,facts:[...facts,{label:"Baths",value:3}]}]});
  assert.equal(clear.roomReview,undefined);
 }finally{await client.close();await server.close();}
});

test("HL-055 preserves current price and explicit transaction across provider labels",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"market-review",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content).slice(0,400));return r.structuredContent};
  const base=[{label:"Status",value:"Active"},{label:"Price",value:1167000,units:"USD"},{label:"Beds",value:3},{label:"Baths",value:3.5}];
  const submit=(facts)=>call("submit_discovered_homes",{presentation:"widget-preparation",chatgptResponse:unavailableDebug,
    criteria:[criteria[0],{...criteria[0],id:"baths",field:"bathrooms",target:"3 bathrooms",userText:"3 bathrooms"},
    {id:"price",field:"askingPrice",comparison:"at-most",threshold:1250000,userText:"Under $1.25M",target:"$1.25M",importance:"must"}],
    transactionIntent:"buy",reviewedAt:time,listings:[{...listing,facts:[...base,...facts]}]});
  for(const label of ["Listing type","Transaction","Availability status","Listing badge"]){
   const s=await submit([{label,value:"For sale"}]);assert.equal(s.recommended,1,label);assert.equal(s.marketReview,undefined);
  }
  for(const facts of [[],[{label:"Listing type",value:"For rent"}],[{label:"Listing type",value:"For sale",qualifier:"historical"}],[{label:"Listing badge",value:"For sale",listingEventId:"old"}]]){
   assert.equal((await submit(facts)).recommended,0);
  }
  const wording="For sale. Offered at $1,167,000.";
  const s=await submit([{label:"Listing remarks",value:wording}]);
  const task=s.marketReview[0];assert.deepEqual(task.fields,["Listing status","Asking price"]);
  const updated=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,presentation:"widget-preparation",operations:[{type:"attach-property-research",propertyId:task.propertyId,source:task.source,facts:[{label:"Listing status",value:"For sale",sourceText:wording},{label:"Asking price",value:1167000,units:"USD",sourceText:wording}]}]});
  assert.equal(updated.recommended,1);assert.equal(updated.marketReview,undefined);
 }finally{await client.close();await server.close();}
});
