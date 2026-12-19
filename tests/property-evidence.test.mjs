import test from "node:test";
import assert from "node:assert/strict";
import {
  groupReportedCosts,
  hasPositiveFeatureReport,
  reportSupportLabel, groupReportedPrices, sameResearchIdentity, groupResearchChecks, relatedRecordClusters
} from "../clients/chatgpt/property-evidence.ts";

const claim = (key, value, overrides={}) => ({
  key, label:key, value, category:"feature", ...overrides
});

test("HOA presence booleans never become monetary recurring fees", () => {
  const facts=[
    claim("hasHOA",false,{category:"other",label:"Has HOA"}),
    claim("hasHOA",true,{category:"other",label:"Has HOA"}),
    claim("hoaFee",608,{category:"price",label:"HOA monthly",units:"USD"}),
    claim("securityDeposit",2500,{category:"rental",label:"Security deposit",units:"USD"})
  ];
  const {recurring,upfront}=groupReportedCosts(facts);
  assert.deepEqual(recurring.map(x=>x.key),["hoaFee"]);
  assert.deepEqual(upfront.map(x=>x.key),["securityDeposit"]);
  assert.equal(facts.length,4,"The original complete dossier is untouched");
});
test("nonmonetary HOA claims and unquantified costs never imply zero fees",()=>{
  const {recurring,upfront}=groupReportedCosts([
    claim("hasHOA",false,{category:"other"}),
    claim("HOA dues","unknown",{category:"price"}),
    claim("Parking fee","Not reported",{category:"rental"})
  ]);
  assert.deepEqual(recurring,[]);
  assert.deepEqual(upfront,[]);
});
test("attributed recurring and upfront price strings remain distinct",()=>{
  const a=claim("monthlyParking","$75 per month",{category:"rental",label:"Monthly parking"});
  const b=claim("moveInFee","USD 325",{category:"rental",label:"Move-in fee"});
  const classified=groupReportedCosts([a,b]);
  assert.deepEqual(classified.recurring,[a]);
  assert.deepEqual(classified.upfront,[b]);
});
test("patio report is sourced but never classified as independently verified",()=>{
  const reports=[
    claim("patio",true),
    claim("outdoorFeature","Covered patio"),
    claim("hasPatio",false)
  ];
  assert.equal(hasPositiveFeatureReport(reports,"patio"),true);
  assert.equal(hasPositiveFeatureReport([reports[2]],"patio"),false);
  assert.equal(hasPositiveFeatureReport([claim("patio","No patio")],"patio"),false);
  assert.equal(hasPositiveFeatureReport([claim("garden","without patio")],"patio"),false);
  assert.match(reportSupportLabel(1,true,false),/independent verification outstanding/);
  assert.match(reportSupportLabel(2,true,false),/Multiple publishers/);
  assert.match(reportSupportLabel(undefined,true,false),/Listing-reported/);
  assert.equal(reportSupportLabel(undefined,false,false),"No supporting source report supplied");
});


test("only explicit asking or base rent claims become headline prices", () => {
  const facts = [
    claim("askingPrice", 899000, {category:"price", units:"USD"}),
    claim("hoaFee", 608, {category:"price", units:"USD"}),
    claim("soldPrice", 800000, {category:"price", units:"USD"}),
    claim("monthlyRent", 2500, {category:"rental", units:"USD"}),
    claim("monthlyParking", 100, {category:"rental", units:"USD"}),
    claim("askingPrice", "unknown", {category:"price"})
  ];
  const {purchase, rental} = groupReportedPrices(facts);
  assert.deepEqual(purchase, [facts[0]]);
  assert.deepEqual(rental, [facts[3]]);
  assert.equal(facts.length, 6);
});
test("research claims are associated by publisher, record and criterion", () => {
  const a = {propertyPublisher:"A", propertySourceId:"1", criterionId:"patio"};
  assert.equal(sameResearchIdentity(a, {...a}), true);
  assert.equal(sameResearchIdentity(a, {...a, propertyPublisher:"B"}), false);
  assert.equal(sameResearchIdentity(a, {...a, criterionId:"garage"}), false);
});

test("research checks group by publisher and source, retain distinct criteria, never merge across suppliers",()=>{
 const a={propertyPublisher:"A",propertySourceId:"1",criterionId:"beds"};
 const b={...a,criterionId:"baths"};
 const c={...a,propertyPublisher:"B"};
 assert.deepEqual(groupResearchChecks([a,b,a,c]),[[a,b],[c]]);
});

test("possible duplicate presentation groups linked records without collapsing source identities or unrelated units",()=>{
 const ids=["source-a","source-b","unit-2"];
 const clusters=relatedRecordClusters(ids,[{sourceRecordIds:["source-a","source-b"]}]);
 assert.deepEqual(clusters.get("source-a"),["source-a","source-b"]);
 assert.deepEqual(clusters.get("source-b"),["source-a","source-b"]);
 assert.deepEqual(clusters.get("unit-2"),["unit-2"]);
});
