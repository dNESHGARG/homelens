import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("live app has no obsolete preview registration, handler, or dead CTA",()=>{
  const html=read("clients/chatgpt/index.html");
  const ui=read("clients/chatgpt/src.ts");
  const server=read("apps/mcp-server/src/server.ts");
  assert.match(html,/id="city"[^>]+placeholder="Enter a city or region"/);
  assert.doesNotMatch(html,/id="city"[^>]*\bvalue="/);
  assert.match(ui,/let search: SearchState = \{ transaction: "buy", city: "", criteria: \[\] \}/);
  assert.doesNotMatch(server,/preview_home_search|buildSearchPreview|previewInputSchema|provider-not-connected/);
  assert.doesNotMatch(ui,/preview_home_search/);
  assert.doesNotMatch(html,/id="submit"|No live source|No properties loaded/);
  assert.match(ui,/response.kind === "ranked-sourced-properties"/);
  assert.match(read("clients/chatgpt/styles.css"),/body:not\(\.workspace-ready\) \.shell\{display:none\}/);
});

test("No frozen benchmark properties are embedded in production MCP and UI files", () => {
  const production = [
    "apps/mcp-server/src/server.ts",
    "packages/application/src/sourced-evidence.ts",
    "clients/chatgpt/src.ts",
    "clients/chatgpt/index.html"
  ].map(read).join("\n");
  for (const specific of ["Harbord", "Girvin", "Terrabella", "1483917", "1832185", "1670922"]) {
    assert.equal(production.includes(specific), false, "Found test property in production: " + specific);
  }
});

test("Sourced evidence review never claims to inspect URLs or independently confirm availability", () => {
  const source = read("packages/application/src/sourced-evidence.ts");
  assert.match(source, /independentlyInspectedByHomeLens:\s*false/);
  assert.match(source, /listingAvailability:\s*"unknown"/);
  assert.match(source, /Caller-supplied observations/);
  assert.match(source, /sourceLedger/);
});
