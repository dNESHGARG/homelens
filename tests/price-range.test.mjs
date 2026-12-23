import test from "node:test";
import assert from "node:assert/strict";
import {parsePriceBounds,priceBounds} from "../clients/chatgpt/price-range.ts";
test("price range accepts exact cents, blanks and formatted amounts, rejects invalid bounds",()=>{
  assert.deepEqual(parsePriceBounds("","$1,749,999.99"),{minimum:null,maximum:1749999.99});
  assert.deepEqual(parsePriceBounds("900000",""),{minimum:900000,maximum:null});
  for(const values of [["20","10"],["-1",""],["abc",""],["1.001",""],["1e6",""]])assert.equal(parsePriceBounds(...values),null);
  assert.deepEqual(priceBounds([{field:"askingPrice",importance:"must",comparison:"at-most",threshold:100},{field:"askingPrice",importance:"must",comparison:"at-most",threshold:200}]),{minimum:null,maximum:100});
});
