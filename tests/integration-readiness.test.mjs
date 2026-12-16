import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
test("HomeLens Core is available through repo local marketplace", () => {
  const m = JSON.parse(read("../.agents/plugins/marketplace.json"));
  assert.equal(m.name, "homelens-local");
  assert.equal(m.plugins[0].name, "homelens");
  assert.equal(m.plugins[0].source.path, "./plugins/homelens");
  assert.equal(m.plugins[0].policy.installation, "AVAILABLE");
});
test("MCP preview accepts all widget criteria and returns the same items", () => {
  const server = read("../apps/mcp-server/src/server.ts");
  const widget = read("../clients/chatgpt/src.ts");
  assert.match(server, /criteria: z\.array\(previewCriterionSchema\)/);
  assert.match(server, /criteria: data\.criteria/);
  assert.match(server, /sourceSupport: z\.literal\("unknown"\)/);
  assert.match(widget, /criteria: search\.criteria\.map/);
  assert.match(widget, /Array\.isArray\(response\.criteria\.criteria\)/);
});
test("preview is not a fabricated property search", () => {
  const server = read("../apps/mcp-server/src/server.ts");
  assert.match(server, /listings: \[\]/);
  assert.match(server, /provider-not-connected/);
  assert.doesNotMatch(server, /api\.rentcast\.io|RENTCAST_API_KEY/);
});
