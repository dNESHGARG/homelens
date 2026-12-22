import test from "node:test";
import assert from "node:assert/strict";
import { withHistoricalGalleryLast } from "../clients/chatgpt/gallery-sections.ts";
const card=(id,status)=>({id,status});
const row=(id,items)=>({id,label:id,description:"",items});
const project=sections=>withHistoricalGalleryLast(sections,c=>c.status);
test("widget combines sold and off-market into exactly one last reference gallery",()=>{
 const input=[row("top",[card("a","sale-reported")]),row("sold",[card("b","sold")]),
   row("excluded",[card("c","sale-reported")]),row("off-market",[card("d","off-market")]),
   row("pending",[card("e","pending")]),row("other-saved",[card("f","unknown")])];
 const snapshot=structuredClone(input);
 const out=project(input);
 assert.deepEqual(out.map(s=>s.id),["top","excluded","pending","other-saved","historical-reference"]);
 assert.deepEqual(out.at(-1).items.map(c=>c.id),["b","d"]);
 assert.deepEqual(input,snapshot);
 assert.equal(out.flatMap(s=>s.items).length,6);
});
test("all-saved filter and legacy payloads cannot interleave historical cards with active ones",()=>{
 const out=project([row("all",[card("b","sold"),card("a","sale-reported"),card("d","off-market"),card("c","pending")])]);
 assert.deepEqual(out.map(s=>[s.id,s.items.map(c=>c.id)]),[["all",["a","c"]],["historical-reference",["b","d"]]]);
 assert.deepEqual(project([row("sold",[card("b")])]).map(s=>s.id),["historical-reference"]);
 assert.deepEqual(project([row("top",[card("a","sale-reported")])]).map(s=>s.id),["top"]);
 assert.deepEqual(project([]),[]);
});
