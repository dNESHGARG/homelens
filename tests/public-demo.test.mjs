import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { hostedDemoConfig, createRequestBudget, hostedDemoGuards } from "../apps/mcp-server/src/public-demo.ts";

test("hosted demo opt-in and assigned hostname are required", () => {
  assert.equal(hostedDemoConfig({}), undefined);
  assert.throws(() => hostedDemoConfig({HOMELENS_PUBLIC_DEMO:"1"}), /hostname/);
  assert.throws(() => hostedDemoConfig({HOMELENS_PUBLIC_DEMO:"1", RENDER_EXTERNAL_HOSTNAME:"example.com"}), /hostname/);
  assert.deepEqual(hostedDemoConfig({HOMELENS_PUBLIC_DEMO:"1", RENDER_EXTERNAL_HOSTNAME:"homelens-test.onrender.com", OPENAI_APPS_CHALLENGE:"abc"}), {hostname:"homelens-test.onrender.com", challenge:"abc"});
  assert.throws(() => hostedDemoConfig({HOMELENS_PUBLIC_DEMO:"1", RENDER_EXTERNAL_HOSTNAME:"homelens-test.onrender.com", OPENAI_APPS_CHALLENGE:"a\nb"}), /challenge/);
});

function response() {
  return Object.assign(new EventEmitter(), {
    headers: {},
    statusCode: 200,
    setHeader(k,v){ this.headers[k]=v; },
    status(n){ this.statusCode=n; return this; },
    json(body){ this.body=body; return this; }
  });
}

test("demo budget bounds concurrency and requests and releases once", () => {
  let clock=1;
  const guard = createRequestBudget({now:()=>clock,maxRequests:2,maxConcurrent:1});
  const call=()=>{const res=response();guard({},res,()=>{res.passed=true;});return res;};
  const first=call();
  assert.equal(first.passed,true);
  assert.equal(call().statusCode,429);
  first.emit("finish"); first.emit("close");
  const second=call();
  assert.equal(second.passed,true);
  second.emit("close");
  assert.equal(call().statusCode,429);
  clock+=60_000;
  assert.equal(call().passed,true);
});

test("demo host and origin reject unrelated website traffic", () => {
  const [host,origin]=hostedDemoGuards("homelens-test.onrender.com");
  const invoke=(guard,headers)=>{const res=response();guard({headers},res,()=>{res.passed=true;});return res;};
  assert.equal(invoke(host,{host:"homelens-test.onrender.com"}).passed,true);
  assert.equal(invoke(host,{host:"evil.example"}).statusCode,403);
  assert.equal(invoke(origin,{}).passed,true);
  assert.equal(invoke(origin,{origin:"https://chatgpt.com"}).passed,true);
  assert.equal(invoke(origin,{origin:"https://evil.example"}).statusCode,403);
});
