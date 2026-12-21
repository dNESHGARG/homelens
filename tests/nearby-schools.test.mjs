import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {schoolDistanceMiles} from "../packages/application/src/school-distance.ts";
const time="2026-12-21T00:00:00Z";
const source={publisher:"Fixture",url:"https://example.org/listing",recordId:"listing",observedAt:time};
const must={id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"};
const schoolCriterion={id:"schools",field:"qualitative",comparison:"requires-verification",userText:"good elementary schools",target:"good elementary schools",importance:"prefer"};
const facts=[{label:"Status",value:"For sale"},{label:"Beds",value:3},{label:"Asking price",value:1000000}];
const facility=(rating,label="School rating",name="Assigned elementary school")=>[{label:name,value:"Fixture School"},{label,value:rating}];
const supplementary=[{label:"Nearby school",value:"Fixture Middle School 9/10 Grades: 6-8 Distance: 1.2 mi"},{label:"Nearby school",value:"Fixture High School 9/10 Grades: 9-12 Distance: 2 mi"}];
const combined=(n,r,g,d)=>({label:"Nearby school",value:n+" "+r+"/10 Grades: "+g+" Distance: "+d+" mi"});
const allGood=[combined("Fixture Elementary School",9,"K-5",0.6),...supplementary];
const make=(i,extra=[],status="For sale",beds=3)=>({address:(100+i)+" Fixture Rd",city:"Concord",state:"CA",source:{...source,url:source.url+"/"+i,recordId:"listing-"+i},facts:[{...facts[0],value:status},{...facts[1],value:beds},facts[2],...extra]});
const nearbySource={...source,recordId:"school",url:"https://example.org/school"};
const nearby={name:"Fixture Elementary",address:"1 Synthetic School Road",gradeLevels:["elementary"],source:nearbySource,rating:{value:9,scale:10,provider:"Fixture ratings",source:nearbySource},distance:{method:"source-reported",miles:1.2,source:nearbySource,description:"Fixture reported distance from the exact home address"}};
const noResult=(t,outcome="not-found")=>({propertyId:t.propertyId,outcome,schools:[],checkedAt:time});
const result=(t,school=nearby)=>({propertyId:t.propertyId,outcome:"found",schools:[school],checkedAt:time});
async function withClient(fn){
 const server=createHomeLensServer(),client=new Client({name:"nearby-school-fixtures",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const raw=(name,arguments_)=>client.callTool({name,arguments:arguments_});
  const call=async(name,args)=>{const r=await raw(name,args);assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  await fn(call,raw);
 }finally{await client.close();await server.close();}
}
test("nearby school planning and saving are bounded, revisioned, evidence-preserving, and grade specific",async()=>withClient(async(call,raw)=>{
 const listings=[make(0,allGood),make(1,[combined("Fixture Elementary School",6,"K-5",0.6),...supplementary]),make(2),make(3,facility("9/10","Rating")),make(4,facility("9/10","School rating","Assigned high school")),make(5),make(6),make(7),make(8,[],"Sold"),make(9,[],"For sale",2)];
 const input={criteria:[must,schoolCriterion],listings,reviewedAt:time};
 const submitted=await raw("submit_discovered_homes",input);assert.ok(!submitted.isError,JSON.stringify(submitted));
 const s=submitted.structuredContent,plan=s.schoolResearch;
 assert.equal(plan.levels[0],"elementary");assert.equal(plan.batchLimit,5);
 assert.ok(plan.automatic.length<=5);assert.ok(plan.automatic.length>0);
 assert.ok(!plan.automatic.some(t=>/100 Fixture|108 Fixture|109 Fixture/.test(t.address)));
 assert.ok(plan.skipped.some(t=>t.address.includes("100 Fixture")));
 assert.ok(plan.requested.every(t=>!/100 Fixture|108 Fixture|109 Fixture/.test(t.address)));
 assert.match(submitted.content[0].text,/NEARBY SCHOOL LOOKUP/);
 assert.deepEqual(plan.automatic.find(t=>t.address.includes("101 Fixture")).levels,["elementary"]);
 assert.deepEqual(plan.levels,["elementary","middle","high"]);
 const read=await raw("get_home_workspace",{sessionId:s.workspace.sessionId});
 assert.doesNotMatch(read.content[0].text,/NEARBY SCHOOL LOOKUP/); // read is never live research
 const args={sessionId:s.workspace.sessionId,expectedRevision:1};
 const save=(mode,results,revision=1)=>({sessionId:args.sessionId,expectedRevision:revision,operations:[{type:"record-nearby-school-research",mode,retentionAuthorized:true,results}]});
 const tasks=plan.automatic;
 const results=tasks.map((t,i)=>t.address.includes("101 Fixture")?result(t):noResult(t,i===1?"source-inaccessible":"not-found"));
 const invalid=results.map(r=>r.outcome==="found"?{...r,schools:[{...nearby,gradeLevels:["high"]}]}:r);
 const denied=await raw("refine_home_workspace",save("automatic",invalid));assert.ok(denied.isError);
 assert.equal(denied.structuredContent.code,"SCHOOL_RESEARCH_SCOPE");
 const outOfScope=await raw("refine_home_workspace",save("automatic",[{...results[0],propertyId:"unplanned"},...results.slice(1)]));
 assert.ok(outOfScope.isError);
 const incomplete=await raw("refine_home_workspace",save("automatic",results.slice(0,-1)));assert.ok(incomplete.isError);
 const latest=await call("get_home_workspace",{sessionId:args.sessionId});assert.equal(latest.workspace.revision,1);
 const next=await call("refine_home_workspace",save("automatic",results));
 assert.equal(next.workspace.revision,2);assert.deepEqual(next.properties,s.properties);assert.deepEqual(next.criteria,s.criteria);
 assert.deepEqual(next.decisionView,s.decisionView);assert.equal(next.schoolResearch.entries.length,results.length);
 assert.equal(next.schoolResearch.automatic.length,0);assert.ok(next.schoolResearch.remaining>0);
 assert.ok(!next.schoolResearch.requested.some(t=>tasks.some(x=>x.propertyId===t.propertyId)));
 const stale=await raw("refine_home_workspace",save("automatic",results));assert.ok(stale.isError);
 const nextTask=next.schoolResearch.requested[0];
 const repeat=await raw("refine_home_workspace",save("requested",[noResult(tasks[0])],2));assert.ok(repeat.isError);
 const far=await raw("refine_home_workspace",save("requested",[result(nextTask,{...nearby,distance:{...nearby.distance,miles:3.1}})],2));assert.ok(far.isError);
 const unsupportedCoordinates=await raw("refine_home_workspace",save("requested",[result(nextTask,{...nearby,distance:{method:"straight-line",propertyPoint:{kind:"saved-listing",latitude:37,longitude:-122,source},schoolPoint:{latitude:37.01,longitude:-122,source:nearbySource}}})],2));assert.ok(unsupportedCoordinates.isError);
 const geocoded={method:"straight-line",propertyPoint:{kind:"address-geocoded",address:nextTask.streetAddress,city:nextTask.city,state:nextTask.state,match:"exact",latitude:37,longitude:-122,source},schoolPoint:{latitude:37.01,longitude:-122,source:nearbySource}};
 const wrongAddress=await raw("refine_home_workspace",save("requested",[result(nextTask,{...nearby,distance:{...geocoded,propertyPoint:{...geocoded.propertyPoint,address:"Incorrect address"}}})],2));assert.ok(wrongAddress.isError);
 const expanded=await call("refine_home_workspace",save("requested",[result(nextTask,{...nearby,distance:geocoded,rating:{...nearby.rating,value:4,scale:5}})],2));
 assert.equal(expanded.schoolResearch.entries.length,results.length+1);assert.deepEqual(expanded.properties,s.properties);
 const report=await call("get_home_comparison",{sessionId:args.sessionId,expectedRevision:3});
 assert.match(report.markdown,/Nearby school research/);assert.match(report.markdown,/Fixture Elementary/);assert.match(report.markdown,/4\/5/);
 assert.match(report.markdown,/1.2 mi/);assert.match(report.markdown,/enrollment not established/);
 const debug=await call("get_home_input_debug",{sessionId:args.sessionId,expectedRevision:3});
 assert.deepEqual(debug.archive[0].arguments,input);assert.equal(debug.lineage.received,debug.lineage.presentationPreserved);
 const changed=await call("refine_home_workspace",{sessionId:args.sessionId,expectedRevision:3,operations:[{type:"set-importance",criterionId:"schools",importance:"open"}]});
 assert.equal(changed.schoolResearch.remaining,0);assert.deepEqual(changed.schoolResearch.entries,expanded.schoolResearch.entries);
}));
test("no school preference means no lookup; explicit rating higher than 8 does not suppress research",async()=>withClient(async(call)=>{
 const listings=[make(0,facility("8/10"))];
 const no=await call("submit_discovered_homes",{criteria:[must],listings,reviewedAt:time});
 assert.equal(no.schoolResearch.automatic.length,0);
 const explicit={...schoolCriterion,userText:"elementary school rated at least 9/10",target:"elementary school rated at least 9/10"};
 const yes=await call("submit_discovered_homes",{criteria:[must,explicit],listings,reviewedAt:time});
 assert.equal(yes.schoolResearch.ratingTrigger,9);assert.equal(yes.schoolResearch.automatic.length,1);
 assert.ok(schoolDistanceMiles({method:"straight-line",propertyPoint:{latitude:37,longitude:-122},schoolPoint:{latitude:37.01,longitude:-122}})<1);
}));

test("replay listing-style compound K–12 rows independently; keep explicit criterion and research only missing grades",async()=>withClient(async(call)=>{
 const listings=[
   make(0,[combined("Chabot Elementary School",9,"K-5",0.6),combined("Creekside Middle School",10,"6-8",2.3),combined("Castro Valley High School",9,"9-12",1.3)]),
   make(1,[combined("Example Elementary School",9,"K-5",0.2),combined("Example Middle School",6,"6-8",1),combined("Example High School",8,"9-12",2)]),
   make(2,[combined("Example K-8 School",9,"K-8",0.3)]),
   make(3,[{label:"Nearby school",value:"Example Elementary School"},{label:"Nearby school",value:"Example Middle School"},{label:"School rating",value:"9/10"}]),
   make(4,[combined("Distant Elementary School",9,"K-5",4),...supplementary])
 ];
 const s=await call("submit_discovered_homes",{criteria:[must,schoolCriterion],listings,reviewedAt:time});
 const plan=s.schoolResearch;
 assert.deepEqual(s.criteria.map(c=>c.id),[must.id,schoolCriterion.id]);
 assert.deepEqual(plan.focusLevels,["elementary"]);
 assert.ok(!plan.requested.some(t=>t.address.includes("100 Fixture")));
 assert.deepEqual(plan.requested.find(t=>t.address.includes("101 Fixture")).levels,["middle"]);
 assert.deepEqual(plan.requested.find(t=>t.address.includes("102 Fixture")).levels,["high"]);
 assert.deepEqual(plan.requested.find(t=>t.address.includes("103 Fixture")).levels,["elementary","middle","high"]);
 assert.deepEqual(plan.requested.find(t=>t.address.includes("104 Fixture")).levels,["elementary"]);
 const reported=plan.listingSchools.find(p=>p.address.includes("100 Fixture")).schools;
 assert.deepEqual(reported.map(s=>[s.name,s.rating,s.distanceMiles]),[["Chabot Elementary School",9,0.6],["Creekside Middle School",10,2.3],["Castro Valley High School",9,1.3]]);
 assert.ok(reported.every(s=>s.source.url.startsWith("https://example.org/")));
 const report=await call("get_home_comparison",{sessionId:s.workspace.sessionId,expectedRevision:1});
 assert.match(report.markdown,/Listing-reported schools/);assert.match(report.markdown,/Creekside Middle School/);
}));
