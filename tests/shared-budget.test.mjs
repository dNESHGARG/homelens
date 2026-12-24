import test from "node:test";
import assert from "node:assert/strict";
import { SharedMonthlyRequestBudget } from "../packages/data/src/shared-request-budget.ts";
import { createRentCastRuntime } from "../packages/application/src/rentcast-runtime.ts";

const env = {RENTCAST_API_KEY:"TEST_ONLY",RENTCAST_MONTHLY_REQUEST_LIMIT:"1",UPSTASH_REDIS_REST_URL:"https://redis.example.org",UPSTASH_REDIS_REST_TOKEN:"TEST_REDIS"};
test("runtime rejects missing secrets, budget or oversized included allocation", () => {
  assert.throws(()=>createRentCastRuntime({}),/RENTCAST_API_KEY/);
  assert.throws(()=>createRentCastRuntime({RENTCAST_API_KEY:"a",RENTCAST_MONTHLY_REQUEST_LIMIT:"1"}),/Shared budget/);
  assert.throws(()=>createRentCastRuntime({...env,RENTCAST_MONTHLY_REQUEST_LIMIT:"51"}),/between 1 and 50/);
  assert.throws(()=>createRentCastRuntime({...env,RENTCAST_MONTHLY_REQUEST_LIMIT:"0"}),/positive/);
});
test("atomic Lua admission reserves UTC-month token; preserves limit and headers", async () => {
  let called = 0;
  const budget = new SharedMonthlyRequestBudget({
    redisRestUrl:env.UPSTASH_REDIS_REST_URL,redisRestToken:env.UPSTASH_REDIS_REST_TOKEN,
    monthlyLimit:2,clock:()=>new Date("2026-12-16T01:05:00-08:00"),
    fetcher:async(url,init)=>{
      called++;
      assert.equal(String(url),"https://redis.example.org/");
      assert.equal(init.headers.Authorization,"Bearer TEST_REDIS");
      const request = JSON.parse(init.body);
      assert.equal(request[0],"EVAL");
      assert.equal(request[2],1);
      assert.equal(request[3],"homelens:provider-requests:rentcast:2026-12");
      assert.equal(request[4],2);
      return new Response(JSON.stringify({result:called===1 ? 1 : 0}),{status:200});
    }
  });
  assert.equal(await budget.reserve("rentcast"),true);
  assert.equal(await budget.reserve("rentcast"),false);
  assert.equal(called,2);
});
test("Redis server errors, malformed responses and network failures always deny", async () => {
  for(const fetcher of [
    async()=>new Response("bad",{status:503}),
    async()=>new Response(JSON.stringify({error:"AUTH"}),{status:200}),
    async()=>{throw new Error("timeout");}
  ]){
    const budget=new SharedMonthlyRequestBudget({redisRestUrl:"https://redis.example.org",redisRestToken:"TEST",monthlyLimit:1,fetcher});
    assert.equal(await budget.reserve("rentcast"),false);
  }
});
test("no vendor request if shared budget reports exhausted", async () => {
  let vendorCalled = false;
  const fetcher=async(url)=>{
    if(String(url).includes("api.rentcast.io")){vendorCalled=true;throw Error("called");}
    return new Response(JSON.stringify({result:0}));
  };
  const runtime = createRentCastRuntime(env,{fetcher});
  await assert.rejects(runtime.provider.search({city:"Oakland",state:"CA",limit:1}),/denied/);
  assert.equal(vendorCalled,false);
});
