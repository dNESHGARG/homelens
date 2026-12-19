import test from "node:test";
import assert from "node:assert/strict";
import { buildRankedSourcedProperties, sourcedRankingInputSchema } from "../packages/application/src/sourced-evidence.ts";

const observedAt = "2026-12-16T18:00:00.000Z";
const reviewedAt = "2026-12-17T18:00:00.000Z";
const source = id => ({
  url: "https://example.org/property/" + id,
  publisher: "Illustrative Registry",
  recordId: id,
  observedAt
});
const property = (id, bedrooms, garageSpaces, squareFeet) => ({
  address: id + " Example St",
  city: "Sacramento",
  state: "CA",
  source: source(id),
  bedrooms,
  ...(garageSpaces === undefined ? {} : { garageSpaces }),
  squareFeet
});
const numeric = (id, field, threshold, importance, weight) => ({
  id, userText: id, target: String(threshold), importance, field,
  comparison: "at-least", threshold,
  ...(weight === undefined ? {} : {weight})
});
const input = () => ({
  reviewedAt,
  properties: [
    property("A", 3, 2, 2200),
    property("B", 3, 1, 2600),
    property("C", 3, undefined, 2000),
    property("D", 4, 2, 2100)
  ],
  criteria: [
    numeric("beds", "bedrooms", 3, "must"),
    numeric("garage", "garageSpaces", 2, "must"),
    numeric("space", "squareFeet", 2300, "prefer", 3)
  ]
});

test("hard mismatch never outranks eligible homes despite higher preference fit", () => {
  const result = buildRankedSourcedProperties(input()).structuredContent;
  assert.equal(result.kind, "ranked-sourced-properties");
  assert.deepEqual(result.results.map(x => x.decision.property.address),
    ["A Example St", "D Example St", "C Example St", "B Example St"]);
  assert.deepEqual(result.results.map(x => x.eligibility),
    ["eligible","eligible","needs-verification","known-mismatch"]);
  assert.equal(result.results[3].preferenceFit.percent, 100);
  assert.equal(result.results[0].preferenceFit.percent, 0);
  assert.equal(result.listingAvailability, "unknown");
});

test("re-ranking from updated priorities leaves property observations unchanged", () => {
  const before = input();
  const original = structuredClone(before.properties);
  const first = buildRankedSourcedProperties(before).structuredContent;
  const modified = { ...before, criteria: before.criteria.map(c =>
    c.id === "garage" ? {...c, importance: "prefer", weight: 3} : c) };
  const second = buildRankedSourcedProperties(modified).structuredContent;
  assert.deepEqual(before.properties, original);
  assert.deepEqual(modified.properties, original);
  assert.equal(first.results.find(x => x.decision.property.address === "B Example St").eligibility, "known-mismatch");
  assert.equal(second.results.find(x => x.decision.property.address === "B Example St").eligibility, "eligible");
  assert.equal(second.results.find(x => x.decision.property.address === "B Example St").preferenceFit.percent, 50);
});

test("unknown preferred requirements receive no credit, and report unresolved weight", () => {
  const value = input();
  value.criteria = [
    numeric("beds","bedrooms",3,"must"),
    numeric("garage","garageSpaces",2,"prefer",2),
    numeric("space","squareFeet",2300,"prefer",1)
  ];
  const result = buildRankedSourcedProperties(value).structuredContent;
  const c = result.results.find(x => x.decision.property.address === "C Example St");
  assert.equal(c.preferenceFit.supportedWeight,0);
  assert.equal(c.preferenceFit.unresolvedWeight,2);
  assert.equal(c.preferenceFit.possibleWeight,3);
});

test("no preferences returns null rather than a manufactured perfect score", () => {
  const value = input();
  value.criteria = value.criteria.filter(c => c.importance === "must");
  const result = buildRankedSourcedProperties(value).structuredContent;
  assert.ok(result.results.every(x => x.preferenceFit.percent === null));
});

