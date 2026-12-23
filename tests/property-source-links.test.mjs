import test from "node:test";
import assert from "node:assert/strict";
import {propertySourceLinks} from "../clients/chatgpt/property-source-links.ts";
import {remapFavoriteIds} from "../packages/application/src/favorites.ts";
test("one property card links every distinct member listing, excludes unrelated homes and preserves status",()=>{
 const sources=["Native source","Supplier A","Supplier B","Supplier C","Other home"].map((publisher,i)=>({publisher,recordId:String(i),url:"https://example.org/"+i}));
 const decisions=sources.map((s,i)=>({decision:{property:{provider:s.publisher,sourceId:s.recordId}},opportunity:{status:i===3?"sold":"sale-reported"}}));
 const ids=sources.slice(0,4).map(s=>JSON.stringify([s.publisher,s.recordId]));
 const links=propertySourceLinks(sources[0],ids,[...sources.map(source=>({source})),{source:sources[1]}],decisions);
 assert.equal(links.length,4);assert.equal(links[0].primary,true);
 assert.deepEqual(links.map(l=>l.url),sources.slice(0,4).map(s=>s.url));
 assert.deepEqual(links[3].statuses,["sold"]);
});
test("favorite follows uniquely retained source records, never a split",()=>{
 const before=[{id:"a",sourceRecordIds:["one"]},{id:"b",sourceRecordIds:["two","three"]}];
 const after=[{id:"merged",sourceRecordIds:["one","four"]},{id:"two",sourceRecordIds:["two"]},{id:"three",sourceRecordIds:["three"]}];
 assert.deepEqual(remapFavoriteIds(["a","b"],before,after),["merged"]);
});

test("market status link uses the matching member listing rather than an unrelated evidence URL",async()=>{
 const {marketStatusListingLink}=await import("../clients/chatgpt/property-source-links.ts");
 const primary={url:"https://example.org/a",publishers:["A"],statuses:["sale-reported"],primary:true};
 const other={url:"https://example.org/b",publishers:["B"],statuses:["pending"],primary:false};
 assert.equal(marketStatusListingLink([primary,other],"B",other.url),other);
 assert.equal(marketStatusListingLink([primary,other],"B","https://example.org/non-listing"),other);
 assert.equal(marketStatusListingLink([primary,other],"Unknown","https://example.org/non-listing"),undefined);
 assert.equal(marketStatusListingLink([primary,other],null,null),primary);
 assert.equal(marketStatusListingLink([],"B",other.url),undefined);
});
