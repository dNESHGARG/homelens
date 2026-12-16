import test from "node:test";
import assert from "node:assert/strict";
import { buildPropertyDecision, propertyDecisionInputSchema } from "../apps/mcp-server/src/server.ts";

const observedAt = "2026-12-15T00:00:00.000Z";
const payload = () => ({
  property: {
    provider: "authorized-fixture", sourceId: "p-42", address: "123 Example St",
    city: "Oakland", state: "CA", availability: "unknown",
    bedrooms: { value: 3, source: { provider: "authorized-fixture", recordId: "p-42", observedAt } }
  },
  fetchedAt: "2026-12-16T00:00:00.000Z",
  criteria: [
    { id: "beds", userText: "At least 3 bedrooms", target: "3",
      importance: "must", field: "bedrooms", comparison: "at-least", threshold: 3 },
    { id: "garage", userText: "Two-car garage", target: "2",
      importance: "must", field: "garageSpaces", comparison: "at-least", threshold: 2 }
  ]
});
test("MCP handoff produces sourced per-criterion assessment without claiming active listing", () => {
  const result = buildPropertyDecision(payload());
  assert.equal(result.structuredContent.classification, "needs-verification");
  assert.equal(result.structuredContent.availability, "unknown");
  assert.equal(result.structuredContent.criteria[0].status, "verified");
  assert.equal(result.structuredContent.criteria[1].status, "unknown");
  assert.match(result.content[0].text, /authorized-fixture\/p-42 observed/);
  assert.match(result.content[0].text, /garageSpaces is not reported/);
  assert.match(result.content[0].text, /availability remains unknown/);
});
test("MCP explicit handoff cannot submit unsourced facts", () => {
  const untrusted = payload();
  untrusted.property.bedrooms.source.recordId = "";
  assert.equal(propertyDecisionInputSchema.safeParse(untrusted).success, false);
});
test("MCP handoff requires unique IDs and valid comparison threshold", () => {
  const duplicate = payload();
  duplicate.criteria.push({ ...duplicate.criteria[0] });
  assert.equal(propertyDecisionInputSchema.safeParse(duplicate).success, false);
  const invalid = payload();
  invalid.criteria[0].threshold = -10;
  assert.equal(propertyDecisionInputSchema.safeParse(invalid).success, false);
});
test("MCP property records do not accept inferred active listing status", () => {
  const input = payload();
  input.property.availability = "active";
  assert.equal(propertyDecisionInputSchema.safeParse(input).success, false);
});
