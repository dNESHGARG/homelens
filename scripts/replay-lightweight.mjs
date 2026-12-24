// Offline diagnostic only. Pass an authorized local input JSON; no data is
// fetched, uploaded, included in the repository or persisted beyond the process.
import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {submitDiscoveredHomes} from "../packages/application/src/home-workspace.ts";
const [inputPath,baselinePath]=process.argv.slice(2);
if(!inputPath){console.error("Usage: node --experimental-strip-types scripts/replay-lightweight.mjs INPUT.json [BASELINE_RESPONSE.json]");process.exit(2);}
const input=JSON.parse(readFileSync(inputPath,"utf8"));
const r=submitDiscoveredHomes(input).structuredContent;
const received=input.listings.flatMap(p=>p.facts.map(f=>JSON.stringify([p.source.publisher,p.source.url,f.label.trim(),f.value]))).sort();
const retained=r.properties.flatMap(p=>(p.dossier?.claims??[]).filter(c=>c.originalValue!==undefined).map(c=>JSON.stringify([p.source.publisher,p.source.url,c.label,c.originalValue]))).sort();
assert.deepEqual(retained,received,"Submitted facts must survive exactly, including repeated observations");
const projected=r.textPresentation.properties.flatMap(p=>p.observations).filter(o=>o.observationId?.startsWith("ingest:"));
assert.deepEqual(projected.map(o=>JSON.stringify([o.source.publisher,o.source.url,o.label,o.value])).sort(),received,"Presentation model must preserve all accepted observations");
const metrics=s=>{
 const checks=s.results.flatMap(p=>p.decision.criteria);
 return {sourceRecords:s.properties.length,retainedFacts:s.ingestionReceipt.receivedFacts,qualitativeChecks:checks.filter(c=>c.criterion.comparison==="requires-verification").length,
 qualitativeSupported:checks.filter(c=>c.criterion.comparison==="requires-verification"&&c.status==="verified").length,
 recommended:s.decisionView.counts.recommended,closerLook:s.decisionView.consumer.sections["closer-look"].length};
};
if(baselinePath)console.error("Baseline:",JSON.stringify(metrics(JSON.parse(readFileSync(baselinePath,"utf8")))));
console.error("Replay:",JSON.stringify(metrics(r)));
console.log(r.textPresentation.text);
