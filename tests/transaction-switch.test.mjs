import test from "node:test";
import assert from "node:assert/strict";
import {drainTransactionChoices,matchesTransaction} from "../clients/chatgpt/transaction-switch.ts";
test("transaction preview only includes compatible or explicitly unclear records",()=>{
  const sale={opportunity:{transactionKind:"sale"}},rent={opportunity:{transactionKind:"rental"}},both={opportunity:{transactionKind:"both"}},unknown={opportunity:{transactionKind:"unknown"}};
  assert.deepEqual([sale,rent,both,unknown].filter(r=>matchesTransaction(r,"buy")),[sale,both,unknown]);
  assert.deepEqual([sale,rent,both,unknown].filter(r=>matchesTransaction(r,"rent")),[rent,both,unknown]);
  assert.deepEqual([sale,rent,both,unknown].filter(r=>matchesTransaction(r,"both")),[sale,rent,both,unknown]);
});
test("rapid taps coalesce into the last choice, persist sequentially, and stop on acknowledgement",async()=>{
  let requested="rent",acknowledged="buy",resolveFirst;
  const writes=[];
  const p=drainTransactionChoices({requested:()=>requested,acknowledged:()=>acknowledged,isCurrent:()=>true,persist:async target=>{
    writes.push(target);
    if(writes.length===1)await new Promise(resolve=>{resolveFirst=resolve;});
    acknowledged=target;
  }});
  assert.deepEqual(writes,["rent"]);
  requested="both";requested="buy";resolveFirst();
  await p;
  assert.deepEqual(writes,["rent","buy"]);assert.equal(acknowledged,"buy");
});
test("stale workspace or rejected write cannot trigger another write",async()=>{
  let current=true,attempts=0;
  await drainTransactionChoices({requested:()=>"rent",acknowledged:()=>"buy",isCurrent:()=>current,persist:async()=>{attempts++;current=false;}});
  assert.equal(attempts,1);
  await assert.rejects(drainTransactionChoices({requested:()=>"rent",acknowledged:()=>"buy",isCurrent:()=>true,persist:async()=>{throw Error("stale revision");}}),/stale revision/);
});
