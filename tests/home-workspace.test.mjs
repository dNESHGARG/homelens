import test from "node:test";
import assert from "node:assert/strict";
import { startHomeWorkspace, getHomeWorkspace, refineHomeWorkspace } from "../packages/application/src/home-workspace.ts";

const timestamp = "2026-12-17T19:00:00.000Z";
const property = (id, squareFeet, bathrooms) => ({
  address: id + " Example Avenue", city: "Oakland", state: "CA",
  source: { url: "https://example.org/property/" + id, publisher: "Source registry",
    recordId: id, observedAt: timestamp },
  bedrooms: 3, garageSpaces: 2, squareFeet,
  ...(bathrooms === undefined ? {} : { bathrooms })
});
const numeric = (id, field, threshold, importance) => ({
  id, userText: id, target: String(threshold), field, threshold,
  comparison: "at-least", importance
});
const original = () => ({
  properties: [property("Harbor", 3049, 3), property("Girvin", 2571, 4), property("Terra", 1594)],
  criteria: [
    numeric("bedrooms", "bedrooms", 3, "must"),
    numeric("bathrooms", "bathrooms", 3, "must"),
    numeric("area", "squareFeet", 2000, "must"),
    numeric("garage", "garageSpaces", 2, "prefer")
  ],
  reviewedAt: timestamp
});
function revise(session, operations) {
  return refineHomeWorkspace({
    sessionId: session.workspace.sessionId,
    expectedRevision: session.workspace.revision, operations
  }).structuredContent;
}
function status(session, name) {
  return session.results.find(r => r.decision.property.address.startsWith(name)).eligibility;
}

test("conversational follow-ups preserve prior changes and original source identities", () => {
  const input = original();
  const sourcePacket = structuredClone(input.properties);
  let s = startHomeWorkspace(input).structuredContent;
  assert.equal(s.workspace.revision, 1);
  s = revise(s, [{type: "set-importance", criterionId: "garage", importance: "must"}]);
  s = revise(s, [{type: "set-importance", criterionId: "area", importance: "prefer"}]);
  assert.equal(status(s,"Terra"),"needs-verification");
  s = revise(s, [{type:"add", criterion:{
    id:"patio", userText:"Patio", target:"Has a patio",
    importance:"prefer", field:"qualitative", comparison:"requires-verification"
  }}]);
  assert.equal(s.results[0].decision.criteria.find(c=>c.criterion.id==="patio").status,"unknown");
  s = revise(s, [{type:"set-importance",criterionId:"patio", importance:"must"}]);
  assert.ok(s.results.every(r=>r.eligibility==="needs-verification"));
  s = revise(s, [{type:"add",criterion:{
    id:"west-garden",userText:"West-facing garden",target:"Garden faces west",
    importance:"prefer",field:"qualitative",comparison:"requires-verification"
  }}]);
  assert.equal(s.workspace.revision,6);
  assert.deepEqual(s.properties,sourcePacket);
  assert.deepEqual(s.criteria.map(c=>[c.id,c.importance]), [
    ["bedrooms","must"],["bathrooms","must"],["area","prefer"],["garage","must"],
    ["patio","must"],["west-garden","prefer"]
  ]);
  assert.ok(s.evidenceGaps.some(g=>g.criterionId==="patio" && g.importance==="must"));
  assert.equal(s.evidenceGaps[0].importance,"must");
  assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,6);
});

test("stale revisions fail and do not overwrite later priorities", () => {
  const session = startHomeWorkspace(original()).structuredContent;
  const updated = revise(session,[{type:"set-importance",criterionId:"garage",importance:"must"}]);
  assert.throws(()=>refineHomeWorkspace({
    sessionId:session.workspace.sessionId, expectedRevision:session.workspace.revision,
    operations:[{type:"set-importance",criterionId:"garage",importance:"open"}]
  }),/STALE_WORKSPACE_REVISION/);
  const fetched=getHomeWorkspace({sessionId:session.workspace.sessionId}).structuredContent;
  assert.equal(fetched.workspace.revision,updated.workspace.revision);
  assert.equal(fetched.criteria.find(c=>c.id==="garage").importance,"must");
});

test("invalid batched operations are atomic and never silently drop criteria", () => {
  const session=startHomeWorkspace(original()).structuredContent;
  assert.throws(()=>refineHomeWorkspace({
    sessionId:session.workspace.sessionId,expectedRevision:session.workspace.revision,
    operations:[
      {type:"set-importance",criterionId:"area",importance:"prefer"},
      {type:"remove",criterionId:"nonexistent"}
    ]
  }),/Unknown criterion/);
  const fetched=getHomeWorkspace({sessionId:session.workspace.sessionId}).structuredContent;
  assert.equal(fetched.workspace.revision,1);
  assert.equal(fetched.criteria.find(c=>c.id==="area").importance,"must");
});

test("required qualitative evidence remains unknown, never fabricated",()=>{
  const session=startHomeWorkspace(original()).structuredContent;
  const updated=revise(session,[{type:"add",criterion:{
    id:"patio",userText:"Patio",target:"Has a patio",importance:"must",
    field:"qualitative",comparison:"requires-verification"
  }}]);
  assert.ok(updated.results.every(r =>
    r.decision.criteria.find(c=>c.criterion.id==="patio").status==="unknown"));
  assert.equal(status(updated,"Harbor"),"needs-verification");
  assert.equal(status(updated,"Girvin"),"needs-verification");
  assert.equal(status(updated,"Terra"),"known-mismatch");
  assert.ok(updated.evidenceGaps.some(g=>g.criterionId==="patio"));
});
