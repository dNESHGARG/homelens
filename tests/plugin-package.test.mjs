import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packageHomeLens, validateEndpoint } from "../scripts/package-plugin.mjs";

const root = new URL("../plugins/homelens/", import.meta.url);
const file = (path) => new URL(path, root);
test("portable plugin manifest and onboarding skill resolve", () => {
  const manifest = JSON.parse(readFileSync(file("plugin.json"), "utf8"));
  assert.equal(manifest.$schema, "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json");
  assert.equal(manifest.name, "homelens");
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  const onboarding = manifest.extensions?.["com.openai"]?.onboardingSkill;
  assert.ok(onboarding?.startsWith("./skills/"));
  assert.ok(existsSync(file(onboarding)));
});
test("single package includes its local MCP connection and skill", () => {
  const mcp = JSON.parse(readFileSync(file("mcp.json"), "utf8"));
  assert.deepEqual(Object.keys(mcp.mcpServers), ["homelens"]);
  assert.equal(mcp.mcpServers.homelens.url, "http://127.0.0.1:8787/mcp");
  assert.equal(mcp.mcpServers.homelens.type, "streamable-http");
  const text = readFileSync(file("skills/home-search/SKILL.md"), "utf8");
  assert.match(text, /^---\nname: home-search\n/m);
  assert.match(text, /unknown/);
  assert.match(text, /available ChatGPT/);
  assert.doesNotMatch(text, /RENTCAST_API_KEY=/);
});
test("evaluations include both modes and important no-tool fallback", () => {
  const tests = JSON.parse(readFileSync(new URL("./evals/home-search-cases.json", import.meta.url), "utf8"));
  assert.ok(tests.length >= 6);
  assert.ok(tests.some((testCase) => testCase.id === "north-bay-sunset"));
  assert.ok(tests.some((testCase) => testCase.id === "oakland-rental"));
  assert.ok(tests.some((testCase) => testCase.id === "no-tools"));
});

