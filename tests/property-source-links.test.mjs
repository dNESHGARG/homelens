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

test("all distinct listing URLs are retained while separate status evidence is safely identified",async()=>{
 const {additionalStatusSourceLinks}=await import("../clients/chatgpt/property-source-links.ts");
 const primary={url:"https://example.org/a",publishers:["A"],statuses:["conflicting"],primary:true};
 const other={url:"https://example.org/b",publishers:["B"],statuses:["pending"],primary:false};
 const observation=(publisher,url,value)=>({source:{publisher,url},value,qualifier:"reported"});
 const reports=[observation("B",other.url,"pending"),observation("C","https://example.org/c","sold"),observation("C","https://example.org/c","sale-reported"),observation("Unsafe","http://example.org/d","sold")];
 const evidence=additionalStatusSourceLinks([primary,other],reports);
 assert.deepEqual(evidence,[{url:"https://example.org/c",publishers:["C"],statuses:["Reported: sold","Reported: sale-reported"],primary:false}]);
});
