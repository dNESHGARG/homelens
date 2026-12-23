import test from "node:test";
import assert from "node:assert/strict";
import {parsePriceBounds,priceBounds} from "../clients/chatgpt/price-range.ts";
test("price range accepts exact cents, blanks and formatted amounts, rejects invalid bounds",()=>{
  assert.deepEqual(parsePriceBounds("","$1,749,999.99"),{minimum:null,maximum:1749999.99});
  assert.deepEqual(parsePriceBounds("900000",""),{minimum:900000,maximum:null});
  for(const values of [["20","10"],["-1",""],["abc",""],["1.001",""],["1e6",""]])assert.equal(parsePriceBounds(...values),null);
  assert.deepEqual(priceBounds([{field:"askingPrice",importance:"must",comparison:"at-most",threshold:100},{field:"askingPrice",importance:"must",comparison:"at-most",threshold:200}]),{minimum:null,maximum:100});
});
test("dual thumb track selects the closest bound, can separate overlapping handles, and clamps without crossing",async()=>{
  const {closestPriceThumb,movePriceThumb,priceTrackValue}=await import("../clients/chatgpt/price-range.ts");
  assert.equal(closestPriceThumb(550000,500000,1750000),"minimum");
  assert.equal(closestPriceThumb(1700000,500000,1750000),"maximum");
  assert.equal(closestPriceThumb(999000,1000000,1000000),"minimum");
  assert.equal(closestPriceThumb(1001000,1000000,1000000),"maximum");
  assert.equal(movePriceThumb("minimum",2000000,500000,1750000,3000000),1750000);
  assert.equal(movePriceThumb("maximum",1,500000,1750000,3000000),500000);
  assert.equal(movePriceThumb("minimum",900000,1000000,1000000,3000000),900000);
  assert.equal(movePriceThumb("maximum",1100000,1000000,1000000,3000000),1100000);
  assert.equal(priceTrackValue(0,2023200),0);
  assert.equal(priceTrackValue(1,2023200),2023200);
  assert.equal(priceTrackValue(0.5,2000000),1000000);
});
