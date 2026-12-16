import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePropertyDecision } from "../packages/application/src/property-decision.ts";

const time = "2026-12-16T08:00:00Z";
const evidence = value => ({ value, source: { provider: "fixture", recordId: "P1", observedAt: "2026-12-15T00:00:00Z" } });
const record = () => ({ provider: "fixture", sourceId: "P1", address: "123 Example St", city: "Oakland", state: "CA", availability: "unknown", bedrooms: evidence(3), bathrooms: evidence(2), squareFeet: evidence(2200) });
const criterion = (id, field, threshold, importance = "must") => ({ id, userText: id, target: String(threshold), importance, field, comparison: "at-least", threshold });

test("confirmed property attributes never imply available-for-sale status", () => {
  const result = evaluatePropertyDecision(record(), [criterion("beds", "bedrooms", 3)], time);
  assert.equal(result.classification, "confirmed-property-fit");
  assert.equal(result.availability, "unknown");
  assert.equal(result.criteria[0].status, "verified");
  assert.equal(result.criteria[0].evidence[0].source.provider, "fixture");
  assert.equal(result.criteria[0].evidence[0].source.observedAt, "2026-12-15T00:00:00Z");
});
test("known unmet requirements stay mismatches", () => {
  const result = evaluatePropertyDecision(record(), [criterion("baths", "bathrooms", 3)], time);
  assert.equal(result.classification, "known-mismatch");
  assert.equal(result.criteria[0].actual, 2);
  assert.equal(result.criteria[0].status, "contradicted");
});
test("missing garage cannot satisfy a required garage", () => {
  const result = evaluatePropertyDecision(record(), [criterion("garage", "garageSpaces", 2)], time);
  assert.equal(result.classification, "needs-verification");
  assert.deepEqual(result.assessment.unknownMusts, ["garage"]);
  assert.equal(result.criteria[0].evidence.length, 0);
});
test("view and availability remain unverified even with a provider description", () => {
  const item = { ...record(), viewDescription: evidence("Bay sunset") };
  const criteria = [
    { id: "view", userText: "Bay sunset", target: "view", importance: "must", field: "viewDescription", comparison: "requires-verification" },
    { id: "active", userText: "On market", target: "active", importance: "must", field: "availability", comparison: "requires-verification" }
  ];
  const result = evaluatePropertyDecision(item, criteria, time);
  assert.equal(result.classification, "needs-verification");
  assert.deepEqual(result.assessment.unknownMusts, ["view", "active"]);
});
test("invalid numerical evidence cannot turn into a match", () => {
  const input = { ...record(), garageSpaces: evidence(-3) };
  const result = evaluatePropertyDecision(input, [criterion("garage", "garageSpaces", 2)], time);
  assert.equal(result.criteria[0].status, "unknown");
  assert.ok(result.dataWarnings.some(w => w.includes("garageSpaces")));
});
test("known parcel conflict prevents confirmed fit", () => {
  const input = { ...record(), quality: { status: "partial", availabilityConfidence: "unknown", fetchedAt: time,
    invalidFields: [], missingFields: [], conflicts: ["Conflicting bedrooms observations for same parcel"] } };
  const result = evaluatePropertyDecision(input, [criterion("beds", "bedrooms", 3)], time);
  assert.equal(result.classification, "needs-verification");
  assert.deepEqual(result.assessment.disputedMusts, ["beds"]);
  assert.equal(result.criteria[0].status, "conflicting");
});
test("invalid critical identity excludes property from selection", () => {
  const result = evaluatePropertyDecision({ ...record(), address: "" }, [criterion("beds", "bedrooms", 3)], time);
  assert.equal(result.classification, "excluded");
  assert.equal(result.assessment.confirmed, false);
});
test("preferred unknown does not invalidate confirmed hard requirements", () => {
  const result = evaluatePropertyDecision(record(), [
    criterion("beds", "bedrooms", 3), criterion("garage", "garageSpaces", 2, "prefer")
  ], time);
  assert.equal(result.classification, "confirmed-property-fit");
  assert.equal(result.criteria[1].status, "unknown");
});
test("unattributed observations are never promoted to verified", () => {
  const input = { ...record(), bedrooms: {value: 3, source: {provider: "fixture", recordId:"", observedAt:time}} };
  const result = evaluatePropertyDecision(input, [criterion("beds", "bedrooms", 3)], time);
  assert.equal(result.classification, "needs-verification");
  assert.equal(result.criteria[0].status, "unknown");
});
test("duplicate criterion IDs and missing fetch dates fail closed", () => {
  const c = criterion("beds", "bedrooms", 3);
  assert.throws(() => evaluatePropertyDecision(record(), [c,c], time), /Duplicate criterion ID/);
  assert.throws(() => evaluatePropertyDecision(record(), [c]), /fetchedAt/);
});
