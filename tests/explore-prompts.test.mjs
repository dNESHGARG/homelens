import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {explorePrompts,propertyCardTone} from "../clients/chatgpt/explore-prompts.ts";
const c=(id,userText,importance="prefer",field="qualitative")=>({id,userText,importance,field});
const row=(status,checks,eligibility="eligible")=>({eligibility,opportunity:{status},decision:{criteria:Object.entries(checks).map(([id,status])=>({criterion:{id},status}))}});
test("helper prompts use canonical unconfirmed criteria with must-haves first and a bounded explicit expansion",()=>{
  const criteria=[c("front","Front garden"),c("rear","Rear garden"),c("bed","At least 3 bedrooms","must","bedrooms"),c("open","Patio","open")];
  const rows=[row("sale-reported",{front:"unknown",rear:"verified",bed:"conflicting",open:"unknown"}),row("sale-reported",{front:"unknown",rear:"verified",bed:"verified"}),row("sold",{rear:"unknown"})];
  const prompts=explorePrompts(criteria,rows,{anchor:"San Francisco",region:"Northern California"});
  assert.deepEqual(prompts.map(p=>p.label),["Compare saved homes","Check: At least 3 bedrooms","Check: Front garden","Explore nearby schools","Explore more of my search area"]);
  for(const p of prompts.slice(0,-1))assert.match(p.request,/Do not perform another property search/);
  assert.match(prompts.at(-1).request,/one bounded discovery batch/);
  assert.match(prompts.at(-1).request,/do not widen any hard boundary/);
  assert.match(prompts.at(-1).request,/Northern California/);
});
test("school prompts stay specific and historical homes do not create unresolved checks",()=>{
  const criteria=[c("school","Good elementary schools","must"),c("rear","Rear garden")];
  const prompts=explorePrompts(criteria,[row("sale-reported",{school:"unknown",rear:"verified"}),row("sold",{rear:"unknown"})],{region:"East Bay",areas:["East Bay"]});
  assert.equal(prompts.filter(p=>/school/i.test(p.label)).length,1);
  assert.ok(!prompts.some(p=>p.label.includes("Rear garden")));
  assert.match(prompts.find(p=>/school/i.test(p.label)).request,/nearby-school research flow/);
  assert.equal(prompts.at(-1).label,"Find more homes in my area");
  assert.match(prompts.at(-1).request,/East Bay/);
});
test("no active homes still offers only a bounded discovery action",()=>{
  const prompts=explorePrompts([c("garden","Garden")],[],undefined);
  assert.equal(prompts.length,1);assert.match(prompts[0].request,/one bounded discovery batch/);
});
test("card tone follows recommendation membership; historical records never receive recommended styling",()=>{
  assert.equal(propertyCardTone("top","sale-reported",true),"recommended");
  assert.equal(propertyCardTone("recommended-details","sale-reported",true),"recommended");
  assert.equal(propertyCardTone("alternatives","sale-reported",false),"alternative");
  assert.equal(propertyCardTone("stretch-budget","sale-reported",false),"stretch");
  assert.equal(propertyCardTone("unknown-status","unknown",false),"uncertain");
  assert.equal(propertyCardTone("top","sold",true),"historical");
  assert.equal(propertyCardTone("other-saved",undefined,false),"neutral");
});
test("default discovery contract distributes existing query slots, respects explicit areas, and keeps the same bounded batch",()=>{
  const contract=readFileSync(new URL("../plugins/homelens/skills/home-search/references/discovery-contract.md",import.meta.url),"utf8");
  assert.match(contract,/soft 30-mile discovery radius/);
  assert.match(contract,/redistribute the existing query slots/);
  assert.match(contract,/without increasing the query count/);
  assert.match(contract,/East Bay-only request must stay in East Bay/);
  assert.match(contract,/Explicit radius, areas, directions and commute limits take precedence/);
  assert.match(contract,/No extra batch/);
});
