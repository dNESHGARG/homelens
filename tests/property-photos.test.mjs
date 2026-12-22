import test from "node:test";
import assert from "node:assert/strict";
import { mergePropertyPhotos } from "../packages/application/src/property-photos.ts";
import { suppliedSourcePropertySchema } from "../packages/application/src/sourced-evidence.ts";
import { normalizeLightweightBatch } from "../packages/application/src/lightweight-discovery.ts";
import { submitHomeSearch, refineHomeWorkspace, getHomeWorkspace } from "../packages/application/src/home-workspace.ts";
import { reviewFixture } from "./fixtures/hl017-case.mjs";
import { allowedPhotoOrigins } from "../apps/mcp-server/src/photo-origins.ts";
import { displayablePhotos, renderPropertyPhotos } from "../clients/chatgpt/property-photos.ts";

const photo = n => ({url:"https://photos.example.org/"+n+".jpg",sourceUrl:"https://example.org/listing",attribution:"Synthetic photo metadata only",displayAuthorized:true});
const origin="https://photos.example.org";
test("authorized gallery is bounded, backwards compatible, and cannot silently overwrite provenance",()=>{
  const p=reviewFixture().properties[0];
  assert.deepEqual(suppliedSourcePropertySchema.parse({...p,photo:photo(1),photos:[photo(2)]}).photos,[photo(2)]);
  assert.throws(()=>suppliedSourcePropertySchema.parse({...p,photos:[{...photo(1),displayAuthorized:false}]}));
  assert.throws(()=>suppliedSourcePropertySchema.parse({...p,photos:[{...photo(1),url:"https://user:pass@photos.example.org/1.jpg"}]}));
  assert.throws(()=>suppliedSourcePropertySchema.parse({...p,photo:photo(1),photos:Array.from({length:8},(_,i)=>photo(i+2))}));
  assert.throws(()=>mergePropertyPhotos({photos:[photo(2)]},{photos:[{...photo(2),attribution:"Changed"}]}),/Conflicting/);
  assert.deepEqual(mergePropertyPhotos({photo:photo(1)},{photos:[photo(1),photo(2),photo(2)]}),{photo:photo(1),photos:[photo(2)]});
});
test("lightweight handoff keeps gallery and exact evidence; revision appends without changing decisions",()=>{
  const fixture=reviewFixture(),p=fixture.properties[0];
  const listing={address:p.address,city:p.city,state:p.state,source:p.source,facts:[],photos:[photo(1),photo(2)]};
  assert.deepEqual(normalizeLightweightBatch({listings:[listing]}).properties[0].photos,listing.photos);
  let s=submitHomeSearch({...fixture,properties:[{...p,photos:[photo(1)]},...fixture.properties.slice(1)]}).structuredContent;
  const op={type:"attach-property-visuals",propertySourceId:p.source.recordId,propertyPublisher:p.source.publisher,photos:[photo(1),photo(2)]};
  const refine=operations=>refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations}).structuredContent;
  const next=refine([op]);
  assert.deepEqual(next.decisionView,s.decisionView);
  assert.deepEqual(next.properties[0].photos,[photo(1),photo(2)]);
  s=next;
  assert.throws(()=>refine([{...op,photos:[{...photo(1),attribution:"Other"}]}]),/Conflicting/);
  assert.deepEqual(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.properties,s.properties);
  assert.throws(()=>refine([{...op,propertySourceId:"missing"}]),/Unknown property/);
});
test("only deployment-approved origins are allowed; missing config fails closed",()=>{
  assert.deepEqual(allowedPhotoOrigins(undefined),[]);
  assert.deepEqual(allowedPhotoOrigins(origin+", "+origin+"/"),[origin]);
  for(const bad of ["http://example.org","https://*.example.org","https://example.org/path","https://user:pass@example.org","https://example.org?x=1","https://example.org#x"])
    assert.throws(()=>allowedPhotoOrigins(bad));
  assert.deepEqual(displayablePhotos({photo:photo(1)},[]),[]);
  assert.deepEqual(displayablePhotos({photo:photo(1),photos:[photo(1),photo(2),{...photo(3),url:"https://other.example.org/3.jpg"},{...photo(4),displayAuthorized:false}]},[origin]),[photo(1),photo(2)]);
});
test("gallery renders one lazy image, supports next and expand, and falls back when images fail",()=>{
  class Node {
    constructor(tag){this.tagName=tag;this.children=[];this.handlers={};this.attrs={};}
    append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
    replaceChildren(){for(const n of this.children)n.parentElement=null;this.children=[];}
    addEventListener(event,fn){this.handlers[event]=fn;}
    setAttribute(key,value){this.attrs[key]=value;}
  }
  const saved=globalThis.document;
  globalThis.document={createElement:tag=>new Node(tag),querySelector:()=>({content:origin})};
  try {
    const media=renderPropertyPhotos({address:"Synthetic test",photos:[photo(1),photo(2)]},"https://example.org/listing");
    assert.equal(media.children[0].src,photo(1).url);
    assert.equal(media.children[0].loading,"lazy");
    assert.equal(media.children[0].referrerPolicy,"no-referrer");
    assert.equal(media.children[2].href,photo(1).sourceUrl);
    media.children[1].children[2].handlers.click();
    assert.equal(media.children[0].src,photo(2).url);
    media.children[1].children[3].handlers.click();
    assert.match(media.className,/expanded/);
    media.children[0].handlers.error();
    assert.equal(media.children[0].src,photo(1).url);
    media.children[0].handlers.error();
    assert.match(media.className,/compact/);
    assert.equal(media.children[0].href,"https://example.org/listing");
  } finally {globalThis.document=saved;}
});
