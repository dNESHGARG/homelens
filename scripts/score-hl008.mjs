#!/usr/bin/env node
/**
 * HL-008: Summarize separately adjudicated ChatGPT / HomeLens runs.
 * Never infer facts or score free-form outputs automatically.
 * Usage: node scripts/score-hl008.mjs benchmarks/hl008/runs.json
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const modes = ["baseline", "homelens"];
const dimensions = [
  "materialClaims", "supportedClaims", "unsupportedClaims", "wrongAvailabilityClaims",
  "hardRequirements", "preservedHardRequirements", "correctUnknowns",
  "missedUnknowns", "correctContradictions", "missedContradictions",
  "usefulNextActions", "userCorrectionCount", "interactionSteps"
];

export function summarizeRuns(suite, records) {
  if (!suite || !Array.isArray(suite.cases) || suite.cases.length === 0)
    throw new Error("A frozen suite with cases is required");
  if (!Array.isArray(records)) throw new Error("runs must be an array");
  const caseIds = new Set(suite.cases.map(item => item.id));
  const seen = new Set();
  for (const run of records) {
    if (!caseIds.has(run.caseId)) throw new Error("Unknown case: " + run.caseId);
    if (!modes.includes(run.mode)) throw new Error("Invalid mode");
    if (!Number.isInteger(run.repeat) || run.repeat < 1 || run.repeat > 20) throw new Error("Invalid repeat");
    const key = run.caseId + "/" + run.mode + "/" + run.repeat;
    if (seen.has(key)) throw new Error("Duplicate run: " + key);
    seen.add(key);
    for (const field of dimensions) {
      if (!Number.isInteger(run[field]) || run[field] < 0) throw new Error("Invalid " + field + " in " + key);
    }
    if (run.supportedClaims + run.unsupportedClaims !== run.materialClaims)
      throw new Error("Every material claim must be adjudicated in " + key);
    if (run.preservedHardRequirements > run.hardRequirements)
      throw new Error("Preserved constraints exceed total in " + key);
    if (typeof run.responseFile !== "string" || !run.responseFile.trim())
      throw new Error("Raw response path required in " + key);
    if (typeof run.verifiedBy !== "string" || !run.verifiedBy.trim())
      throw new Error("Independent manual adjudicator required in " + key);
    if (typeof run.toolAccess !== "string" || !run.toolAccess.trim())
      throw new Error("Tool/source availability declaration required in " + key);
  }
  const paired = [];
  for (const item of suite.cases) {
    for (let repeat = 1; repeat <= 2; repeat++) {
      const a = records.find(run => run.caseId === item.id && run.mode === "baseline" && run.repeat === repeat);
      const b = records.find(run => run.caseId === item.id && run.mode === "homelens" && run.repeat === repeat);
      if (a && b) {
        paired.push({ caseId:item.id,repeat,
          comparable:a.toolAccess === b.toolAccess,
          baseline:a,homelens:b });
      }
    }
  }
  const aggregates = {};
  for (const mode of modes) {
    const group = paired.filter(p=>p.comparable).map(p=>p[mode]);
    const total = field=>group.reduce((sum,run)=>sum+run[field],0);
    const allClaims=total("materialClaims"), hard=total("hardRequirements");
    aggregates[mode] = {
      matchedRuns:group.length,
      precision:allClaims ? total("supportedClaims") / allClaims : null,
      hardRequirementFidelity:hard ? total("preservedHardRequirements")/hard : null,
      unsupportedClaims:total("unsupportedClaims"),
      wrongAvailabilityClaims:total("wrongAvailabilityClaims"),
      correctUnknowns:total("correctUnknowns"),
      missedUnknowns:total("missedUnknowns"),
      correctContradictions:total("correctContradictions"),
      missedContradictions:total("missedContradictions"),
      usefulNextActions:total("usefulNextActions"),
      userCorrections:total("userCorrectionCount"),
      interactionSteps:total("interactionSteps")
    };
  }
  return {
    suite:suite.suite,
    recordedRuns:records.length,
    pairedCases:paired.length,
    comparablePairs:paired.filter(p=>p.comparable).length,
    excludedPairs:paired.filter(p=>!p.comparable).map(p=>p.caseId+"#"+p.repeat),
    pairsMissing:(suite.cases.length*2)-paired.length,
    aggregates,
    conclusion:"No winner inferred. Inspect sample sizes, source audits and all raw responses before claiming an advantage."
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const suite=JSON.parse(readFileSync(new URL("../benchmarks/hl008/cases.json",import.meta.url),"utf8"));
  const filename=process.argv[2];
  if (!filename) {
    console.error("Usage: node scripts/score-hl008.mjs <runs.json>");
    process.exitCode=2;
  } else {
    const records=JSON.parse(readFileSync(filename,"utf8"));
    console.log(JSON.stringify(summarizeRuns(suite,records),null,2));
  }
}
