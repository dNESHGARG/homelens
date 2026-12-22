import test from "node:test";
import assert from "node:assert/strict";
import { createHomeLensServer } from "../apps/mcp-server/src/server.ts";
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { Client } from "@modelcontextprotocol/client";
import { inventoryCoverage } from "../packages/application/src/inventory-coverage.ts";

const time="2026-12-21T00:00:00Z";
const numeric=(id,field,comparison,threshold)=>({id,field,comparison,threshold,userText:id,target:id,importance:"must"});
const criteria=[numeric("budget","askingPrice","at-most",1749999),numeric("beds","bedrooms","at-least",3),
  numeric("baths","bathrooms","at-least",3),
  {id:"garden",field:"qualitative",comparison:"requires-verification",userText:"Garden",target:"Garden",importance:"must"}];
function listing(id,status,beds=4,price=1000000,baths=3){
  return {address:id+" Synthetic Fixture Rd",city:"Fixture City",state:"CA",
    source:{publisher:"Synthetic fixture",recordId:String(id),url:"https://example.org/listing/"+id,observedAt:time},
    facts:[...(status?[{label:"Listing status",value:status}]:[]),...(beds===null?[]:[{label:"Beds",value:beds}]),
      {label:"Baths",value:baths},{label:"Asking price",value:price,units:"USD"},
      {label:"Property type",value:"Single-family"}]};
}

test("canonical active inventory distinguishes numeric fit, uncertainty, and retained inactive research across revisions",async()=>{
  const server=createHomeLensServer(),client=new Client({name:"inventory-coverage-test",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
  try{
    await client.connect(ct);
    const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
    const listings=[listing(100,"For sale"),listing(101,"For sale",3,1900000),listing(102,"For sale",null),
      listing(103,"For sale",3,900000,2),listing(104,"Sold"),listing(105,"Off market"),listing(106,"Pending"),
      listing(107,null),listing(108,"For rent")];
    const saved=await call("submit_discovered_homes",{listings,criteria,reviewedAt:time,transactionIntent:"buy",skipSchoolResearch:true});
    const coverage=saved.textPresentation.inventoryCoverage;
    assert.equal(coverage.entryCount,9);
    assert.equal(coverage.activeEntries,4);
    assert.equal(coverage.nonActiveEntries,5);
    assert.deepEqual(coverage.numericScreen,{requiredCriteria:3,supported:1,notMet:2,unresolved:1,promising:1});
    assert.equal(coverage.groups.recommended,0);
    assert.equal(coverage.groups.sold,1);assert.equal(coverage.groups["off-market"],1);
    assert.equal(coverage.groups.pending,1);assert.equal(coverage.groups["other-transaction"],1);
    assert.equal(coverage.marketCoverage,"unknown");
    const withoutNumeric=inventoryCoverage(saved.propertyResults,[criteria[3]]);
    assert.equal(withoutNumeric.numericScreen,null);
    assert.equal(withoutNumeric.activeEntries,4);
    assert.ok(saved.textPresentation.text.includes(coverage.summary));
    const report=await call("get_home_comparison",{sessionId:saved.workspace.sessionId,expectedRevision:saved.workspace.revision});
    assert.deepEqual(report.inventoryCoverage,coverage);
    assert.ok(report.markdown.includes(coverage.summary));
    // A criteria-only edit recomputes the screen without changing the source inventory.
    const next=await call("refine_home_workspace",{sessionId:saved.workspace.sessionId,expectedRevision:saved.workspace.revision,
      operations:[{type:"set-importance",criterionId:"garden",importance:"prefer"},
        {type:"set-numeric-threshold",criterionId:"baths",threshold:2,userText:"At least 2 bathrooms",target:"At least 2 bathrooms"}]});
    assert.equal(next.properties.length,saved.properties.length);
    assert.deepEqual(next.textPresentation.inventoryCoverage.numericScreen,{requiredCriteria:3,supported:2,notMet:1,unresolved:1,promising:2});
    assert.equal(next.textPresentation.inventoryCoverage.groups.recommended,2);
    assert.equal(next.textPresentation.inventoryCoverage.marketCoverage,"unknown");
  }finally{await client.close();await server.close();}
});
test("without requested numeric requirements the screen is not a vacuous match count",()=>{
  const result=inventoryCoverage([],[]);
  assert.equal(result.numericScreen,null);
  assert.equal(result.marketCoverage,"unknown");
  assert.equal(result.entryCount,0);
});
