import test from "node:test";
import assert from "node:assert/strict";
import { assessClaim, assessDecision } from "../packages/domain/src/evidence.ts";

const source = (reference = "record-1") => ({ provider: "synthetic", reference, observedAt: "2026-12-16T00:00:00Z" });
const criterion = (id, importance = "must") => ({ id, userText: id, importance, target: "required" });
const observation = (id, polarity, strength = "direct", reference) => ({
  criterionId: id, polarity, strength, explanation: "Synthetic evidence", source: source(reference)
});

test("no observations means unknown, not verified", () => {
  assert.equal(assessClaim("sunset", []).status, "unknown");
  const result = assessDecision([criterion("sunset")], []);
  assert.equal(result.confirmed, false);
  assert.deepEqual(result.unknownMusts, ["sunset"]);
});
test("direct supported requirement is verified with provenance", () => {
  const item = observation("bedrooms", "supports");
  const result = assessDecision([criterion("bedrooms")], [item]);
  assert.equal(result.confirmed, true);
  assert.deepEqual(result.evidenceCoverage, { verified: 1, total: 1 });
  assert.deepEqual(result.evaluations[0].sources, [item]);
});
test("photo or geographic inference never becomes verification", () => {
  const result = assessDecision([criterion("sunset")], [observation("sunset", "supports", "inferred")]);
  assert.equal(result.confirmed, false);
  assert.equal(result.evaluations[0].status, "inferred");
  assert.deepEqual(result.unknownMusts, ["sunset"]);
});
test("opposing observations remain visible as conflicts", () => {
  const result = assessDecision([criterion("garage")], [
    observation("garage", "supports", "direct", "provider-a"),
    observation("garage", "refutes", "direct", "provider-b")
  ]);
  assert.equal(result.evaluations[0].status, "conflicting");
  assert.equal(result.evaluations[0].sources.length, 2);
  assert.deepEqual(result.disputedMusts, ["garage"]);
  assert.equal(result.knownMismatch, true);
});
test("direct refutation excludes confirmed even without supporting observation", () => {
  const result = assessDecision([criterion("baths")], [observation("baths", "refutes")]);
  assert.equal(result.confirmed, false);
  assert.equal(result.knownMismatch, true);
  assert.equal(result.evaluations[0].status, "contradicted");
});
test("preferred unknown does not fail confirmed musts", () => {
  const result = assessDecision([criterion("bedrooms"), criterion("view", "prefer")], [observation("bedrooms", "supports")]);
  assert.equal(result.confirmed, true);
  assert.equal(result.evaluations[1].status, "unknown");
});
test("bad provenance is rejected instead of marking verified", () => {
  assert.throws(() => assessClaim("bedrooms", [{ ...observation("bedrooms", "supports"), source: {provider:"synthetic",reference:"",observedAt:"bad"}}]), /Attributable/);
});
test("deterministic and input order stable without generated percentages", () => {
  const criteria = [criterion("b"), criterion("a")];
  const actual = assessDecision(criteria, [observation("a","supports"),observation("b","supports")]);
  assert.deepEqual(actual.evaluations.map(e=>e.criterionId), ["b","a"]);
  assert.equal("score" in actual, false);
});
