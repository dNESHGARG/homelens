import test from "node:test";
import assert from "node:assert/strict";
import { validateEndpoint, verifyEndpoint } from "../scripts/smoke-hosted.mjs";

const commit = "a".repeat(40);
const endpoint = "https://demo.onrender.com/mcp";
const options = { commit, expectedVersion: "test" };
const uri = "ui://homelens/search-test.html";
const widget = '<html><head><meta name="homelens-widget-version" content="test"></head>HomeLens</html>';
const names = ["submit_discovered_homes", "get_home_workspace", "refine_home_workspace",
  "check_nearby_schools", "locate_saved_homes", "get_home_comparison", "get_home_input_debug", "get_home_discovery_debug",
  "show_home_workspace", "get_homelens_runtime", "get_homelens_research_contract"];
function fixture(overrides = {}) {
  const calls = [];
  const client = {
    async connect() { calls.push("connect"); },
    getServerVersion() { return {name:"homelens",version:"test"}; },
    async callTool({name}) { calls.push(name); return {structuredContent:{version:"test",buildCommit:commit,
      instanceId:"fixture",persistence:"process-local",comparisonFormatVersion:2}}; },
    async listTools() { calls.push("listTools"); return {tools:names.map(name=>({name,_meta:{ui:{resourceUri:uri}}}))}; },
    async listResources() { calls.push("listResources"); return {resources:[{uri}]}; },
    async readResource() { calls.push("readResource"); return {contents:[{uri,mimeType:"text/html",text:widget}]}; },
    async close() { calls.push("close"); },
    ...overrides
  };
  return { calls, deps:{fetchHealth:async()=>({ok:true,json:async()=>({status:"ok",service:"homelens-mcp"})}),
    makeClient:()=>({client,transport:{}})} };
}
test("hosted check requires an exact HTTPS endpoint and expected full commit",()=>{
  for (const url of ["http://demo.onrender.com/mcp","https://demo.onrender.com/","https://u:p@demo.onrender.com/mcp","https://demo.onrender.com/mcp?x=1"])
    assert.throws(()=>validateEndpoint(url,commit));
  assert.throws(()=>validateEndpoint(endpoint));
  assert.throws(()=>validateEndpoint(endpoint,"a123456"));
  assert.equal(validateEndpoint("http://127.0.0.1:8787/mcp").hostname,"127.0.0.1");
});
test("successful smoke only calls runtime and static discovery/resource methods",async()=>{
  const {deps,calls}=fixture();
  const result=await verifyEndpoint(endpoint,options,deps);
  assert.equal(result.commitVerified,true);
  assert.equal(result.widgetBytes,Buffer.byteLength(widget));
  assert.equal(result.widgetUri,uri);
  assert.equal(result.widgetVersion,"test");
  assert.deepEqual(calls,["connect","get_homelens_runtime","listTools","listResources","readResource","close"]);
});
test("health alone cannot pass a stale or unidentified deployment",async()=>{
  for (const buildCommit of [null,"b".repeat(40)]) {
    const {deps,calls}=fixture({async callTool(){return {structuredContent:{version:"test",buildCommit,
      instanceId:"fixture",persistence:"process-local",comparisonFormatVersion:2}};}});
    await assert.rejects(verifyEndpoint(endpoint,options,deps),/Build commit mismatch/);
    assert.equal(calls.at(-1),"close");
  }
});
test("missing tools, broken widget and invalid health fail closed",async()=>{
  for (const overrides of [
    {async listTools(){return {tools:[]};}},
    {async readResource(){return {contents:[]};}},
    {async readResource(){return {contents:[{uri,mimeType:"text/html",text:widget.replace('content="test"','content="old"')}]};}},
    {getServerVersion(){return {name:"homelens",version:"old"};}}
  ]) {
    const {deps,calls}=fixture(overrides);
    await assert.rejects(verifyEndpoint(endpoint,options,deps));
    assert.equal(calls.at(-1),"close");
  }
  const {deps,calls}=fixture();
  deps.fetchHealth=async()=>({ok:true,json:async()=>({status:"ok",service:"other"})});
  await assert.rejects(verifyEndpoint(endpoint,options,deps),/Unexpected health/);
  assert.deepEqual(calls,[]);
});
