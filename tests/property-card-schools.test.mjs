import test from "node:test";
import assert from "node:assert/strict";
import { replayCapture } from "../scripts/offline-capture.mjs";
import { propertySchools,renderPropertySchools } from "../clients/chatgpt/property-schools.ts";

test("property school cards use canonical IDs, keep low assigned and high nearby ratings separate, preserve failures",async()=>{
  const capture=await replayCapture("tests/fixtures/nearby-school-search.json",{includeWidget:true,schoolResults:"tests/fixtures/nearby-school-results.json"});
  const plan=capture.s.schoolResearch;
  const row=plan.listingSchools.find(r=>r.address.startsWith("101 "));
  const data=propertySchools(plan,row.propertyId);
  assert.equal(data.highlights.find(h=>h.kind==="listing").rating,6);
  assert.equal(data.highlights.find(h=>h.kind==="nearby").rating,9);
  assert.equal(data.highlights.find(h=>h.kind==="nearby").qualification.startsWith("Nearby"),true);
  const sameAddressDifferentId={...plan,listingSchools:plan.listingSchools.map(r=>({...r,address:row.address}))};
  assert.equal(propertySchools(sameAddressDifferentId,"unknown"),null);
  const reversed={...plan,listingSchools:[...plan.listingSchools].reverse(),entries:[...plan.entries].reverse()};
  assert.deepEqual(propertySchools(reversed,row.propertyId),data);
  const failed=plan.entries.find(e=>e.outcome==="distance-unavailable");
  assert.equal(propertySchools(plan,failed.propertyId).highlights.length,0);
  assert.match(propertySchools(plan,failed.propertyId).comparison.groups[0].lines[1].text,/distance unavailable/);
  const skip=plan.listingSchools.find(r=>r.address.startsWith("100 "));
  assert.equal(propertySchools(plan,skip.propertyId).highlights.length,3);
  assert.equal(propertySchools(plan,skip.propertyId).highlights.every(h=>h.kind==="listing"),true);
  // Same fixture and canonical projection survive rendering: no mutation,
  // no network call and no school evidence on a different property.
  class Node{
    children=[];textContent="";className="";
    append(...items){this.children.push(...items);}
  }
  const original=globalThis.document;
  try{
    globalThis.document={createElement:()=>new Node()};
    const before=JSON.stringify(plan);
    const rendered=renderPropertySchools(plan,row.propertyId);
    const serialize=n=>typeof n==="string"?n:n.textContent+" "+n.children.map(serialize).join(" ");
    const content=serialize(rendered);
    assert.match(content,/Synthetic Nearby Elementary/);
    assert.match(content,/6\/10/);
    assert.match(content,/9\/10/);
    assert.match(content,/Nearby does not establish enrollment/);
    assert.doesNotMatch(serialize(renderPropertySchools(plan,skip.propertyId)),/Synthetic Nearby Elementary/);
    assert.equal(JSON.stringify(plan),before);
  }finally{globalThis.document=original;}
});
test("ambiguous or incompatible ratings are never promoted to school highlights",async()=>{
  const capture=await replayCapture("tests/fixtures/nearby-school-search.json",{schoolResults:"tests/fixtures/nearby-school-results.json"});
  const plan=structuredClone(capture.s.schoolResearch);
  const e=plan.entries.find(e=>e.outcome==="found");
  const school=e.schools[0];
  school.ratingObservations=[{...school.rating,value:9},{...school.rating,value:4}];
  assert.equal(propertySchools(plan,e.propertyId).highlights.some(h=>h.kind==="nearby"),false);
  school.ratingObservations=[{...school.rating,value:90,scale:100}];
  assert.equal(propertySchools(plan,e.propertyId).highlights.some(h=>h.kind==="nearby"),false);
});
