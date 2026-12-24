import test from "node:test";
import assert from "node:assert/strict";
import { buildRankedSourcedProperties } from "../packages/application/src/sourced-evidence.ts";
import { buildConsumerSections, buildBrowseSections } from "../packages/application/src/decision-view.ts";
import { reviewFixture } from "./fixtures/hl017-case.mjs";

const key=id=>JSON.stringify(["Fixture listings",id]);
const source=(id)=>({publisher:"Fixture listings",recordId:id,url:"https://example.org/fixture/"+id,observedAt:"2026-12-18T18:00:00.000Z"});
const budget={id:"budget",userText:"At most $1.5 million",target:"1500000",field:"askingPrice",comparison:"at-most",threshold:1500000,importance:"must"};
function scenario(){
  const input=reviewFixture();
  input.criteria.push(budget);
  const template=input.properties.find(p=>p.source.recordId==="B");
  const make=(id,{price=1300000,area=2500,market="for sale",patio=true,beds=4,baths=3}={})=>{
    const p=structuredClone(template);
    p.source=source(id);p.address="Synthetic test "+id;p.bedrooms=beds;p.bathrooms=baths;p.squareFeet=area;
    p.dossier.claims=p.dossier.claims.filter(c=>c.key!=="askingPrice" && c.key!=="listingStatus" && (patio || !c.assessment));
    for(const c of p.dossier.claims)c.source=p.source;
    p.dossier.claims.push({key:"askingPrice",label:"Asking price",category:"price",value:price,units:"USD",source:p.source,qualifier:"reported"},
      {key:"listingStatus",label:"Status",category:"market",value:market,source:p.source,qualifier:"reported"});
    return p;
  };
  input.properties=[make("top"),make("unknown",{patio:false}),make("short",{area:1943}),
    make("stretch",{price:1575000}),make("overAndShort",{price:1575000,area:1900}),
    make("sold",{market:"sold",price:1575000}),make("pending",{market:"pending"}),make("weak",{beds:1,baths:1,area:1000,patio:false})];
  return input;
}
test("canonical shopper sections are mutually exclusive, preserve all saved and isolate over-budget exceptions",()=>{
  const s=buildRankedSourcedProperties(scenario()).structuredContent;
  const c=s.decisionView.consumer;
  assert.deepEqual(c.sections.top,[key("top")]);
  assert.deepEqual(c.sections["closer-look"],[key("unknown")]);
  assert.deepEqual(c.sections.alternatives,[key("short")]);
  assert.deepEqual(c.numericTradeoffs[key("short")],[{criterionId:"area",amount:57,direction:"below"}]);
  assert.deepEqual(c.sections["stretch-budget"],[key("stretch")]);
  assert.deepEqual(c.budgetOverages[key("stretch")],{amount:75000,ceiling:1500000,currency:"USD"});
  assert.deepEqual(new Set(c.otherSaved),new Set(["overAndShort","sold","pending","weak"].map(key)));
  const all=[...Object.values(c.sections).flat(),...c.otherSaved];
  assert.equal(all.length,s.propertyResults.length);
  assert.equal(new Set(all).size,all.length);
  assert.deepEqual(s.decisionView.groups.recommended,[key("top")]);
  assert.equal(s.propertyResults.find(r=>r.decision.property.sourceId==="stretch").eligibility,"known-mismatch");
});
test("no typed must-have purchase ceiling, no stretch; unresolved market and prices never qualify as stretch",()=>{
  const input=scenario();
  input.criteria=input.criteria.filter(c=>c.id!=="budget");
  const s=buildRankedSourcedProperties(input).structuredContent;
  assert.deepEqual(s.decisionView.consumer.sections["stretch-budget"],[]);
  assert.ok(s.decisionView.consumer.sections.top.includes(key("stretch")));
  const withBudget=buildRankedSourcedProperties(scenario()).structuredContent;
  assert.deepEqual(buildConsumerSections(withBudget.propertyResults,"rent").sections["stretch-budget"],[]);
  const stretch=withBudget.propertyResults.find(r=>r.decision.property.sourceId==="stretch");
  for(const ask of [{...stretch.askingPrice,status:"conflicting",amount:null},{...stretch.askingPrice,currency:"CAD"}]){
    assert.deepEqual(buildConsumerSections([{...stretch,askingPrice:ask}],"buy").sections["stretch-budget"],[]);
  }
  assert.deepEqual(buildConsumerSections([{...stretch,opportunity:{...stretch.opportunity,actionable:false,status:"conflicting"}}],"buy").sections["stretch-budget"],[]);
});
test("classification is stable across source input order and recomputed when ceiling changes",()=>{
  const input=scenario();
  const a=buildRankedSourcedProperties(input).structuredContent.decisionView.consumer;
  const reversed=buildRankedSourcedProperties({...input,properties:[...input.properties].reverse()}).structuredContent.decisionView.consumer;
  assert.deepEqual(a,reversed);
  input.criteria=input.criteria.map(c=>c.id==="budget"?{...c,threshold:1600000,target:"1600000"}:c);
  const b=buildRankedSourcedProperties(input).structuredContent.decisionView.consumer;
  assert.ok(b.sections.top.includes(key("stretch")));
  assert.ok(!b.sections["stretch-budget"].includes(key("stretch")));
});

