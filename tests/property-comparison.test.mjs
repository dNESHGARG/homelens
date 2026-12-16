import test from "node:test";
import assert from "node:assert/strict";
import { compareProperties } from "../packages/application/src/property-comparison.ts";
import { buildPropertyComparison, propertyComparisonInputSchema } from "../apps/mcp-server/src/server.ts";

const fetchedAt = "2026-12-16T12:00:00.000Z";
const observedAt = "2026-12-15T08:00:00.000Z";
const observation = (value, id) => ({value, source:{provider:"fixture",recordId:id,observedAt}});
const record = (id, beds, baths, garage) => ({
  provider:"fixture",sourceId:id,address:id+" Sample St",city:"Oakland",state:"CA",availability:"unknown",
  ...(beds === undefined ? {} : {bedrooms:observation(beds,id)}),
  ...(baths === undefined ? {} : {bathrooms:observation(baths,id)}),
  ...(garage === undefined ? {} : {garageSpaces:observation(garage,id)})
});
const numeric = (id, field, threshold, importance="must") =>
  ({id,userText:id,target:String(threshold),importance,field,comparison:"at-least",threshold});
const criteria = [numeric("beds","bedrooms",3),numeric("baths","bathrooms",3),numeric("garage","garageSpaces",2,"prefer")];
const candidates = (...records) => records.map(record => ({record,fetchedAt}));

test("two homes are assessed with the same criteria and preserve source provenance", () => {
  const result=compareProperties(candidates(record("A",3,2,2),record("B",4,3)),criteria);
  assert.equal(result.properties.length,2);
  assert.deepEqual(result.rows.map(row=>row.criterion.id),["beds","baths","garage"]);
  assert.deepEqual(result.rows[1].cells.map(cell=>cell.status),["contradicted","verified"]);
  assert.equal(result.rows[0].cells[0].sourceReferences[0].reference,"A");
  assert.equal(result.properties[1].availability,"unknown");
  assert.equal(result.recommendation,"insufficient-evidence");
});
test("different levels of evidence never imply a top-ranked or market-best home", () => {
  const result=compareProperties(candidates(record("A",3,3,2),record("B",3,3)),criteria);
  assert.equal(result.summaries[0].verifiedPreferences,1);
  assert.equal(result.summaries[1].missingPreferences,1);
  assert.ok(!("bestProperty" in result));
  assert.match(result.disclosure,/not a complete market search/i);
});
test("a known miss is not hidden by incomplete evidence on another home", () => {
  const result=compareProperties(candidates(record("A",3,2),record("B",3)),criteria);
  assert.equal(result.summaries[0].contradictedMusts,1);
  assert.equal(result.summaries[1].unknownMusts,1);
  assert.equal(result.rows[1].cells[1].status,"unknown");
});
test("conflicts and exclusions remain visible side by side", () => {
  const disputed={...record("A",3,3),quality:{status:"partial",availabilityConfidence:"unknown",
    fetchedAt,invalidFields:[],missingFields:[],conflicts:["Conflicting bedrooms observations for same parcel"]}};
  const excluded={...record("B",3,3),address:""};
  const result=compareProperties(candidates(disputed,excluded),criteria);
  assert.equal(result.rows[0].cells[0].status,"conflicting");
  assert.equal(result.summaries[0].conflictingMusts,1);
  assert.equal(result.summaries[1].excluded,true);
  assert.equal(result.properties[1].classification,"excluded");
});
test("input ordering is preserved; duplicate identities and cardinalities rejected", () => {
  const a=record("A",3,3), b=record("B",3,3);
  assert.deepEqual(compareProperties(candidates(b,a),criteria).properties.map(p=>p.property.sourceId),["B","A"]);
  assert.throws(()=>compareProperties(candidates(a),criteria),/2 or 3/);
  assert.throws(()=>compareProperties(candidates(a,a),criteria),/distinct/);
  assert.throws(()=>compareProperties(candidates(a,b,record("C",3,3),record("D",3,3)),criteria),/2 or 3/);
  assert.throws(()=>compareProperties(candidates(a,b),[criteria[0],criteria[0]]),/Duplicate criterion/);
});
test("MCP structured comparison uses explicit supplied records and rejects fabricated active status", () => {
  const input={
    candidates:[record("A",3,2),record("B",4,3)].map(property=>({property,fetchedAt})),
    criteria
  };
  const response=buildPropertyComparison(input);
  assert.equal(response.structuredContent.kind,"property-comparison");
  assert.equal(response.structuredContent.rows[1].cells[0].status,"contradicted");
  assert.match(response.content[0].text,/availability is unknown/);
  assert.match(response.content[0].text,/fixture\/A observed/);
  assert.equal(propertyComparisonInputSchema.safeParse(input).success,true);
  const invalid=structuredClone(input);
  invalid.candidates[0].property.availability="active";
  assert.equal(propertyComparisonInputSchema.safeParse(invalid).success,false);
});
test("MCP input rejects repeated IDs, invalid fetch time and non-finite values", () => {
  const input={candidates:[record("A",3,3),record("B",3,3)].map(property=>({property,fetchedAt})),criteria};
  const duplicate=structuredClone(input);duplicate.candidates[1].property.sourceId="A";
  assert.equal(propertyComparisonInputSchema.safeParse(duplicate).success,false);
  const time=structuredClone(input);time.candidates[1].fetchedAt="tomorrow";
  assert.equal(propertyComparisonInputSchema.safeParse(time).success,false);
  const invalid=structuredClone(input);invalid.criteria[0].threshold=Infinity;
  assert.equal(propertyComparisonInputSchema.safeParse(invalid).success,false);
});
