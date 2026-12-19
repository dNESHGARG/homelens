import test from "node:test";
import assert from "node:assert/strict";
import {discoveryPassSchema, reconcileDiscovery} from "../packages/application/src/discovery-receipt.ts";
const id={publisher:"A",recordId:"X"};
test("failed or unperformed passes cannot report invented candidates and need a limitation",()=>{
  const base={id:"pass",kind:"broad",sourceLabel:"Example",outcome:"unavailable",candidates:[]};
  assert.equal(discoveryPassSchema.safeParse(base).success,false);
  assert.equal(discoveryPassSchema.safeParse({...base,limitation:"Unavailable",candidates:[id]}).success,false);
  assert.equal(discoveryPassSchema.safeParse({...base,limitation:"Unavailable"}).success,true);
  assert.equal(discoveryPassSchema.safeParse({...base,outcome:"completed",candidates:[id,id]}).success,false);
});
test("reconciliation uses publisher AND record id, not an address or delimiter collision",()=>{
  const pass=discoveryPassSchema.parse({id:"pass",kind:"broad",sourceLabel:"Example",outcome:"completed",
    candidates:[{publisher:"A:B",recordId:"C"},{publisher:"A",recordId:"B:C"}]});
  const receipt=reconcileDiscovery([{publisher:"A:B",recordId:"C"}],[],[pass]);
  assert.deepEqual(receipt.unaccounted,[{publisher:"A",recordId:"B:C"}]);
  assert.equal(receipt.marketCoverage,"unknown");
});
