import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../clients/chatgpt/index.html", import.meta.url), "utf8");
const src = readFileSync(new URL("../clients/chatgpt/src.ts", import.meta.url), "utf8");
test("enhanced HomeLens has editable criteria and evidence-aware result views", () => {
  for (const id of ["criteria", "criteria-count", "add", "new-criterion", "summary", "results", "status"]) assert.match(html, new RegExp('id="' + id + '"'));
  for (const tab of ["exact","near","verify"]) assert.match(html, new RegExp('data-tab="' + tab + '"'));
  assert.match(html, /Map appears with verified coordinates/);
});
test("widget does not fabricate listings or hide missing evidence", () => {
  assert.match(html, /No fabricated pins/);
  assert.match(html, /unknown, not a match/);
  assert.match(src, /No properties have been retrieved/);
  assert.match(src, /app\.callServerTool/);
  assert.doesNotMatch(src, /preview_home_search/);
  assert.match(html, /Waiting for sourced results/);
});
test("user can adjust requirements and buy or rent without hardwired source", () => {
  assert.match(src, /renderCriterion/);
  assert.match(src, /importance\.addEventListener/);
  assert.match(src, /selectMode/);
  assert.doesNotMatch(src, /RENTCAST_API_KEY|api\.rentcast\.io/);
});

test("decision widgets derive criteria from tool results instead of fictional defaults", () => {
  assert.match(src, /const defaults: Criterion\[\] = \[\]/);
  assert.match(src, /syncDecisionCriteria\(response\.criteria\)/);
  assert.match(src, /syncDecisionCriteria\(response\.criteria\.map\(item => item\.criterion\)\)/);
  assert.doesNotMatch(src, /Sunset water view|Bay sunset view|3–4/);
});
test("comparison is a compact, evidence-aware matrix rather than tall evidence cards", () => {
  assert.match(src, /comparison-table/);
  assert.match(src, /comparison\.properties\.length/);
  assert.match(src, /evidenceDetails\(cell\.sourceReferences/);
  assert.match(src, /details", "evidence-details"/);
  assert.match(src, /Source-supported means reported by the supplied evidence, not independently verified/);
  assert.match(html, /\.comparison-row/);
  assert.match(html, /\.compact-evidence-row/);
});

test("host-adaptive widget uses MCP host colors, typography and supported display modes", () => {
  assert.match(src, /applyHostStyleVariables\(context\.styles\.variables\)/);
  assert.match(src, /applyHostFonts\(context\.styles\.css\.fonts\)/);
  assert.match(src, /app\.getHostContext\(\)/);
  assert.match(src, /app\.requestDisplayMode/);
  assert.match(src, /context\.availableDisplayModes/);
  assert.match(html, /id="expand-view"/);
  assert.match(html, /\[data-host="embedded"\]/);
  assert.match(html, /var\(--color-text-primary/);
});
test("comparison prioritizes usable width and stacks both properties in narrow host frames", () => {
  assert.match(src, /comparison-mode/);
  assert.match(src, /criteria-expanded/);
  assert.match(src, /comparison-cell-name/);
  assert.match(html, /body\.comparison-mode \.shell/);
  assert.match(html, /body\.comparison-mode \.comparison-row\{min-width:0;grid-template-columns:1fr\}/);
  assert.match(html, /body\.comparison-mode \.shell > section\[aria-label="Search criteria"\]\{display:none\}/);
});

test("HL-013 shows editable requirements first and consolidates research behind a single disclosure",()=>{
  assert.match(src,/let requirementsExpanded = true/);
  assert.match(src,/criteriaDisclosure\.open = requirementsExpanded/);
  assert.match(src,/ranking\.criteria\.length <= 5/);
  assert.match(src,/results\.replaceChildren\(criteriaDisclosure, heading, decisionBrief/);
  assert.match(html,/\.criteria-disclosure\.criteria-compact \.compact-evidence-list\{/);
  assert.match(html,/overflow-x:auto/);
  assert.match(src,/const research = element\("details", "research-hub"\)/);
  assert.match(src,/researchContents\.append\(researchIntro, investigation, auditPanel, provenanceDisclosure\)/);
  assert.match(src,/research\.open = researchExpanded/);
  assert.match(src,/Homes found & saved/);
});

test("HL-013 displays concise research facts and has readable compact filters",()=>{
  assert.match(src,/More about these homes/);
  assert.match(src,/Evidence checks, original sources and search history/);
  assert.match(src,/research-stat-warning/);
  assert.match(src,/ranking\.properties\.length \+ " saved"/);
  assert.match(src,/What still needs checking/);
  assert.match(html,/\/\* Precise, dense controls: equal height/);
  assert.match(html,/min-height:106px/);
  assert.match(html,/\.research-hub-heading/);
  assert.match(html,/\.research-stat-warning/);
  assert.match(html,/\.criteria-disclosure\.criteria-compact \.criterion-title/);
  assert.match(html,/scroll-snap-type:x proximity/);
});

test("HL-013 audit fixes stop stretching filter cards and keep non-fee flags out of costs",()=>{
  assert.match(html,/align-items:flex-start;gap:8px;max-height:unset/);
  assert.match(html,/min-height:0;height:auto/);
  assert.match(html,/justify-content:flex-start/);
  assert.match(src,/const monetaryClaims = claims\.filter\(claim => isCostObservation\(claim\) && costAmount\(claim\)\)/);
  assert.match(src,/typeof claim\.value === "number" && Number\.isFinite\(claim\.value\)/);
  assert.match(src,/sourceFound \|\| reportedFeature/);
  assert.match(src,/Listing-reported; independent verification outstanding/);
});

test("HL-013 screenshot audit prevents HOA boolean fee and falsely missing patio reports",()=>{
  assert.match(src,/const monetaryClaims = claims\.filter/);
  assert.match(src,/typeof claim\.value === "number"/);
  assert.match(src,/claim\.value === false/);
  assert.match(src,/sourceFound \|\| reportedFeature/);
  assert.match(src,/Patio reported by a listing/);
  assert.match(src,/homesWithOpenChecks/);
  assert.match(html,/align-items:flex-start;gap:8px;max-height:unset/);
  assert.match(html,/flex:0 0 210px;min-width:210px;min-height:0;height:auto/);
});
