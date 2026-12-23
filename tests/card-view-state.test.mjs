import test from "node:test";
import assert from "node:assert/strict";
import {selectGalleryCard} from "../clients/chatgpt/card-view-state.ts";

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
