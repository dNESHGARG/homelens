import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {projectFavorites,setFavorite} from "../packages/application/src/favorites.ts";

test("favorite membership is idempotent, prunes changed identities and rejects foreign IDs",()=>{
 assert.deepEqual(setFavorite(["a"],["a","b"],"a",true),["a"]);
 assert.deepEqual(setFavorite(["a"],["a","b"],"b",false),["a"]);
 assert.deepEqual(projectFavorites(["unresolved","a","a"],["resolved","a"]).propertyIds,["a"]);
 assert.throws(()=>setFavorite([],["a"],"foreign",true),/FAVORITE_PROPERTY_UNKNOWN/);
});

test("MCP session favorites isolated, revision checked, exported; no change to ranking or facts",async()=>{
 let lookupCalls=0;
 const server=createHomeLensServer({run:async(saved)=>{lookupCalls++;return saved;}});
 const client=new Client({name:"favorites-regression",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const raw=(name,arguments_)=>client.callTool({name,arguments:arguments_});
  const call=async(name,args)=>{const r=await raw(name,args);assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const time="2026-12-22T00:00:00Z";
  const criterion={id:"beds",userText:"3 bedrooms",target:"3 bedrooms",importance:"must",field:"bedrooms",comparison:"at-least",threshold:3};
  const listing=(i)=>({address:i+" Synthetic Fixture Rd",city:"Concord",state:"CA",source:{publisher:"Synthetic fixture",recordId:"id-"+i,url:"https://example.org/"+i,observedAt:time},facts:[{label:"Beds",value:3},{label:"Asking price",value:1000000},{label:"Status",value:"For sale"}]});
  const submit=async(i)=>call("submit_discovered_homes",{criteria:[criterion],listings:[listing(i),listing(i+1)],reviewedAt:time,skipSchoolResearch:true});
  const a=await submit(100),b=await submit(200);
  const id=a.propertyResults[0].canonicalProperty.id,foreign=b.propertyResults[0].canonicalProperty.id;
  const args=(s,ops)=>({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:ops});
  const favorite=(propertyId,favorite=true)=>({type:"set-favorite",propertyId,favorite});
  const read=s=>call("get_home_workspace",{sessionId:s.workspace.sessionId});
  const refine=(s,ops)=>call("refine_home_workspace",args(s,ops));
  assert.deepEqual(a.favorites.propertyIds,[]);
  assert.deepEqual(b.favorites.propertyIds,[]);
  const next=await refine(a,[favorite(id)]);
  assert.deepEqual(next.favorites.propertyIds,[id]);
  assert.deepEqual(next.propertyResults,a.propertyResults);
  assert.deepEqual(next.properties,a.properties);
  assert.deepEqual(next.decisionView,a.decisionView);
  assert.deepEqual((await read(next)).favorites,next.favorites);
  assert.deepEqual((await read(b)).favorites.propertyIds,[]);
  const report=await call("get_home_comparison",{sessionId:next.workspace.sessionId,expectedRevision:next.workspace.revision});
  assert.match(report.markdown,/## Favorites \(this search session only\)\n- .*Synthetic Fixture Rd/);
  const stale=await raw("refine_home_workspace",args(a,[favorite(id,false)]));assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
  const unknown=await raw("refine_home_workspace",args(next,[favorite(id,false),favorite(foreign)]));assert.equal(unknown.structuredContent.code,"FAVORITE_PROPERTY_UNKNOWN");
  const mixed=await raw("refine_home_workspace",args(next,[favorite(id,false),{type:"set-importance",criterionId:"beds",importance:"prefer"}]));assert.equal(mixed.structuredContent.code,"FAVORITE_SCOPE");
  assert.deepEqual((await read(next)).favorites.propertyIds,[id]);
  const dup=await refine(next,[favorite(id)]);assert.deepEqual(dup.favorites.propertyIds,[id]);
  const edited=await refine(dup,[{type:"set-importance",criterionId:"beds",importance:"prefer"}]);assert.deepEqual(edited.favorites.propertyIds,[id]);
  const transaction=await refine(edited,[{type:"set-transaction",transactionIntent:"rent"}]);assert.deepEqual(transaction.favorites.propertyIds,[id]);
  const removed=await refine(transaction,[favorite(id,false)]);assert.deepEqual(removed.favorites.propertyIds,[]);
  const removedAgain=await refine(removed,[favorite(id,false)]);assert.deepEqual(removedAgain.favorites.propertyIds,[]);
  assert.equal(lookupCalls,0);
 }finally{await client.close();await server.close();}
});
