import test from "node:test";
import assert from "node:assert/strict";
import { evaluatePropertyQuality } from "../packages/data/src/property-quality.ts";
import { ParallelPropertyRepository } from "../packages/data/src/parallel-property-repository.ts";
import { RentCastPropertyProvider } from "../packages/providers/src/rentcast-properties.ts";

const fetchedAt = "2026-12-16T10:00:00Z";
const source = { provider: "synthetic", recordId: "p1", observedAt: "2021-01-01T00:00:00Z" };
const evidence = value => ({ value, source });
const baseline = () => ({
  provider: "synthetic", sourceId: "p1", address: "123 Test St",
  city: "Oakland", state: "CA", availability: "unknown",
  bedrooms: evidence(3), bathrooms: evidence(2.5), squareFeet: evidence(2400)
});
const query = { city: "Oakland", state: "CA", limit: 4 };

test("fresh fetch is not a verified active listing or a provider update", () => {
  const { quality } = evaluatePropertyQuality(baseline(), fetchedAt);
  assert.equal(quality.fetchedAt, fetchedAt);
  assert.equal(quality.providerUpdatedAt, undefined);
  assert.equal(quality.lastVerifiedActiveAt, undefined);
  assert.equal(quality.availabilityConfidence, "unknown");
  assert.equal(quality.status, "partial");
});
test("unknown features remain unknown, never false or confirmed", () => {
  const { record, quality } = evaluatePropertyQuality(baseline(), fetchedAt);
  assert.equal(record.garageSpaces, undefined);
  assert.equal(record.viewDescription, undefined);
  assert.ok(quality.missingFields.includes("garageSpaces"));
  assert.ok(quality.missingFields.includes("viewDescription"));
});
test("bad optional evidence is removed and cannot contribute to ranking", () => {
  const input = { ...baseline(), garageSpaces: evidence(-3), squareFeet: evidence(-2),
    coordinates: { latitude: 181, longitude: -122 } };
  const { record, quality } = evaluatePropertyQuality(input, fetchedAt);
  assert.equal(record.garageSpaces, undefined);
  assert.equal(record.squareFeet, undefined);
  assert.equal(record.coordinates, undefined);
  assert.deepEqual(quality.invalidFields.sort(), ["coordinates", "garageSpaces", "squareFeet"]);
  assert.equal(quality.status, "partial");
});
test("bad source identity is quarantined", () => {
  const { quality } = evaluatePropertyQuality({ ...baseline(), sourceId: "" }, fetchedAt);
  assert.equal(quality.status, "quarantined");
});
test("address display text is sanitized without manufacturing feature evidence", () => {
  const { record } = evaluatePropertyQuality({
    ...baseline(), address: "<script>alert(1)</script> 123   Test St",
    viewDescription: evidence("<b>Bay</b>") }, fetchedAt);
  assert.doesNotMatch(record.address, /<|>/);
  assert.equal(record.viewDescription.value, "Bay");
});
test("source update timestamp is not fabricated from old observation", () => {
  const { quality } = evaluatePropertyQuality({
    ...baseline(), bedrooms: { value: 3, source: { ...source, observedAt: "2020-01-01" } }
  }, fetchedAt);
  assert.equal(quality.providerUpdatedAt, undefined);
});
test("parallel repository excludes invalid identities and retains same-address distinct units", async () => {
  const validA = baseline();
  const validB = { ...baseline(), provider: "other", sourceId: "unit-2" };
  const providers = [
    { id: "synthetic", search: async () => ({ provider: "synthetic", observedAt: fetchedAt,
      records: [validA, { ...validA, sourceId: "" }], warnings: [] }) },
    { id: "other", search: async () => ({ provider: "other", observedAt: fetchedAt,
      records: [validB], warnings: [] }) }
  ];
  const output = await new ParallelPropertyRepository(providers).search(query);
  assert.equal(output.records.length, 2);
  assert.equal(output.possibleDuplicates.length, 1);
  assert.ok(output.sources[0].warnings.some(w => w.includes("quarantined")));
  assert.equal(output.records[0].quality.availabilityConfidence, "unknown");
});
test("RentCast sanitizes recoverable records and rejects malformed individual entries", async () => {
  const provider = new RentCastPropertyProvider({ apiKey: "TEST_ONLY",
    budget: { reserve: async () => true }, clock: () => new Date(fetchedAt),
    fetcher: async () => new Response(JSON.stringify([
      { id: "good", formattedAddress: "123 Test St", city: "Oakland", state: "CA",
        bedrooms: -2, squareFootage: 2200, latitude: 300 },
      { id: "bad", formattedAddress: "123 Test St", city: "Oakland", state: "CA", bedrooms: "oops" },
      { id: "empty", formattedAddress: "123 Test St", city: "Oakland", state: "CA", bedrooms: null }
    ]), { status: 200 })
  });
  const page = await provider.search(query);
  assert.equal(page.records.length, 2);
  assert.equal(page.records[0].bedrooms, undefined);
  assert.equal(page.records[0].quality.availabilityConfidence, "unknown");
  assert.ok(page.warnings.some(w => w.includes("malformed")));
  assert.ok(page.warnings.some(w => w.includes("availability")));
});
