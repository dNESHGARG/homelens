import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { summarizeRuns } from "../scripts/score-hl008.mjs";

const suite=JSON.parse(readFileSync(new URL("../benchmarks/hl008/cases.json",import.meta.url),"utf8"));
const make=(mode,changes={})=>({
  caseId:"HL008-A",mode,repeat:1,
  materialClaims:5,supportedClaims:4,unsupportedClaims:1,
  wrongAvailabilityClaims:0,
  hardRequirements:5,preservedHardRequirements:5,
  correctUnknowns:1,missedUnknowns:0,
  correctContradictions:1,missedContradictions:0,
  usefulNextActions:1,userCorrectionCount:0,interactionSteps:2,
  responseFile:"benchmarks/hl008/runs/HL008-A-"+mode+"-1.md",
  verifiedBy:"manual reviewer",toolAccess:"same frozen evidence packet",
  ...changes
});
test("suite contains five fixed tests, common evidence and explicit qualifications",()=>{
  assert.equal(suite.cases.length,5);
  assert.equal(suite.commonEvidence.properties.length,3);
  assert.equal(suite.commonEvidence.requirements.length,5);
  assert.match(suite.caveat,/not independently audited/);
});
test("empty benchmark reports no superiority and no fabricated percentages",()=>{
  const result=summarizeRuns(suite,[]);
  assert.equal(result.recordedRuns,0);
  assert.equal(result.aggregates.baseline.precision,null);
  assert.equal(result.aggregates.homelens.precision,null);
  assert.equal(result.pairsMissing,10);
});
test("only matched runs with the same external source evidence are scored",()=>{
  const result=summarizeRuns(suite,[make("baseline"),make("homelens")]);
  assert.equal(result.comparablePairs,1);
  assert.equal(result.aggregates.baseline.precision,0.8);
  assert.equal(result.aggregates.homelens.hardRequirementFidelity,1);
  assert.equal(result.aggregates.baseline.wrongAvailabilityClaims,0);
});
test("different available source packets are excluded instead of forcing a win",()=>{
  const result=summarizeRuns(suite,[make("baseline"),make("homelens",{toolAccess:"changed browsing results"})]);
  assert.equal(result.comparablePairs,0);
  assert.deepEqual(result.excludedPairs,["HL008-A#1"]);
});
test("duplicate runs and unadjudicated claims are rejected",()=>{
  assert.throws(()=>summarizeRuns(suite,[make("baseline"),make("baseline")]),/Duplicate run/);
  assert.throws(()=>summarizeRuns(suite,[make("baseline",{supportedClaims:3})]),/adjudicated/);
  assert.throws(()=>summarizeRuns(suite,[make("baseline",{hardRequirements:5,preservedHardRequirements:6})]),/exceed/);
  assert.throws(()=>summarizeRuns(suite,[make("baseline",{verifiedBy:""})]),/adjudicator/);
});
