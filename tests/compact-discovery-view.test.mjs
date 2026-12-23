import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {submitDiscoveredHomes,getHomeWorkspace,refineHomeWorkspace} from "../packages/application/src/home-workspace.ts";
import {buildCompactDiscoveryView} from "../packages/application/src/compact-discovery-view.ts";
const fixture=JSON.parse(readFileSync(new URL("./fixtures/map-search.json",import.meta.url),"utf8"));

test("compact presentation uses complete canonical ordering, not independent recommendations",()=>{
  const input=structuredClone(fixture);
  input.skipSchoolResearch=true;
  input.criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3 bedrooms",target:"3 bedrooms"},
    {id:"baths",field:"bathrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3 bathrooms",target:"3 bathrooms"},
    {id:"garden",field:"qualitative",comparison:"requires-verification",importance:"prefer",userText:"Rear garden",target:"Rear garden"}];
  const entries=[["For sale",3,3],["For sale",3,null],["For sale",3,2.5],["Pending",3,3],["Sold",3,3]];
  input.listings=entries.map(([status,beds,baths],i)=>{
    const p=structuredClone(fixture.listings[0]);
    p.source.recordId="compact-"+i;p.source.url="https://example.org/compact/"+i;p.address=(200+i)+" Synthetic Fixture Rd";
    p.facts=[{label:"Beds",value:beds},{label:"Status",value:status},{label:"Asking price",value:1000000},...(baths===null?[]:[{label:"Baths",value:baths}])];
    delete p.coordinates;delete p.photo;
    if(i===0){p.coordinates={latitude:37.5,longitude:-122.1};p.photo={url:"https://example.org/synthetic.jpg",sourceUrl:p.source.url,attribution:"Synthetic test only",displayAuthorized:true};}
    return p;
  });
  const result=submitDiscoveredHomes(input).structuredContent;
  const s=getHomeWorkspace({sessionId:result.workspace.sessionId}).structuredContent;
  const compact=buildCompactDiscoveryView(s);
  const cards=compact.sections.flatMap(section=>section.cards);
  assert.deepEqual(compact.sections.map(section=>[section.id,section.cards.map(c=>c.id)]),s.decisionView.browse.map(section=>[section.id,section.ids]));
  assert.equal(cards.length,5);
  assert.deepEqual(cards.map(c=>c.number),[1,2,3,4,5]);
  assert.ok(cards.every(c=>c.map?.pinLabel===String(c.number)));
  assert.equal(compact.recommended,s.decisionView.groups.recommended.length);
  assert.ok(compact.sections.find(s=>s.id==="pending"));
  assert.ok(compact.sections.find(s=>s.id==="sold"));
  assert.ok(compact.sections.find(s=>s.id==="closer-look"));
  assert.ok(compact.sections.find(s=>s.id==="alternatives"));
  const first=cards.find(c=>c.address.startsWith("200 "));
  assert.equal(first.photo.url,"https://example.org/synthetic.jpg");
  assert.equal(first.map.latitude,37.5);
  assert.deepEqual(first.criteria.supported,["3 bedrooms","3 bathrooms"]);
  assert.deepEqual(first.criteria.unconfirmed,["Rear garden (preferred)"]);
  assert.ok(cards.filter(c=>c.id!==first.id).every(c=>c.photo===undefined));
  const mismatch=cards.find(c=>c.address.startsWith("202 "));
  assert.deepEqual(mismatch.criteria.notMet,["3 bathrooms"]);
  assert.equal(mismatch.numericTradeoffs[0].amount,.5);
  assert.equal(cards.find(c=>c.address.startsWith("204 ")).price,"—");
  assert.ok(compact.prompts.some(p=>p.kind==="verify"));
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,s.workspace.revision);
});

test("purchase view hides rental records but preserves them for explicit conversational rental refinement",()=>{
  const input=structuredClone(fixture);
  input.skipSchoolResearch=true;
  input.criteria=input.criteria.slice(0,1);
  input.listings=input.listings.slice(0,2);
  const rental=input.listings[1];
  rental.facts=[{label:"Beds",value:3},{label:"Listing status",value:"For rent"},{label:"Monthly rent",value:3500,units:"USD"}];
  const result=submitDiscoveredHomes(input).structuredContent;
  const s=getHomeWorkspace({sessionId:result.workspace.sessionId}).structuredContent;
  assert.equal(s.properties.length,2);
  const buy=buildCompactDiscoveryView(s);
  assert.equal(buy.savedPropertyCount,2);
  assert.equal(buy.propertyCount,1);
  assert.ok(buy.sections.flatMap(x=>x.cards).every(c=>c.address!==rental.address));
  const refined=refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"set-transaction",transactionIntent:"rent"}]}).structuredContent;
  const rent=buildCompactDiscoveryView(refined);
  assert.equal(rent.transaction,"rent");
  assert.equal(rent.propertyCount,1);
  assert.equal(rent.sections.flatMap(x=>x.cards)[0].address,rental.address);
  assert.equal(refined.properties.length,2);
});