test("open criteria don't affect eligibility or preference scoring", () => {
  const value = input();
  value.criteria = [numeric("beds","bedrooms",3,"must"), numeric("garage","garageSpaces",2,"open")];
  const result = buildRankedSourcedProperties(value).structuredContent;
  assert.ok(result.results.every(x => x.eligibility === "eligible"));
  assert.ok(result.results.every(x => x.preferenceFit.percent === null));
});

test("source links and observation timestamps are retained, never independently verified", () => {
  const result = buildRankedSourcedProperties(input()).structuredContent;
  const source = result.results[0].source;
  assert.match(source.url,/^https:\/\//);
  assert.equal(source.observedAt,observedAt);
  assert.equal(source.independentlyInspectedByHomeLens,false);
});

test("malformed identity, URL, weights, and duplicate source IDs are rejected", () => {
  const badWeight = input();
  badWeight.criteria[2].weight = 101;
  assert.equal(sourcedRankingInputSchema.safeParse(badWeight).success,false);
  const badURL = input();
  badURL.properties[1].source.url = "http://example.org/property/B";
  assert.equal(sourcedRankingInputSchema.safeParse(badURL).success,false);
  const duplicate = input();
  duplicate.properties[1].source.recordId = "A";
  assert.equal(sourcedRankingInputSchema.safeParse(duplicate).success,false);
  const negative = input();
  negative.properties[0].garageSpaces = -1;
  assert.equal(sourcedRankingInputSchema.safeParse(negative).success,false);
});

test("optional property photos require explicit authorized display and HTTPS provenance", () => {
  const candidate = input();
  candidate.properties[0].photo = {
    url: "https://images.example.org/authorized-home.jpg",
    sourceUrl: "https://example.org/property/A",
    attribution: "Licensed property media",
    displayAuthorized: true
  };
  const ranked = buildRankedSourcedProperties(candidate).structuredContent;
  assert.deepEqual(ranked.properties[0].photo, candidate.properties[0].photo);
  const withoutPermission = structuredClone(candidate);
  delete withoutPermission.properties[0].photo.displayAuthorized;
  assert.equal(sourcedRankingInputSchema.safeParse(withoutPermission).success, false);
  const insecure = structuredClone(candidate);
  insecure.properties[0].photo.url = "http://images.example.org/home.jpg";
  assert.equal(sourcedRankingInputSchema.safeParse(insecure).success, false);
  const noAttribution = structuredClone(candidate);
  noAttribution.properties[0].photo.attribution = "";
  assert.equal(sourcedRankingInputSchema.safeParse(noAttribution).success, false);
  const noPhoto = input();
  assert.equal(sourcedRankingInputSchema.safeParse(noPhoto).success, true);
});

test("HL-013 prioritizes source-reported active opportunity within identical physical/preference fit",()=>{
  const x=input();
  x.properties=x.properties.slice(0,2).map(p=>({...p,garageSpaces:2,squareFeet:2400}));
  x.criteria=[numeric("beds","bedrooms",3,"must"),numeric("garage","garageSpaces",2,"prefer")];
  const active={...x.properties[1],dossier:{claims:[{
    key:"listingStatus",label:"Listing status",value:"For sale",category:"market",
    source:x.properties[1].source
  }]}};
  const sold={...x.properties[0],dossier:{claims:[{
    key:"listingStatus",label:"Listing status",value:"Sold",category:"market",
    source:x.properties[0].source
  }]}};
  x.properties=[sold,active];
  const y=buildRankedSourcedProperties(x).structuredContent;
  assert.deepEqual(y.results.map(r=>r.decision.property.sourceId),["B","A"]);
  assert.deepEqual(y.results.map(r=>r.eligibility),["eligible","eligible"]);
  assert.equal(y.results[0].opportunity.status,"sale-reported");
  assert.equal(y.results[0].opportunity.qualifier,"source-reported");
  assert.equal(y.results[1].opportunity.status,"sold");
  assert.equal(y.properties.length,2);
});
test("HL-013 source-reported listing signals do not change physical eligibility or suppress off-market records",()=>{
  const x=input();
  x.criteria=[numeric("beds","bedrooms",3,"must"),numeric("space","squareFeet",2300,"must")];
  x.properties=x.properties.slice(0,2).map((p,i)=>({...p,
    dossier:{claims:[{key:"listingStatus",label:"Listing status",category:"market",
      value:i?"For sale":"Off market",source:p.source}]}}));
  const y=buildRankedSourcedProperties(x).structuredContent;
  assert.deepEqual(y.results.map(r=>r.decision.property.sourceId),["B","A"]);
  assert.equal(y.results[0].eligibility,"eligible");
  assert.equal(y.results[1].eligibility,"known-mismatch");
  assert.equal(y.results[1].opportunity.status,"off-market");
  assert.equal(y.results.length,2);
});
test("HL-013 contradictory source-reported statuses remain conflicting, never confirmed active",()=>{
  const x=input();
  x.properties=[{...x.properties[0],dossier:{claims:[
    {key:"listingStatus",label:"Listing status",value:"For sale",category:"market",source:source("A")},
    {key:"listingStatus",label:"Listing status",value:"Sold",category:"market",
      source:{...source("A"),publisher:"Second source",recordId:"A2"}}
  ]}}];
  const y=buildRankedSourcedProperties(x).structuredContent;
  assert.equal(y.results[0].opportunity.status,"conflicting");
  assert.equal(y.results[0].opportunity.actionable,false);
  assert.equal(y.results[0].opportunity.sourceUrl!==null,true);
  assert.deepEqual(y.properties[0].dossier.claims,x.properties[0].dossier.claims.map(claim => ({ ...claim, qualifier: "reported" })));
});
test("HL-013 older reported sale does not outrank a more recent equally fitting one",()=>{
  const x=input();
  x.properties=x.properties.slice(0,2).map((p,i)=>({...p,garageSpaces:2,squareFeet:2400,
    dossier:{claims:[{key:"listingStatus",label:"Listing status",value:"For sale",
      category:"market",source:{...p.source,
        observedAt:i?reviewedAt:"2025-10-01T09:00:00.000Z"}}]}}));
  x.criteria=[numeric("garage","garageSpaces",2,"prefer")];
  const y=buildRankedSourcedProperties(x).structuredContent;
  assert.deepEqual(y.results.map(r=>r.decision.property.sourceId),["B","A"]);
  assert.equal(y.results[0].opportunity.ageDays,0);
});

test("HL-013 honors generic source reported active and sold status without assuming live availability",()=>{
  const x=input();
  x.properties=x.properties.slice(0,2).map((p,i)=>({
    ...p,garageSpaces:2,squareFeet:2400,
    dossier:{claims:[{
      key:"listingStatus",label:"Listing status",
      value:i?"Active":"Sold July 2024",
      category:"other",source:p.source
    }]}
  }));
  x.criteria=[numeric("beds","bedrooms",3,"must"),
    numeric("garage","garageSpaces",2,"prefer")];
  const y=buildRankedSourcedProperties(x).structuredContent;
  assert.equal(y.results[0].decision.property.sourceId,"B");
  assert.equal(y.results[0].opportunity.status,"active-reported");
  assert.equal(y.results[0].opportunity.actionable,false);
  assert.equal(y.results[1].opportunity.status,"sold");
  assert.equal(y.listingAvailability,"unknown");
  assert.equal(y.properties.length,2);
});


test("HL-028 exact Sold for status report is nonactionable, not an asking price or unknown status",()=>{
 const x=input();
 x.properties=x.properties.slice(0,1).map(p=>({...p,dossier:{claims:[{
   key:"listingStatus",label:"Listing status",value:"Sold for",category:"market",qualifier:"reported",source:p.source
 }]}}));
 const y=buildRankedSourcedProperties(x).structuredContent;
 assert.equal(y.results[0].opportunity.status,"sold");
 assert.equal(y.results[0].opportunity.actionable,false);
 assert.equal(y.listingAvailability,"unknown");
 x.properties[0].dossier.claims[0].qualifier="historical";
 assert.equal(buildRankedSourcedProperties(x).structuredContent.results[0].opportunity.status,"unknown");
});
