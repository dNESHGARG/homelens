import test from "node:test";
import assert from "node:assert/strict";
import {createSchoolLookup} from "../packages/providers/src/school-lookup.ts";
import {schoolResearchOperation,schoolResearchSummary} from "../packages/application/src/nearby-schools.ts";
import {locationLookupUrl} from "../clients/chatgpt/property-location.ts";
const time="2026-12-21T00:00:00Z";
const source=(id)=>({publisher:id,recordId:id,url:"https://example.org/"+id,observedAt:time});
const task={propertyId:"test",address:"100 Fixture Rd, Concord, CA",streetAddress:"100 Fixture Rd",city:"Concord",state:"CA",levels:["elementary"],propertyRecordIds:[]};
const point={latitude:37,longitude:-122};
const record=(id,overrides={})=>({name:"Fixture Elementary",address:"1 School Rd, Concord, CA",gradeLevels:["elementary"],source:source(id),point:{latitude:37.01,longitude:-122},...overrides});
const geocoder={id:"good",async geocode(){return {...point,match:"exact",source:source("geocoder")}}};
const directory=(id,records)=>({id,async find(){return {records,limited:false}}});
const rating=(provider,value,scale)=>({provider,value,scale,source:source(provider)});
const academic=(id,ratings)=>({id,async lookup(schools){return [...new Set(schools.map(s=>s.key))].map(key=>({key,ratings}))}});
const lookup=(opts)=>createSchoolLookup({geocoders:[geocoder],directories:[],clock:()=>time,...opts});
test("ordered geocoder fallback, parallel directory union, exact duplicate provenance and independent ratings",async()=>{
 const calls=[];
 const first={id:"first",async geocode(){calls.push("first");throw Error("fixture")}};
 const second={...geocoder,async geocode(...args){calls.push("second");return geocoder.geocode(...args)}};
 const unused={id:"unused",async geocode(){assert.fail("not called")}};
 const a=record("a",{identity:{namespace:"nces",id:"1"}});
 const b=record("b",{identity:{namespace:"vendor",id:"2"}});
 const c=record("c",{name:"Other Elementary"});
 const result=await lookup({geocoders:[first,second,unused],directories:[directory("a",[a]),directory("b",[b,c])],
   academicProviders:[academic("ratingA",[rating("A",8,10)]),academic("ratingB",[rating("B",92,100)])]})(task);
 assert.deepEqual(calls,["first","second"]);
 assert.equal(result.outcome,"found");assert.equal(result.schools.length,2);
 const school=result.schools.find(s=>s.name===a.name);
 assert.equal(school.directoryObservations.length,2);assert.equal(school.rating,null);
 assert.deepEqual(school.ratingObservations.map(r=>[r.provider,r.value,r.scale]),[["A",8,10],["B",92,100]]);
 assert.equal(school.distance.propertyPoint.source.publisher,"geocoder");
 assert.match(result.note,/incomplete/);
 assert.ok(schoolResearchOperation.safeParse({type:"record-nearby-school-research",mode:"automatic",retentionAuthorized:true,results:[result]}).success);
 const report=schoolResearchSummary({radiusMiles:3,entries:[{...result,address:task.address,levels:task.levels}],remaining:0,skipped:[]});
 assert.match(report,/8\/10/);assert.match(report,/92\/100/);assert.match(report,/example.org\/b/);
});
test("provider failure is isolated, no result from incomplete coverage is not a definitive absence",async()=>{
 const failure={id:"failure",async find(){throw Error("fixture")}};
 const badAcademic={id:"failure",async lookup(){throw Error("fixture")}};
 const populated=await lookup({directories:[failure,directory("good",[record("a")])],academicProviders:[badAcademic]})(task);
 assert.equal(populated.outcome,"found");assert.match(populated.note,/incomplete/);
 const empty=await lookup({directories:[failure,directory("empty",[])]})(task);
 assert.equal(empty.outcome,"source-inaccessible");
});
test("conflicting radius evidence is not promoted; incompatible directory IDs block academic joins",async()=>{
 const a=record("a",{identity:{namespace:"nces",id:"1"}});
 const far=record("far",{point:{latitude:38,longitude:-122}});
 const empty=await lookup({directories:[directory("a",[a]),directory("far",[far])]})(task);
 assert.equal(empty.outcome,"source-inaccessible");assert.match(empty.note,/Conflicting/);
 const b=record("b",{identity:{namespace:"nces",id:"2"}});
 const result=await lookup({directories:[directory("a",[a]),directory("b",[b])],academicProviders:[{id:"rating",async lookup(records){assert.equal(records.length,0);return []}}]})(task);
 assert.equal(result.schools[0].rating,null);assert.equal(result.schools[0].directoryObservations.length,2);
 assert.match(result.note,/Conflicting/);
});
test("map links can be supplied independently of school and geocoder APIs",()=>{
 assert.equal(locationLookupUrl("1 Main St","Concord","CA",{locationUrl:q=>"custom:"+q}),"custom:1 Main St, Concord, CA, USA");
 assert.match(locationLookupUrl("1 Main St","Concord","CA"),/^https:\/\/www.google.com\/maps/);
});

test("bounded school selection includes each requested grade even when one grade dominates",async()=>{
 const many=Array.from({length:12},(_,i)=>record("elem-"+i,{name:"Elementary "+i,point:{latitude:37.001+i*0.0001,longitude:-122}}));
 const middle=record("middle",{name:"Middle School",gradeLevels:["middle"],point:{latitude:37.025,longitude:-122}});
 const high=record("high",{name:"High School",gradeLevels:["high"],point:{latitude:37.03,longitude:-122}});
 const result=await lookup({directories:[directory("fixture",[...many,middle,high])]} )({...task,levels:["elementary","middle","high"]});
 assert.equal(result.schools.length,10);assert.ok(result.schools.some(s=>s.gradeLevels.includes("middle")));assert.ok(result.schools.some(s=>s.gradeLevels.includes("high")));
});
