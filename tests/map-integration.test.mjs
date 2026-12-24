import test from "node:test";
import assert from "node:assert/strict";
import {createMapLocator} from "../apps/mcp-server/src/map-locator.ts";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {submitHomeSearch,getHomeWorkspace} from "../packages/application/src/home-workspace.ts";
import {reviewFixture} from "./fixtures/hl017-case.mjs";
import {decisionIdentity} from "../packages/application/src/decision-view.ts";
import {fitMap,project,visibleTiles,usgsTopo} from "../clients/chatgpt/property-map.ts";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
const source={publisher:"Synthetic test geocoder",recordId:"fixture",url:"https://example.org/geocode",observedAt:"2026-12-22T00:00:00Z"};
const point={latitude:37.8,longitude:-122.2,match:"exact",source};
const fixture=()=>{const input=reviewFixture();input.properties.forEach(p=>delete p.dossier.coordinates);return submitHomeSearch(input).structuredContent;};
test("map lookup only accepts canonical saved IDs, caches exact address estimates and does not mutate workspace",async()=>{
 const s=fixture(),id=decisionIdentity(s.propertyResults[0]);let calls=0;
 const locator=createMapLocator([{id:"fixture",async geocode(q){calls++;assert.ok(q.streetAddress);assert.ok(q.city);assert.ok(q.state);return point;}}]);
 await assert.rejects(locator.locate(s,["invented"]));assert.equal(calls,0);
 const a=await locator.locate(s,[id]);assert.equal(a[0].status,"located");assert.equal(a[0].point.kind,"address-estimate");
 assert.deepEqual(await locator.locate(s,[id]),a);assert.equal(calls,1);
 assert.equal(getHomeWorkspace({sessionId:s.workspace.sessionId}).structuredContent.workspace.revision,s.workspace.revision);
});
test("reported coordinates take precedence, conflicting addresses/no match never become city-center pins",async()=>{
 const input=reviewFixture(),p=input.properties[0];p.dossier.coordinates={latitude:point.latitude,longitude:point.longitude,source:p.source};
 const s=submitHomeSearch(input).structuredContent,id=decisionIdentity(s.propertyResults.find(r=>r.canonicalProperty.representativeSourceId===JSON.stringify([p.source.publisher,p.source.recordId])));
 const locator=createMapLocator([{id:"none",async geocode(){throw Error("should not call");}}]);
 assert.equal((await locator.locate(s,[id]))[0].point.kind,"listing-reported");
 const other=fixture(),otherId=decisionIdentity(other.propertyResults[0]);
 assert.deepEqual(await createMapLocator([{id:"none",async geocode(){return null;}}]).locate(other,[otherId]),[{id:otherId,status:"unavailable"}]);
 assert.equal((await createMapLocator([{id:"none",async geocode(){return point;}}],0).locate(other,[otherId]))[0].status,"budget");
});
test("explicit MCP map lookup returns session-bound results, rejects stale revisions and arbitrary IDs",async()=>{
 const s=fixture(),id=decisionIdentity(s.propertyResults[0]);
 const server=createHomeLensServer(undefined,createMapLocator([{id:"fixture",async geocode(){return point;}}]));
 const client=new Client({name:"map-test",version:"1"}),[ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const args={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,propertyIds:[id]};
  const r=await client.callTool({name:"locate_saved_homes",arguments:args});assert.ok(!r.isError,JSON.stringify(r));assert.equal(r.structuredContent.locations[0].id,id);
  assert.equal(r.structuredContent.revision,s.workspace.revision);
  const stale=await client.callTool({name:"locate_saved_homes",arguments:{...args,expectedRevision:999}});assert.ok(stale.isError);
  const bad=await client.callTool({name:"locate_saved_homes",arguments:{...args,propertyIds:["unknown"]}});assert.ok(bad.isError);
 }finally{await client.close();await server.close();}
});
test("Web Mercator fitting, north-up coordinates and bounded USGS tile projection",()=>{
 const a={latitude:37.8,longitude:-122.2},b={latitude:38,longitude:-121.9};
 assert.ok(project(a).x<project(b).x&&project(a).y>project(b).y);
 const v=fitMap([a,b],640,320);assert.ok(v.zoom>=2&&v.zoom<=15);
 for(const p of [a,b]){const q=project(p),scale=256*2**v.zoom;assert.ok(Math.abs(q.x-v.x)*scale<=320);assert.ok(Math.abs(q.y-v.y)*scale<=160);}
 const tiles=visibleTiles(v,640,320);assert.ok(tiles.length>0&&tiles.length<=48);
 assert.match(usgsTopo.url(v.zoom,tiles[0].x,tiles[0].y),/^https:\/\/basemap\.nationalmap\.gov\/arcgis\/rest\/services\/USGSTopo\/MapServer\/tile\/\d+\/\d+\/\d+$/);
});

