import test from "node:test";
import assert from "node:assert/strict";
import {normalizeLightweightBatch} from "../packages/application/src/lightweight-discovery.ts";
import {buildRankedSourcedProperties} from "../packages/application/src/sourced-evidence.ts";

// Offline reconstruction of the screenshot; the URL is synthetic, not a live listing.
const time="2026-12-24T18:39:00Z";
const listing={address:"6077 Skyline Blvd",city:"Oakland",state:"CA",source:{publisher:"Fixture",recordId:"skyline",url:"https://example.org/skyline",observedAt:time},facts:[
  {label:"Status",value:"Active"},{label:"Asking price",value:1250000,units:"USD"},
  {label:"Property type",value:"Single Family Residence"},{label:"Beds",value:3},{label:"Full bathrooms",value:3}
]};
const numeric=(id,field,comparison,threshold)=>({id,field,comparison,threshold,userText:id,target:id,importance:"must"});
const criteria=[numeric("beds","bedrooms","at-least",3),numeric("baths","bathrooms","at-least",3),numeric("price","askingPrice","at-most",1250000),
  {id:"house",field:"qualitative",comparison:"requires-verification",userText:"Single-family house rather than condominium",target:"Single-family house",importance:"must"}];
const evaluate=(facts=listing.facts,req=criteria)=>{
  const {properties}=normalizeLightweightBatch({listings:[{...listing,facts}]});
  return buildRankedSourcedProperties({properties,criteria:req,reviewedAt:time}).structuredContent;
};
const status=(s,id)=>s.results[0].decision.criteria.find(c=>c.criterion.id===id).status;
const replace=(label,withFact)=>listing.facts.map(f=>f.label===label?withFact:f);
test("HL-056 Skyline: same-source active purchase ask, explicit single-family type and three full baths qualify",()=>{
  const s=evaluate();
  assert.equal(s.results[0].opportunity.status,"sale-reported");
  assert.equal(s.results[0].opportunity.statusReports[0].value,"Active");
  assert.equal(s.results[0].opportunity.actionable,true);
  for(const c of criteria)assert.equal(status(s,c.id),"verified",c.id);
  assert.equal(s.decisionView.counts.recommended,1);
  assert.equal(s.properties[0].dossier.claims.find(c=>c.key==="propertyType").value,"Single Family Residence");
  assert.equal(status(evaluate(listing.facts,criteria.map(c=>c.id==="baths"?{...c,threshold:4}:c)),"baths"),"unknown");
});
test("HL-056 does not promote generic prices, stale/different-event asks, rentals or terminal/conflicting statuses",()=>{
  for(const fact of [{label:"Price",value:1250000},{label:"Sold price",value:1250000},{label:"Mortgage payment",value:1250000},
    {label:"Asking price",value:1250000,qualifier:"historical"},{label:"Asking price",value:1250000,listingEventId:"old"},
    {label:"Asking price",value:1250000,qualifier:"conflicting"},{label:"Asking price",value:1250000,units:"USD/month"},
    {label:"Asking price",value:"Contact agent"}]){
    assert.equal(evaluate(replace("Asking price",fact)).results[0].opportunity.actionable,false,JSON.stringify(fact));
  }
  for(const extra of [{label:"Monthly rent",value:3500},{label:"Transaction type",value:"rental"},
    {label:"Status",value:"For rent"},{label:"Status",value:"Sold"},{label:"Status",value:"Off market"},
    {label:"Status",value:"Pending"},{label:"Status",value:"For sale",qualifier:"conflicting"}]){
    assert.equal(evaluate([...listing.facts,extra]).results[0].opportunity.actionable,false,JSON.stringify(extra));
  }
  for(const value of ["Sold","Off market","For rent","Pending"]){
    assert.equal(evaluate(replace("Status",{label:"Status",value})).results[0].opportunity.actionable,false,value);
  }
});
test("HL-056 explicit type and bath evidence do not override contradictions or broaden unrelated criteria",()=>{
  for(const fact of [{label:"Property type",value:"Condominium"},{label:"Property type",value:"Single Family Residence",qualifier:"historical"},
    {label:"Property type",value:"Single Family Residence",qualifier:"conflicting"},{label:"Property type",value:"Not Single Family Residence"}]){
    assert.notEqual(status(evaluate(replace("Property type",fact)),"house"),"verified",JSON.stringify(fact));
  }
  assert.notEqual(status(evaluate([...listing.facts,{label:"Property type",value:"Condominium"}]),"house"),"verified");
  assert.notEqual(status(evaluate([...listing.facts,{label:"Full bathrooms",value:2}]),"baths"),"verified");
  assert.notEqual(status(evaluate(listing.facts,criteria.map(c=>c.id==="house"?{...c,userText:"Single-family house with a pool"}:c)),"house"),"verified");
});
