import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../clients/chatgpt/index.html", import.meta.url), "utf8");
const src = readFileSync(new URL("../clients/chatgpt/src.ts", import.meta.url), "utf8");
test("enhanced preview exposes editable criteria, grouped results and map placeholder", () => {
  for (const id of ["criteria", "criteria-count", "add", "new-criterion", "summary", "results", "status"]) assert.match(html, new RegExp('id="' + id + '"'));
  for (const tab of ["exact","near","verify"]) assert.match(html, new RegExp('data-tab="' + tab + '"'));
  assert.match(html, /Map appears with verified coordinates/);
});
test("preview does not fabricate listings or hide missing evidence", () => {
  assert.match(html, /No fabricated pins/);
  assert.match(html, /unknown, not a match/);
  assert.match(src, /No properties have been retrieved/);
  assert.match(src, /app\.callServerTool/);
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
