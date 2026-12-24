import test from "node:test";
import assert from "node:assert/strict";
import { buildSourcedEvidenceReview, sourcedEvidenceInputSchema } from "../packages/application/src/sourced-evidence.ts";

const observedAt = "2026-12-15T18:00:00.000Z";
const reviewedAt = "2026-12-16T19:00:00.000Z";
const criteria = [
  { id:"beds",userText:"At least three bedrooms",target:"3+",importance:"must",
    field:"bedrooms",comparison:"at-least",threshold:3 },
  { id:"garage",userText:"Two-car garage",target:"2+",importance:"must",
    field:"garageSpaces",comparison:"at-least",threshold:2 },
  { id:"view",userText:"Bay Bridge visible",target:"Bay Bridge",importance:"must",
    field:"viewDescription",comparison:"requires-verification" }
];
const property = (id, bedrooms, withGarage=false) => ({
  address: id + " Example Street",city:"Oakland",state:"CA",
  source:{url:"https://example.org/real-estate/" + id,publisher:"Example Registry",
    recordId:id,observedAt},
  bedrooms,
  ...(withGarage ? { garageSpaces:2 } : {}),
  viewClaim:"Listing text says Bay views"
});
const input = () => ({properties:[property("A",3),property("B",4,true)],criteria,reviewedAt});

test("structured source-linked review uses supplied evidence and does not imply live listing availability", () => {
  const result = buildSourcedEvidenceReview(input());
  assert.equal(result.structuredContent.kind,"sourced-property-review");
  assert.equal(result.structuredContent.listingAvailability,"unknown");
  assert.equal(result.structuredContent.properties.length,2);
  assert.equal(result.structuredContent.rows[0].findings[0].status,"verified");
  assert.equal(result.structuredContent.rows[1].findings[0].status,"unknown");
  assert.equal(result.structuredContent.rows[1].findings[1].status,"verified");
  assert.equal(result.structuredContent.rows[2].findings[0].status,"unknown");
  assert.equal(result.structuredContent.rows[2].findings[1].status,"unknown");
  assert.equal(result.structuredContent.sourceLedger[0].url,"https://example.org/real-estate/A");
  assert.equal(result.structuredContent.sourceLedger[0].independentlyInspectedByHomeLens,false);
  assert.equal(result.structuredContent.comparison.recommendation,"insufficient-evidence");
  assert.match(result.content[0].text,/did not retrieve these URLs or inspect photographs/i);
});
test("single source-linked property returns an assessment without fake comparison", () => {
  const value = input();
  value.properties = [value.properties[0]];
  const result = buildSourcedEvidenceReview(value);
  assert.equal(result.structuredContent.properties.length,1);
  assert.equal("comparison" in result.structuredContent,false);
});
test("rejects non-HTTPS links, repeated source IDs, invalid fields and timestamps", () => {
  const badUrl=input();badUrl.properties[0].source.url="http://example.org/home/A";
  assert.equal(sourcedEvidenceInputSchema.safeParse(badUrl).success,false);
  const duplicate=input();duplicate.properties[1].source.recordId="A";
  assert.equal(sourcedEvidenceInputSchema.safeParse(duplicate).success,false);
  const invalidTime=input();invalidTime.properties[0].source.observedAt="yesterday";
  assert.equal(sourcedEvidenceInputSchema.safeParse(invalidTime).success,false);
  const invalidNumber=input();invalidNumber.properties[1].bedrooms=-1;
  assert.equal(sourcedEvidenceInputSchema.safeParse(invalidNumber).success,false);
  const noSources=input();noSources.properties[0].source.publisher="";
  assert.equal(sourcedEvidenceInputSchema.safeParse(noSources).success,false);
});
test("contradicting numeric source claim remains explicit, not a near-match invention", () => {
  const value=input();value.properties[0].bedrooms=2;
  const result=buildSourcedEvidenceReview(value);
  assert.equal(result.structuredContent.rows[0].findings[0].status,"contradicted");
  assert.equal(result.structuredContent.properties[0].classification,"known-mismatch");
});