test("marker and property preview rail select the exact property; fit and expand remain interactive",async()=>{
 const {renderPropertyMap}=await import("../clients/chatgpt/property-map.ts");
 class FakeNode{
  constructor(tag){this.tagName=tag;this.children=[];this.style={};this.attributes={};this.handlers={};this.className="";this.isConnected=true;this.clientWidth=640;this.clientHeight=320;this.offsetLeft=0;this.offsetWidth=240;this.scrollLeft=0;this.classList={add:(c)=>{this.className+=" "+c;},toggle:(c)=>{const set=new Set(this.className.split(" "));const on=!set.has(c);on?set.add(c):set.delete(c);this.className=[...set].join(" ");return on;}};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this.attributes[k]=v;}
  addEventListener(k,fn){this.handlers[k]=fn;}
  click(){this.handlers.click?.();}
  scrollTo({left}){this.scrollLeft=left;}
 }
 const previous=globalThis.document;
 globalThis.document={createElement:tag=>new FakeNode(tag)};
 try{
  const host=new FakeNode("div"),selected=[];
  const map=renderPropertyMap(host,usgsTopo,id=>selected.push(id));
  const records=[{...point,kind:"address-estimate",publisher:"fixture",id:"home-a",label:"$500,000",address:"100 Test Rd"},{...point,latitude:37.9,kind:"address-estimate",publisher:"fixture",id:"home-b",label:"$700,000",address:"200 Test Rd"}];
  map.update(records);map.show();
  const [surface,,,preview]=host.children;
  const [viewport,legend]=surface.children;
  const [,pins,controls]=viewport.children;
  assert.equal(preview,map.selectionHost);
  assert.equal(legend.children.length,2);
  assert.equal(legend.children[0].children[0].children[0].textContent,"$500,000");
  assert.equal(controls.children.length,4);
  // Layout/programmatic rail movement must not hijack the default overview.
  legend.handlers.scroll();
  await new Promise(resolve=>setTimeout(resolve,160));
  assert.deepEqual(selected,[]);
  map.update(records,"home-a",false);
  assert.equal(pins.children.length,2);
  pins.children[0].click();assert.deepEqual(selected,["home-a"]);
  assert.equal(legend.children[0].attributes["aria-pressed"],"true");
  legend.children[1].click();assert.deepEqual(selected,["home-a","home-b"]);
  assert.equal(legend.children[1].attributes["aria-pressed"],"true");
  controls.children.find(n=>n.textContent==="Fit all").click();assert.equal(pins.children.length,2);
  controls.children.find(n=>n.textContent==="Expand map").click();assert.match(viewport.className,/expanded/);
  map.resetView();assert.equal(pins.children.length,2);
  // A user-driven rail scroll selects and centers the nearest preview.
  legend.children[0].offsetLeft=0;legend.children[1].offsetLeft=300;
  legend.handlers.pointerdown();legend.scrollLeft=-200;legend.handlers.scroll();
  await new Promise(resolve=>setTimeout(resolve,160));
  assert.deepEqual(selected,["home-a","home-b","home-a"]);
  assert.equal(legend.children[0].attributes["aria-pressed"],"true");
  map.hide();assert.equal(legend.children.length,0);
 }finally{globalThis.document=previous;}
});

test("initial overview prepares all eight fixture addresses (recommendations first) and cached widget reads do not geocode",async()=>{
 const input=reviewFixture();input.properties=input.properties.slice(0,8);
 const s=submitHomeSearch(input).structuredContent;
 const calls=[];
 const maps=createMapLocator([{id:"fixture",async geocode(q){calls.push(q.streetAddress);return {...point,latitude:point.latitude+calls.length/1000};}}]);
 const server=createHomeLensServer(undefined,maps);
 const client=new Client({name:"initial-map-test",version:"1"}),[ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const args={sessionId:s.workspace.sessionId};
  const readBefore=await client.callTool({name:"get_home_workspace",arguments:{...args,presentation:"widget"}});
  assert.ok(!readBefore.isError);assert.equal(calls.length,0);
  const show=await client.callTool({name:"show_home_workspace",arguments:args});
  assert.ok(!show.isError,JSON.stringify(show));assert.equal(show.structuredContent.recommended,2);
  const locations=show._meta.homeLensWidgetData.mapLocations;
  assert.equal(locations.length,8);assert.ok(locations.every(x=>x.status==="located"));
  assert.deepEqual(locations.slice(0,2).map(x=>x.id),s.decisionView.orders["best-match"]);
  assert.equal(calls.length,8);
  const after=await client.callTool({name:"get_home_workspace",arguments:{...args,presentation:"widget"}});
  assert.deepEqual(after.structuredContent.mapLocations,locations);assert.equal(calls.length,8);
  assert.equal(after.structuredContent.workspace.revision,s.workspace.revision);
  await client.callTool({name:"show_home_workspace",arguments:args});assert.equal(calls.length,8);
 }finally{await client.close();await server.close();}
});

test("initial map bounds lookup to ten and failure still returns a usable canonical widget",async()=>{
 const s=fixture(),calls=[];
 const maps=createMapLocator([{id:"fixture",async geocode(q){calls.push(q.streetAddress);if(calls.length===1)throw Error("fixture failure");return null;}}]);
 const server=createHomeLensServer(undefined,maps),client=new Client({name:"map-failure-test",version:"1"}),[ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
   const show=await client.callTool({name:"show_home_workspace",arguments:{sessionId:s.workspace.sessionId}});
   assert.ok(!show.isError);assert.equal(calls.length,10);
   assert.equal(show._meta.homeLensWidgetData.propertyResults.length,s.propertyResults.length);
   assert.equal(show._meta.homeLensWidgetData.mapLocations.filter(x=>x.status==="failed").length,1);
   assert.ok(show._meta.homeLensWidgetData.mapLocations.every(x=>["unavailable","failed"].includes(x.status)&&!x.point));
   assert.equal(show.structuredContent.workspace.revision,s.workspace.revision);
 }finally{await client.close();await server.close();}
});
