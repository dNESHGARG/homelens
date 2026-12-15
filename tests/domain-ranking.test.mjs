import test from "node:test";
import assert from "node:assert/strict";
import { classifyListing } from "../packages/ranking/src/index.ts";

const base = {
  id: "fixture-1",
  property: { id: "home-1", address: "1 Example Street", city: "Oakland", state: "CA", bedrooms: 3, squareFeet: 2000 },
  transaction: "buy", status: "active", priceUsd: 800000, pricePeriod: "one-time",
  source: { provider: "synthetic", externalId: "fixture-1", observedAt: "2026-12-15T00:00:00Z" }
};
const criteria = { transaction: "buy", required: [
  { key: "minBedrooms", minimum: 3 },
  { key: "minSquareFeet", minimum: 1800 }
] };

test("qualifying active sale is exact", () => assert.equal(classifyListing(base, criteria).group, "exact"));
test("sold listing is never an active near match", () => assert.equal(classifyListing({ ...base, status: "sold" }, criteria).group, "excluded"));
test("wrong transaction excluded", () => assert.equal(classifyListing({ ...base, transaction: "rent", pricePeriod: "month" }, criteria).group, "excluded"));
test("rental price period must be monthly", () => assert.equal(classifyListing({ ...base, transaction: "rent" }, { transaction: "rent", required: [] }).group, "excluded"));
test("known requirement miss labeled near", () => assert.equal(classifyListing({ ...base, property: { ...base.property, bedrooms: 2 } }, criteria).group, "near"));
test("missing bedroom value needs verification", () => {
  const { bedrooms, ...property } = base.property;
  const result = classifyListing({ ...base, property }, criteria);
  assert.equal(result.group, "needs-verification");
  assert.equal(result.evaluations[0].state, "unknown");
});
test("non-finite price is excluded", () => assert.equal(classifyListing({ ...base, priceUsd: Number.NaN }, criteria).group, "excluded"));
