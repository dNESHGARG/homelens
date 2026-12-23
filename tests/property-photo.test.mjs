import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {selectAuthorizedPhoto} from "../clients/chatgpt/property-photo.ts";
const make=(publisher,recordId,photo)=>({source:{publisher,recordId},photo});
const key=(p,id)=>JSON.stringify([p,id]);
const photo={url:"https://images.example.org/home.jpg",sourceUrl:"https://listing.example.org/home",attribution:"Fixture",displayAuthorized:true};
test("photo uses representative first, or a resolved same-home member only",()=>{
 const a=make("A","a"),b=make("B","b",photo),c=make("C","c",{...photo,url:"https://images.example.org/unrelated.jpg"});
 const group={status:"resolved-reported",sourceRecordIds:[key("A","a"),key("B","b")]};
 assert.deepEqual(selectAuthorizedPhoto([a,b,c],key("A","a"),group),photo);
 assert.deepEqual(selectAuthorizedPhoto([a,b,c],key("B","b"),group),photo);
 assert.equal(selectAuthorizedPhoto([a,b,c],key("A","a"),{...group,status:"unresolved"}),undefined);
 assert.equal(selectAuthorizedPhoto([a,c],key("A","a"),group),undefined);
 assert.equal(selectAuthorizedPhoto([make("A","a",{...photo,displayAuthorized:false})],key("A","a")),undefined);
});
test("photo recovery is scoped, distinguishes missing and failed data, and does not launch automatically",()=>{
 const src=readFileSync(new URL("../clients/chatgpt/src.ts",import.meta.url),"utf8");
 assert.match(src,/No authorized direct photo received/);
 assert.match(src,/Saved photo could not load here/);
 assert.match(src,/Find listing photo/);
 assert.match(src,/attach-property-visuals using propertyPublisher, propertySourceId/);
 assert.match(src,/if\(!photo&&property&&ranking\?\.workspace\)/);
 assert.match(src,/const photo=photoFor\(r\)/);
});
