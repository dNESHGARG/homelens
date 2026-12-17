import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("Enhanced preview does not prefill location or manufacture property inventory", () => {
  const html = read("clients/chatgpt/index.html");
  const ui = read("clients/chatgpt/src.ts");
  const server = read("apps/mcp-server/src/server.ts");
  assert.match(html, /id="city"[^>]+placeholder="Enter a city or region"/);
  assert.doesNotMatch(html, /id="city"[^>]*\bvalue="/);
  assert.match(ui, /city: ""\s*,\s*criteria: cloneDefaults\(\)/);
  assert.match(ui, /const defaults: Criterion\[\] = \[\]/);
  assert.match(server, /listings:\s*\[\]/);
  assert.match(server, /dataStatus:\s*"provider-not-connected"/);
  assert.match(server, /This is a preview only, not a live listing search/);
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
