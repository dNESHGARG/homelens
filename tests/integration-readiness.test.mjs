import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
test("Unified HomeLens is available through repo local marketplace", () => {
  const m = JSON.parse(read("../.agents/plugins/marketplace.json"));
  assert.equal(m.name, "homelens-local");
  assert.equal(m.plugins[0].name, "homelens");
  assert.equal(m.plugins[0].source.path, "./plugins/homelens");
  assert.equal(m.plugins[0].policy.installation, "AVAILABLE");
});
test("live HomeLens tool registry cannot route normal searches to a criteria-only preview",()=>{
  const server=read("../apps/mcp-server/src/server.ts");
  const widget=read("../clients/chatgpt/src.ts");
  const html=read("../clients/chatgpt/index.html");
  assert.match(server,/server\.registerTool\("submit_home_search"/);
  assert.match(server,/server\.registerTool\("refine_home_workspace"/);
  assert.match(server,/registerAppTool\(server, "show_home_workspace"/);
  assert.match(server,/registerAppResource\(server, WIDGET_URI/);
  assert.doesNotMatch(server,/preview_home_search|buildSearchPreview|previewInputSchema|provider-not-connected/);
  assert.doesNotMatch(widget,/preview_home_search|callServerTool\(\{ name: "preview_home_search"/);
  assert.doesNotMatch(html,/Review my search|This preview does not search live listings|No live source/);
  assert.match(widget,/response.kind === "ranked-sourced-properties"/);
  assert.match(widget,/renderRanking\(\)/);
});


test("workspace routing distinguishes initial search, silent edits and explicitly opened widgets",()=>{
  const server=read("../apps/mcp-server/src/server.ts");
  const skill=read("../plugins/homelens/skills/home-search/SKILL.md");
  assert.match(read("../plugins/homelens/skills/home-search/references/search-contract.md"),/INITIAL SEARCH ONLY/);
  assert.match(server,/set-numeric-threshold/);
  assert.match(server,/restore-original-criteria/);
  assert.match(server,/Never restart the search for a threshold, priority or restore request/);
  assert.match(skill,/Never call `submit_home_search` for these follow-ups/);
  assert.match(skill,/Use `show_home_workspace` automatically after ordinary initial discovery, or when the user explicitly asks to reopen/);
});