test("basic home searches are a seamless host-discovery to HomeLens workspace experience",()=>{
  const skill=readFileSync(file("skills/home-search/SKILL.md"),"utf8");
  const server=readFileSync(new URL("../apps/mcp-server/src/server.ts",import.meta.url),"utf8");
  assert.match(skill,/begin the home search without a technical preamble/i);
  assert.match(skill,/submit_home_search/);
  assert.match(skill,/authorized public resources/);
  assert.match(skill,/Do not narrate local skill-file reads/);
  assert.match(server,/get_homelens_research_contract/);
  assert.match(server,/server\.registerTool\("submit_home_search"/);
  assert.doesNotMatch(server,/registerAppTool\(server, "preview_home_search"/);
});

test("host discovery instructions distinguish broad, targeted and complementary retrieval from evaluation and reconciliation",()=>{
  const skill=readFileSync(file("skills/home-search/SKILL.md"),"utf8");
  const server=readFileSync(new URL("../apps/mcp-server/src/server.ts",import.meta.url),"utf8");
  const contract=readFileSync(file("skills/home-search/references/search-contract.md"),"utf8");
  for(const text of [skill,contract]){
    assert.match(text,/broad/i); assert.match(text,/targeted/i); assert.match(text,/complementary/i);
    assert.match(text,/discoveryPasses/); assert.match(text,/unaccounted/);
    assert.match(text,/WORKSPACE_UNAVAILABLE/); assert.match(text,/combinedBedrooms/);
  }
});

test("remote and local packaging retain a single identity, skill and shared workflow", () => {
  const root = mkdtempSync(join(tmpdir(), "homelens-package-"));
  try {
    for (const endpoint of [undefined, "https://homes.example.test/mcp"]) {
      const dest = join(root, endpoint ? "remote" : "local");
      assert.equal(packageHomeLens(dest, endpoint), endpoint ?? "http://127.0.0.1:8787/mcp");
      const plugin = JSON.parse(readFileSync(join(dest, "plugin.json"), "utf8"));
      const mcp = JSON.parse(readFileSync(join(dest, "mcp.json"), "utf8"));
      assert.equal(plugin.name, "homelens");
      assert.equal(plugin.extensions["com.openai"].interface.displayName, "HomeLens");
      assert.deepEqual(Object.keys(mcp.mcpServers), ["homelens"]);
      assert.equal(mcp.mcpServers.homelens.url, endpoint ?? "http://127.0.0.1:8787/mcp");
      assert.ok(existsSync(join(dest, "skills/home-research/SKILL.md")));
      assert.ok(existsSync(join(dest, "skills/home-search/references/research-discovery-contract.md")));
      assert.ok(existsSync(join(dest, plugin.extensions["com.openai"].onboardingSkill)));
      assert.equal(readFileSync(join(dest,"skills/supplier-selection/SKILL.md"),"utf8"),readFileSync(file("skills/supplier-selection/SKILL.md"),"utf8"));
      assert.equal(readFileSync(join(dest, "skills/home-search/references/search-contract.md"), "utf8"),
        readFileSync(file("skills/home-search/references/search-contract.md"), "utf8"));
    }
    for (const bad of ["not a url", "http://homes.example.test/mcp", "https://homes.example.test/",
      "https://user:pass@homes.example.test/mcp", "https://homes.example.test/mcp?token=unsafe"]) {
      assert.throws(()=>validateEndpoint(bad));
    }
    assert.equal(JSON.parse(readFileSync(file("mcp.json"), "utf8")).mcpServers.homelens.url, "http://127.0.0.1:8787/mcp");
  } finally { rmSync(root, {recursive:true,force:true}); }
});

test("direct MCP connection gets the same contract as packaged skill without standalone plugin", async () => {
  const {createHomeLensServer} = await import("../apps/mcp-server/src/server.ts");
  const {InMemoryTransport} = await import("@modelcontextprotocol/server");
  const {Client} = await import("@modelcontextprotocol/client");
  const server = createHomeLensServer();
  const client = new Client({name:"unified-plugin-test",version:"1.0.0"});
  const [ct,st] = InMemoryTransport.createLinkedPair();
  await server.connect(st);
  try {
    await client.connect(ct);
    const contract = readFileSync(file("skills/home-search/references/search-contract.md"), "utf8").trim();
    const defaultContract = readFileSync(file("skills/home-search/references/discovery-contract.md"), "utf8").trim();
    assert.equal(client.getInstructions(), defaultContract);
    assert.match(client.getInstructions(), /Use HomeLens MCP tools for requested workspace operations and runtime checks/);
    const runtime = await client.callTool({name:"get_homelens_runtime",arguments:{}});
    const manifest = JSON.parse(readFileSync(file("plugin.json"),"utf8"));
    assert.equal(runtime.structuredContent.version,manifest.version);
    const {tools} = await client.listTools();
    assert.ok(defaultContract.length < 11000);
    assert.match(defaultContract,/get_home_workspace_state before criteria-only edits/);
    assert.ok(tools.find(t=>t.name==="submit_home_search").description.length < 600);
    assert.ok(tools.find(t=>t.name==="submit_discovered_homes").description.length < 600);
    for(const name of ["submit_discovered_homes","submit_home_search","get_homelens_research_contract","refine_home_workspace"]){
      assert.match(tools.find(t=>t.name===name).description,/Use HomeLens MCP tools; public web discovery only; never call or request permission for third-party property apps/);
    }
    const researchTool=tools.find(t=>t.name==="get_homelens_research_contract");
    assert.deepEqual(researchTool.annotations,{readOnlyHint:true,destructiveHint:false,openWorldHint:false});
    const researchContract=readFileSync(file("skills/home-search/references/research-discovery-contract.md"),"utf8").trim();
    assert.ok(researchContract.length>defaultContract.length);
    for(const [args,expected] of [[{},researchContract],[{contract:"advanced"},contract]]){
      const read=await client.callTool({name:researchTool.name,arguments:args});
      assert.equal(read.content[0].text,expected);
      assert.equal(read.structuredContent,undefined);
    }
    assert.equal(tools.some(t=>t.name==="start_home_workspace" || t.name==="begin_home_workspace"), false);
    assert.deepEqual(tools.map(t=>t.name).sort(), ["check_nearby_schools","check_saved_home_distances","locate_saved_homes","get_homelens_runtime","get_homelens_research_contract","get_home_discovery_debug","get_home_input_debug","get_home_comparison","submit_discovered_homes","submit_home_search","compare_property_evidence","evaluate_property_evidence","get_home_workspace","get_home_workspace_state","rank_sourced_properties","refine_home_workspace","review_sourced_properties","show_home_workspace"].sort());
    assert.match(contract,/No separate begin, complete, or show call/);
    assert.match(contract,/canonical snapshot/);
    assert.doesNotMatch(readFileSync(new URL("../clients/chatgpt/index.html",import.meta.url),"utf8"),/Enhanced preview/);
  } finally { await client.close(); await server.close(); }
});


test("optional supplier selection remains separate, provider-neutral and native-fallback safe", () => {
  const home = readFileSync(file("skills/home-search/SKILL.md"),"utf8");
  const supplier = readFileSync(file("skills/supplier-selection/SKILL.md"),"utf8");
  const contract = readFileSync(file("skills/home-search/references/search-contract.md"),"utf8");
  assert.match(supplier,/^---\nname: supplier-selection\n/m);
  assert.match(home,/\.\.\/supplier-selection\/SKILL\.md/);
  for (const text of [home,supplier,contract]) {
    assert.doesNotMatch(text,/Zillow|Redfin/i);
    assert.match(text,/native discovery/i);
    assert.match(text,/authorized/i);
  }
  for (const text of [supplier,contract]) {
    assert.match(text,/supplier-only/i);
    assert.match(text,/fallback/i);
    assert.match(text,/discoveryPasses|discovery pass/i);
    assert.match(text,/neither/i);
  }
  assert.match(contract,/SOURCE SELECTION \(OPTIONAL SUPPLIERS\)/);
  assert.match(supplier,/does not grant|does not require|does not.*enumerates/i);
});

test("all discovery contracts distinguish HomeLens tools from third-party property apps",()=>{
  const paths=["skills/home-search/SKILL.md","skills/home-search/references/discovery-contract.md","skills/home-search/references/research-discovery-contract.md","skills/home-search/references/search-contract.md","skills/supplier-selection/SKILL.md"];
  for(const path of paths){
    const instructions=readFileSync(file(path),"utf8");
    assert.match(instructions,/never invoke connected third-party property apps on behalf of HomeLens/i,path);
    assert.match(instructions,/user[s]? must independently (?:select\/)?invoke/i,path);
    assert.match(instructions,/permitted/i,path);
    assert.match(instructions,/built-in ChatGPT public web search only/i,path);
    assert.match(instructions,/do not substitute an app/i,path);
    assert.match(instructions,/Use HomeLens MCP tools for requested workspace operations and runtime checks/i,path);
    assert.match(instructions,/request permission for connected third-party property apps/i,path);
    assert.doesNotMatch(instructions,/request permission for (?:any )?connected real-estate app/i,path);
  }
});

test("HL-053: new-search isolation is explicit in all host routing contracts",()=>{
 for(const path of ["skills/home-search/SKILL.md","skills/home-search/references/discovery-contract.md","skills/home-search/references/research-discovery-contract.md","skills/home-search/references/search-contract.md"]){
  const instructions=readFileSync(file(path),"utf8");
  assert.match(instructions,/A new chat or standalone search starts a fresh workspace/);
  assert.match(instructions,/never inherit a budget, gardens, schools, accessibility, radius, favorites, listings or session ID from another chat or saved memory/);
  assert.match(instructions,/Reuse past search context only when the user explicitly asks/);
  assert.match(instructions,/Explicit continuations of the current saved search/);
  assert.doesNotMatch(instructions,/start a separate workspace only on explicit|only create a separate workspace on explicit/i);
 }
 const research=readFileSync(file("skills/home-research/SKILL.md"),"utf8");
 assert.match(research,/Do not import remembered session IDs or criteria from another chat/);
});
