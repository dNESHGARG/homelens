import test from "node:test";
import assert from "node:assert/strict";
import {checklistStatus, checklistGroups} from "../clients/chatgpt/criterion-checklist.ts";

test("checklist shows distinct source-supported, unverified, conflicting and unmet states", () => {
  assert.deepEqual(["verified","unknown","conflicting","contradicted"].map(checklistStatus), [
    {kind:"supported", label:"Source-supported", icon:"✓"},
    {kind:"unknown", label:"To verify", icon:"?"},
    {kind:"conflicting", label:"Conflicting", icon:"!"},
    {kind:"contradicted", label:"Not met", icon:"×"}
  ]);
});

test("checklist names each active criterion separately and preserves canonical order without changing any evidence", () => {
  const input = Object.freeze([
    {criterion:{id:"beds",importance:"must"}, status:"verified"},
    {criterion:{id:"garage",importance:"prefer"}, status:"contradicted"},
    {criterion:{id:"baths",importance:"must"}, status:"verified"},
    {criterion:{id:"area",importance:"must"}, status:"verified"},
    {criterion:{id:"patio",importance:"must"}, status:"unknown"},
    {criterion:{id:"view",importance:"open"}, status:"conflicting"}
  ]);
  const groups = checklistGroups(input);
  assert.deepEqual(groups.map(group => [group.label, group.items.map(item => item.criterion.id)]),
    [["Must-haves",["beds","baths","area","patio"]],["Preferences",["garage"]]]);
  assert.equal(groups[0].items[3], input[4]);
  assert.equal(groups[0].items[3].status,"unknown");
  assert.deepEqual(checklistGroups([]),[]);
});
