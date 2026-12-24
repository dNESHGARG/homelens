import test from "node:test";
import assert from "node:assert/strict";
import {selectGalleryCard,galleryCardDelta,galleryCardIndex} from "../clients/chatgpt/card-view-state.ts";

const card=(propertyId,gallery,overrides={})=>({propertyId,gallery,detailsOpen:false,schoolsOpen:false,mapOpen:false,...overrides});

test("preserves selected property by identity when sorted or inserted",()=>{
  assert.equal(selectGalleryCard(["new","b","a"],"recommended",[card("b","recommended")]),1);
});
test("open school details follow the property to a different section",()=>{
  assert.equal(selectGalleryCard(["a","b"],"recommended",[card("a","recommended"),card("b","unclear",{detailsOpen:true,schoolsOpen:true})]),1);
});
test("open map follows the property to a different section",()=>{
  assert.equal(selectGalleryCard(["a","b"],"recommended",[card("a","recommended"),card("b","unclear",{mapOpen:true})]),1);
});
test("missing property falls back to first visible card; closed school details do not override active selection",()=>{
  assert.equal(selectGalleryCard(["a","b"],"recommended",[card("gone","recommended")]),0);
  assert.equal(selectGalleryCard(["a","b"],"recommended",[card("a","unclear",{schoolsOpen:true}),card("b","recommended")]),1);
});

test("gallery selection and scroll targets share the padded snap viewport",()=>{
  assert.equal(galleryCardDelta(108,100,8),0);
  assert.equal(galleryCardDelta(420,100,8),312);
  assert.equal(galleryCardDelta(104,100,8),-4);
  assert.equal(galleryCardIndex([-190,108,410],100,8),1);
  // Near the midpoint, the intended nearest snap edge differs from the
  // unpadded scrollport edge.
  assert.equal(galleryCardIndex([0,208],100,8),1);
  assert.equal(galleryCardIndex([],100,8),0);
});
