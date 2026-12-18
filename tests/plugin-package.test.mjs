import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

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
test("Core can install without MCP or cloud credentials", () => {
  assert.equal(existsSync(file("mcp.json")), false);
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
  assert.match(skill,/start_home_workspace/);
  assert.match(skill,/authorized public resources/);
  assert.match(skill,/Do not narrate local skill-file reads/);
  assert.match(server,/Never preface the answer with technical remarks/);
  assert.match(server,/registerAppTool\(server, "start_home_workspace"/);
  assert.doesNotMatch(server,/registerAppTool\(server, "preview_home_search"/);
});

test("host discovery instructions distinguish broad, targeted and complementary retrieval from evaluation and reconciliation",()=>{
  const skill=readFileSync(file("skills/home-search/SKILL.md"),"utf8");
  const server=readFileSync(new URL("../apps/mcp-server/src/server.ts",import.meta.url),"utf8");
  for(const text of [skill,server]){
    assert.match(text,/broad/i); assert.match(text,/targeted/i); assert.match(text,/complementary/i);
    assert.match(text,/discoveryPasses/); assert.match(text,/unaccounted/);
    assert.match(text,/WORKSPACE_UNAVAILABLE/); assert.match(text,/combinedBedrooms/);
  }
});
