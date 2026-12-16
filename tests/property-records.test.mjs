import test from "node:test";
import assert from "node:assert/strict";
import { RentCastPropertyProvider, DenyAllBudget } from "../packages/providers/src/rentcast-properties.ts";
import { ParallelPropertyRepository } from "../packages/data/src/parallel-property-repository.ts";

const query = { city: "Oakland", state: "CA", minBedrooms: 3, minBathrooms: 2.5, minSquareFeet: 2000, limit: 2 };
const record = { id: "rec-1", formattedAddress:"123 Example St, Oakland, CA 94612", city:"Oakland",state:"CA",zipCode:"94612", bedrooms:3,bathrooms:2.5,squareFootage:2200,features:{ garageSpaces:2,viewType:"Bay" },lastSaleDate:"2022-01-01T00:00:00Z", lastSalePrice:1000000 };
test("denies RentCast API call unless an explicit request budget is granted", async () => {
  let called = false;
  const provider = new RentCastPropertyProvider({apiKey:"TEST_ONLY",budget:new DenyAllBudget(),fetcher:async () => { called = true; return new Response("[]"); }});
  await assert.rejects(provider.search(query),/denied/);
  assert.equal(called,false);
});
test("maps property records and preserves unknown availability, provenance and garage counts", async () => {
  let requested;
  const provider = new RentCastPropertyProvider({apiKey:"TEST_ONLY",budget:{reserve:async()=>true},clock:()=>new Date("2026-12-16T00:00:00Z"),
    fetcher:async(input,opts)=>{ requested=String(input); assert.equal(opts.headers["X-Api-Key"],"TEST_ONLY"); return new Response(JSON.stringify([record]),{status:200}); }});
  const result = await provider.search(query);
  assert.match(requested,/\/v1\/properties\?/);
  assert.equal(new URL(requested).searchParams.get("bedrooms"),"3:");
  assert.equal(new URL(requested).searchParams.get("bathrooms"),"2.5:");
  assert.equal(result.records[0].availability,"unknown");
  assert.equal(result.records[0].garageSpaces.value,2);
  assert.equal(result.records[0].lastSale.value.priceUsd,1000000);
  assert.equal(result.records[0].viewDescription.value,"Bay");
  assert.equal(result.records[0].garageSpaces.source.provider,"rentcast");
  assert.equal(result.records[0].owner,undefined);
});
test("rejects invalid search before reserving a billable call", async () => {
  let reserved=false;
  const provider=new RentCastPropertyProvider({apiKey:"TEST_ONLY",budget:{reserve:async()=>{reserved=true;return true;}}});
  await assert.rejects(provider.search({...query,limit:500}),/Limit/);
  assert.equal(reserved,false);
});
test("runs independent providers in parallel and tolerates partial failure without silent merging", async () => {
  const sample = {sourceId:"a",provider:"rentcast",address:"123 Example St",city:"Oakland",state:"CA",availability:"unknown"};
  const providers=[
    {id:"rentcast",search:async()=>({provider:"rentcast",observedAt:"2026-12-16",records:[sample],warnings:[]})},
    {id:"regrid",search:async()=>({provider:"regrid",observedAt:"2026-12-16",records:[{...sample,provider:"regrid",sourceId:"b"}],warnings:[]})},
    {id:"attom",search:async()=>{throw new Error("SECRET=never reveal");}}
  ];
  const output=await new ParallelPropertyRepository(providers).search(query);
  assert.equal(output.records.length,2);
  assert.equal(output.possibleDuplicates.length,1);
  assert.deepEqual(output.failures,[{provider:"attom",reason:"Provider unavailable or query failed"}]);
});