test("all saved properties are in the default browse projection exactly once, including inactive and mismatches",()=>{
  const s=buildRankedSourcedProperties(scenario()).structuredContent;
  const view=s.decisionView;
  const ids=view.browse.flatMap(section=>section.ids);
  assert.equal(ids.length,s.propertyResults.length);
  assert.equal(new Set(ids).size,ids.length);
  assert.deepEqual(view.browse.find(g=>g.id==="top").ids,view.groups.recommended);
  assert.deepEqual(view.browse.find(g=>g.id==="sold").ids,[key("sold")]);
  assert.deepEqual(view.browse.find(g=>g.id==="pending").ids,[key("pending")]);
  assert.deepEqual(new Set(view.browse.find(g=>g.id==="known-mismatch").ids),new Set([key("weak"),key("overAndShort")]));
});
test("nonempty inventory with zero curated sections no longer yields a blank browse view",()=>{
  const input=scenario();
  input.properties=input.properties.slice(0,5).map(p=>{
    p.dossier.claims=p.dossier.claims.filter(c=>c.key!=="listingStatus");
    return p;
  });
  const s=buildRankedSourcedProperties(input).structuredContent;
  const view=s.decisionView;
  assert.equal(view.counts.recommended,0);
  assert.ok(Object.values(view.consumer.sections).every(ids=>ids.length===0));
  assert.equal(view.browse.length,1);
  assert.equal(view.browse[0].id,"unknown-status");
  assert.equal(view.browse[0].ids.length,5);
  assert.match(view.browse[0].description,/not recommended/);
  assert.equal(buildBrowseSections(view.groups,view.consumer,s.propertyResults.map(r=>JSON.stringify([r.decision.property.provider,r.decision.property.sourceId]))).flatMap(g=>g.ids).length,5);
});
test("legacy and partial projections preserve unmatched saved records without claiming recommendations",()=>{
  const out=buildBrowseSections({recommended:["a"],"off-market":["b"]},undefined,["a","b","c"],["c","a","a"]);
  assert.deepEqual(out.map(g=>[g.id,g.ids]),[["top",["a"]],["other-saved",["c"]],["off-market",["b"]]]);
  assert.deepEqual(buildBrowseSections({},undefined,[]),[]);
});

test("preference gaps remain visible but only mandatory fit can admit a recommendation",()=>{
  const input=scenario();
  const before=buildRankedSourcedProperties(input).structuredContent;
  assert.ok(before.decisionView.groups.unverified.includes(key("unknown")));
  input.criteria=input.criteria.map(c=>c.id==="patio"?{...c,importance:"prefer"}:c);
  const after=buildRankedSourcedProperties(input).structuredContent;
  const view=after.decisionView;
  assert.deepEqual(view.consumer.sections.top,[key("top")]);
  assert.deepEqual(view.consumer.sections["recommended-details"],[key("unknown")]);
  assert.deepEqual(view.groups.recommended,[key("top"),key("unknown")]);
  assert.deepEqual(view.browse.find(s=>s.id==="recommended-details").ids,[key("unknown")]);
  assert.ok(view.presentation.explanations.find(x=>x.id===key("unknown")).reasons.some(r=>r.code==="preference-unresolved"));
  for(const id of ["short","stretch","sold","pending","weak"])assert.ok(!view.groups.recommended.includes(key(id)));
  assert.equal(new Set(view.browse.flatMap(s=>s.ids)).size,after.propertyResults.length);
  // Known preference failure remains a trade-off, never becomes support.
  const top=after.propertyResults.find(r=>r.decision.property.sourceId==="top");
  const mismatch={...top,decision:{...top.decision,criteria:top.decision.criteria.map(d=>d.criterion.id==="garage"?{...d,status:"contradicted"}:d)}};
  assert.deepEqual(buildConsumerSections([mismatch],"buy").sections["recommended-details"],[key("top")]);
});

test("all historical canonical sections follow nonhistorical groups including fallback records",()=>{
  const view=buildBrowseSections({recommended:["a"],sold:["b"],"off-market":["c"],pending:["d"],
    "other-transaction":["e"],"proposed-or-land-only":["f"],excluded:["g"]},undefined,["a","b","c","d","e","f","g","h"]);
  assert.deepEqual(view.slice(-2).map(s=>s.id),["sold","off-market"]);
  assert.equal(view.flatMap(s=>s.ids).length,8);
  assert.equal(new Set(view.flatMap(s=>s.ids)).size,8);
});
