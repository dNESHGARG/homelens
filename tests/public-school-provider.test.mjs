import test from "node:test";
import assert from "node:assert/strict";
import {createPublicSchoolProvider} from "../packages/providers/src/public-schools.ts";
import {createSchoolEnrichment} from "../apps/mcp-server/src/school-enrichment.ts";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
const time="2026-12-21T00:00:00Z";
const source={publisher:"fixture",recordId:"fixture",url:"https://example.org",observedAt:time};
const task={propertyId:"test",address:"100 Fixture Rd, Concord, CA",streetAddress:"100 Fixture Rd",city:"Concord",state:"CA",levels:["elementary"],propertyRecordIds:[]};
const census={result:{addressMatches:[{matchedAddress:"100 FIXTURE ROAD, CONCORD, CA, 94520",addressComponents:{city:"CONCORD",state:"CA"},coordinates:{x:-122,y:37}}]}};
const feature=(id,y=37.01,lo="KG",hi="05",status="1")=>({attributes:{NCESSCH:id,SCH_NAME:"Fixture "+id,LSTREET1:"School Street",LCITY:"Concord",LSTATE:"CA",LZIP:"94520",GSLO:lo,GSHI:hi,STATUS:status},geometry:{x:-122,y}});
const json=value=>new Response(JSON.stringify(value));
test("Census and NCES lookups validate address and grade, deduplicate, reject distant and inactive schools; no invented rating",async()=>{
 const calls=[];const provider=createPublicSchoolProvider(async url=>{calls.push(new URL(url));return json(calls.length===1?census:{features:[feature("near"),feature("near"),feature("far",38),feature("high",37.01,"09","12"),feature("closed",37.01,"KG","05","2")]});},()=>time);
 const r=await provider(task);assert.equal(r.outcome,"found");assert.equal(r.schools.length,1);assert.equal(r.schools[0].rating,null);assert.equal(r.schools[0].source.recordId,"near");assert.equal(r.schools[0].distance.propertyPoint.kind,"address-geocoded");
 assert.equal(calls[1].searchParams.get("distance"),"4828.032");assert.match(r.note,/academic ratings unavailable/);
});
test("address failure, conflicting geometry, and provider error are explicit; exact saved coordinates skip Census",async()=>{
 let count=0;const provider=createPublicSchoolProvider(async url=>{count++;return json(url.includes("census")?{result:{addressMatches:[]}}:{features:[feature("near")]});},()=>time);
 assert.equal((await provider(task)).outcome,"distance-unavailable");assert.equal(count,1);
 assert.equal((await provider({...task,coordinateConflict:true})).outcome,"distance-unavailable");assert.equal(count,1);
 const result=await provider({...task,propertyPoint:{kind:"saved-listing",source,latitude:37,longitude:-122}});assert.equal(count,2);assert.equal(result.outcome,"found");
 const error=await createPublicSchoolProvider(async()=>new Response("unavailable",{status:503}),()=>time)(task);assert.equal(error.outcome,"source-inaccessible");
});
const must={id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"};
const schools={id:"school",field:"qualitative",comparison:"requires-verification",userText:"good elementary schools",target:"good elementary schools",importance:"prefer"};
const listing=(i,rating)=>({address:(100+i)+" Fixture Rd",city:"Concord",state:"CA",source:{...source,recordId:"listing-"+i,url:source.url+"/"+i},facts:[{label:"Status",value:"For sale"},{label:"Beds",value:3},{label:"Asking price",value:1000000},...(rating?[{label:"Assigned elementary school",value:"Fixture Elementary"},{label:"School rating",value:rating}]:[])]});
test("real MCP execution automatically enriches once then expands explicitly; reads, export, criteria-only edit and skip flag do not call provider",async()=>{
 const calls=[];const service=createSchoolEnrichment(async t=>{calls.push(t);return {propertyId:t.propertyId,outcome:"source-inaccessible",schools:[],checkedAt:time,note:"Synthetic provider failure"};},50,()=>time);
 const server=createHomeLensServer(service),client=new Client({name:"school-test",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r;};
 try{
  const tools=await client.listTools();
  const annotations=name=>tools.tools.find(t=>t.name===name).annotations;
  for(const name of ["get_home_workspace","get_home_comparison"])assert.deepEqual([annotations(name).readOnlyHint,annotations(name).destructiveHint,annotations(name).openWorldHint],[true,false,false]);
  for(const name of ["submit_discovered_homes","check_nearby_schools"])assert.deepEqual([annotations(name).readOnlyHint,annotations(name).destructiveHint,annotations(name).openWorldHint],[false,false,true]);
  const input={criteria:[must,schools],listings:[({...listing(0),facts:[...listing(0).facts,{label:"Nearby school",value:"Fixture Elementary School 9/10 Grades: K-5 Distance: 0.6 mi"},{label:"Nearby school",value:"Fixture Middle School 9/10 Grades: 6-8 Distance: 1 mi"},{label:"Nearby school",value:"Fixture High School 9/10 Grades: 9-12 Distance: 2 mi"}]}),listing(1,"3/10"),...Array.from({length:6},(_,i)=>listing(i+2))],reviewedAt:time};
  const first=await call("submit_discovered_homes",input),s=first.structuredContent;
  assert.equal(s.workspace.revision,2);assert.equal(calls.length,4);assert.equal(s.schoolResearch.entries.length,4);assert.ok(s.schoolResearch.entries.every(e=>e.origin==="server"));assert.ok(calls.some(t=>t.address.includes("101 Fixture")));assert.ok(!calls.some(t=>t.address.includes("100 Fixture")));assert.doesNotMatch(first.content[0].text,/NEARBY SCHOOL LOOKUP/);
  const id={sessionId:s.workspace.sessionId,expectedRevision:2};await call("get_home_workspace",{sessionId:id.sessionId});const report=await call("get_home_comparison",id);assert.match(report.structuredContent.markdown,/Server lookup/);assert.equal(calls.length,4);
  const debug=await call("get_home_input_debug",id);assert.deepEqual(debug.structuredContent.archive[0].arguments,input);assert.equal(debug.structuredContent.archive.length,1);
  const refined=await call("refine_home_workspace",{...id,operations:[{type:"set-importance",criterionId:"school",importance:"must"}]});assert.equal(calls.length,4);
  const expanded=await call("check_nearby_schools",{...id,expectedRevision:refined.structuredContent.workspace.revision});assert.equal(calls.length,7);assert.deepEqual(expanded.structuredContent.properties,s.properties);
  const skipped=await call("submit_discovered_homes",{...input,skipSchoolResearch:true});assert.equal(skipped.structuredContent.workspace.revision,1);assert.equal(calls.length,7);
  await call("submit_discovered_homes",{...input,criteria:[must]});assert.equal(calls.length,7);
  const fast=await call("submit_discovered_homes",{...input,discoveryMode:"default",presentation:"compact"});assert.equal(fast.structuredContent.workspace.revision,1);assert.equal(calls.length,7);
 }finally{await client.close();await server.close();}
});
import {parseCaliforniaMetric,joinCaliforniaAcademics} from "../packages/providers/src/california-school-academics.ts";
test("California academic data joins only exact unambiguous school IDs and all-student school-level measurements; ranks both subjects without converting to a 10-point score",async()=>{
 const header="cds\trtype\tstudentgroup\tcurrstatus\tindicator\treportingyear";
 const one="01100170112607",two="01100170123968",three="01100170123456";
 const file=(subject,rows)=>[header,...rows.map(([id,type,group,dfp])=>[id,type,group,dfp,subject,"2026"].join("\t"))].join("\n");
 const ela=parseCaliforniaMetric(file("ELA",[[one,"S","AA","-5"],[two,"S","AA","32"],[three,"S","AA","9"],[one,"S","EL","99"],[one,"D","AA","99"]]),"ELA");
 const math=parseCaliforniaMetric(file("MATH",[[one,"S","AA","8"],[two,"S","AA","18"],[three,"S","AA",""]]),"Math");
 const ids=["060161410947","060169112844","060169112845"];
 const compiled=joinCaliforniaAcademics(ids.map((FedID,i)=>({FedID,CDSCode:[one,two,three][i]})),ela,math,time);
 const provider=createPublicSchoolProvider(async()=>json({features:[feature(ids[0],37.001),feature(ids[1],37.02),feature(ids[2],37.003)]}),()=>time,compiled);
 const results=await provider({...task,propertyPoint:{kind:"saved-listing",source,latitude:37,longitude:-122}});
 assert.equal(results.schools[0].source.recordId,ids[1]);assert.equal(results.schools[0].rating,null);
 assert.deepEqual(results.schools[0].academicPerformance.map(m=>m.pointsFromProficiency),[32,18]);
 assert.equal(results.schools[2].academicPerformance.length,1);
});

test("general nearby lookup omits explicitly named home-study and special-purpose programs",async()=>{
 const named=(id,name)=>{const f=feature(id);f.attributes.SCH_NAME=name;return f;};
 const provider=createPublicSchoolProvider(async()=>json({features:[named("home","Fixture Independent Home Study"),named("court","Fixture Juvenile Court School"),named("special","Fixture Special Education"),named("ordinary","Fixture Elementary")]}),()=>time);
 const r=await provider({...task,propertyPoint:{kind:"saved-listing",source,latitude:37,longitude:-122}});
 assert.equal(r.outcome,"found");assert.deepEqual(r.schools.map(s=>s.name),["Fixture Elementary"]);
});

test("school lookup is opt-in without a school criterion; targeted lookup checks exact saved ID outside first batch and reuses outcome",async()=>{
 const calls=[];
 const service=createSchoolEnrichment(async t=>{calls.push(t);return {propertyId:t.propertyId,outcome:"not-found",schools:[],checkedAt:time};},50,()=>time);
 const server=createHomeLensServer(service),client=new Client({name:"school-on-demand",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
 try{
  const input={criteria:[must],listings:Array.from({length:8},(_,i)=>listing(i,i===7?"9/10":undefined)),reviewedAt:time};
  const s=await call("submit_discovered_homes",input);
  assert.equal(s.workspace.revision,1);assert.equal(calls.length,0);assert.equal(s.schoolResearch.automatic.length,0);
  assert.equal(s.schoolResearch.onDemand.length,8);
  const target=s.schoolResearch.onDemand.at(-1);
  const args={sessionId:s.workspace.sessionId,expectedRevision:1,propertyId:target.propertyId,presentation:"widget"};
  const updated=await call("check_nearby_schools",args);
  assert.equal(calls.length,1);assert.equal(calls[0].propertyId,target.propertyId);
  assert.equal(updated.workspace.revision,2);assert.equal(updated.schoolResearch.entries[0].propertyId,target.propertyId);
  assert.ok(!updated.schoolResearch.onDemand.some(t=>t.propertyId===target.propertyId));
  const repeated=await call("check_nearby_schools",{...args,expectedRevision:2});
  assert.equal(repeated.workspace.revision,2);assert.equal(calls.length,1);
  const next=await call("check_nearby_schools",{sessionId:args.sessionId,expectedRevision:2,presentation:"widget"});
  assert.equal(calls.length,6);assert.equal(next.schoolResearch.entries.length,6);assert.equal(next.schoolResearch.onDemand.length,2);
  assert.deepEqual(next.criteria,s.criteria);
 }finally{await client.close();await server.close();}
});

test("ZIP-only comma suffix does not drop city or state in exact Census query",async()=>{
 const calls=[];const provider=createPublicSchoolProvider(async url=>{calls.push(new URL(url));return json(calls.length===1?census:{features:[feature("near")]});},()=>time);
 const r=await provider({...task,streetAddress:"100 Fixture Rd, 94520",address:"100 Fixture Rd, 94520, Concord, CA"});
 assert.equal(calls[0].searchParams.get("address"),"100 Fixture Rd, Concord, CA 94520");
 assert.equal(r.outcome,"found");
 assert.equal((await createPublicSchoolProvider(async()=>json(census),()=>time)({...task,streetAddress:"100 Fixture Rd, 99999"})).outcome,"distance-unavailable");
});
test("individual school research includes alternatives and sold homes without broadening automatic/bulk work; one explicit retry",async()=>{
 const calls=[];
 const service=createSchoolEnrichment(async t=>{calls.push(t);return {propertyId:t.propertyId,outcome:"distance-unavailable",schools:[],checkedAt:time};},50,()=>time);
 const server=createHomeLensServer(service),client=new Client({name:"school-explicit-card",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
 try{
  const alternative=listing(1);alternative.facts.find(f=>f.label==="Beds").value=2;
  const historical=listing(2);historical.facts.find(f=>f.label==="Status").value="Sold";
  const initial=await call("submit_discovered_homes",{criteria:[must],listings:[listing(0),alternative,historical],reviewedAt:time});
  assert.equal(calls.length,0);
  assert.equal(initial.schoolResearch.onDemand.length,1);
  assert.equal(initial.schoolResearch.individual.length,3);
  const target=initial.schoolResearch.individual.find(t=>t.address.startsWith("101 "));
  const args={sessionId:initial.workspace.sessionId,propertyId:target.propertyId,presentation:"widget"};
  const failed=await call("check_nearby_schools",{...args,expectedRevision:1});
  assert.equal(calls.length,1);
  assert.deepEqual(failed.schoolResearch.individual.find(t=>t.propertyId===target.propertyId).retryLevels,["elementary","middle","high"]);
  assert.equal(failed.schoolResearch.onDemand.length,1);
  const retried=await call("check_nearby_schools",{...args,expectedRevision:2});
  assert.equal(calls.length,2);assert.equal(retried.schoolResearch.entries.length,2);
  assert.ok(!retried.schoolResearch.individual.some(t=>t.propertyId===target.propertyId));
  const unchanged=await call("check_nearby_schools",{...args,expectedRevision:3});
  assert.equal(calls.length,2);assert.equal(unchanged.workspace.revision,3);
  assert.deepEqual(unchanged.properties,initial.properties);
  assert.deepEqual(unchanged.criteria,initial.criteria);
 }finally{await client.close();await server.close();}
});
