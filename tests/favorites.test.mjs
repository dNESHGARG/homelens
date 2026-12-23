import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {displayedFavoriteIds,acceptsFavoriteReceipt} from "../clients/chatgpt/favorite-interaction.ts";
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
  const submit=async(i,count=2)=>call("submit_discovered_homes",{criteria:[criterion],listings:Array.from({length:count},(_,offset)=>listing(i+offset)),reviewedAt:time,skipSchoolResearch:true});
  const a=await submit(100,38),b=await submit(200);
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
  const compactArgs={...args(removedAgain,[favorite(id)]),presentation:"favorite-receipt"};
  const compact=await raw("refine_home_workspace",compactArgs);
  assert.ok(!compact.isError);
  assert.equal(compact.structuredContent.kind,"favorite-mutation-receipt");
  assert.deepEqual(compact.structuredContent.favorites.propertyIds,[id]);
  assert.ok(Buffer.byteLength(JSON.stringify(compact))<2000,"Favorite receipt must be small even with 38 properties");
  assert.equal(compact.structuredContent.workspace.revision,removedAgain.workspace.revision+1);
  assert.equal(compact.structuredContent.properties,undefined);
  const after=await read(compact.structuredContent);
  assert.deepEqual(after.properties,removedAgain.properties);
  assert.deepEqual(after.criteria,removedAgain.criteria);
  assert.deepEqual(after.decisionView,removedAgain.decisionView);
  assert.deepEqual(after.favorites,compact.structuredContent.favorites);
  const forbidden=await raw("refine_home_workspace",{...args(after,[{type:"set-importance",criterionId:"beds",importance:"must"}]),presentation:"favorite-receipt"});
  assert.equal(forbidden.structuredContent.code,"FAVORITE_SCOPE");
  assert.deepEqual((await read(after)).workspace,after.workspace);
  const archived=await call("get_home_input_debug",{sessionId:after.workspace.sessionId,expectedRevision:after.workspace.revision});
  assert.deepEqual(archived.archive.at(-1).arguments,compactArgs);
  assert.equal(lookupCalls,0);
 }finally{await client.close();await server.close();}
});

test("optimistic UI projects pending membership without mutating acknowledged state and rejects stale or incomplete receipts",()=>{
 const saved=["a"],workspace={sessionId:"one",revision:3};
 const pending={workspace,propertyId:"b",favorite:true};
 assert.deepEqual(displayedFavoriteIds(saved,workspace,pending),["a","b"]);
 assert.deepEqual(saved,["a"]);
 assert.deepEqual(displayedFavoriteIds(saved,workspace,undefined),["a"]);
 assert.deepEqual(displayedFavoriteIds(saved,{...workspace,sessionId:"other"},pending),["a"]);
 assert.deepEqual(displayedFavoriteIds(saved,{...workspace,revision:4},pending),["a"]);
 const receipt={kind:"favorite-mutation-receipt",workspace:{...workspace,revision:4},favorites:projectFavorites(["a","b"],["a","b"])};
 assert.equal(acceptsFavoriteReceipt(receipt,pending,saved),true);
 assert.equal(acceptsFavoriteReceipt({...receipt,workspace},pending,saved),false);
 assert.equal(acceptsFavoriteReceipt({...receipt,workspace:{...receipt.workspace,sessionId:"other"}},pending,saved),false);
 assert.equal(acceptsFavoriteReceipt({...receipt,favorites:{...receipt.favorites,propertyIds:["b"]}},pending,saved),false);
 assert.equal(acceptsFavoriteReceipt({...receipt,favorites:{...receipt.favorites,propertyIds:["a","b","b"]}},pending,saved),false);
 const removing={workspace,propertyId:"a",favorite:false};
 assert.deepEqual(displayedFavoriteIds(saved,workspace,removing),[]);
 assert.equal(acceptsFavoriteReceipt({...receipt,favorites:projectFavorites([],["a","b"])},removing,saved),true);
});

test("two successive widget favorites survive a lost first mutation receipt",async()=>{
 const {persistFavorite}=await import("../clients/chatgpt/favorite-interaction.ts");
 const server=createHomeLensServer(),client=new Client({name:"favorite-recovery",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
 try{
  const time="2026-12-22T00:00:00Z";
  const result=await client.callTool({name:"submit_discovered_homes",arguments:{
    criteria:[{id:"beds",userText:"3 bedrooms",target:"3 bedrooms",importance:"must",field:"bedrooms",comparison:"at-least",threshold:3}],
    listings:[100,200].map(i=>({address:i+" Synthetic Rd",city:"Concord",state:"CA",source:{publisher:"Fixture",url:"https://example.org/"+i,observedAt:time},facts:[{label:"Beds",value:3},{label:"Status",value:"For sale"}]})),reviewedAt:time,skipSchoolResearch:true}});
  assert.ok(!result.isError);
  const start=result.structuredContent,ids=start.propertyResults.map(p=>p.canonicalProperty.id);
  const read=()=>client.callTool({name:"get_home_workspace",arguments:{sessionId:start.workspace.sessionId,presentation:"widget"}});
  const write=(pending)=>client.callTool({name:"refine_home_workspace",arguments:{sessionId:pending.workspace.sessionId,expectedRevision:pending.workspace.revision,presentation:"favorite-receipt",operations:[{type:"set-favorite",propertyId:pending.propertyId,favorite:pending.favorite}]}});
  const first={workspace:start.workspace,propertyId:ids[0],favorite:true};
  let writes=0,reads=0;
  const recovered=await persistFavorite(first,[],async()=>{writes++;const r=await write(first);assert.ok(!r.isError);throw Error("lost response");},async()=>{reads++;return read();});
  assert.equal(recovered.confirmed,true);assert.equal(writes,1);assert.equal(reads,1);
  const snapshot=recovered.result.structuredContent;
  assert.deepEqual(snapshot.favorites.propertyIds,[ids[0]]);
  const second={workspace:snapshot.workspace,propertyId:ids[1],favorite:true};
  const added=await persistFavorite(second,snapshot.favorites.propertyIds,()=>write(second),read);
  assert.equal(added.confirmed,true);
  assert.deepEqual(added.receipt.favorites.propertyIds,ids);
  const final=(await read()).structuredContent;
  assert.deepEqual(final.favorites.propertyIds,ids);assert.equal(final.properties.length,2);
  // A stale write must reload all authoritative favorites, not clear them.
  const stale=await persistFavorite({...first,favorite:false},[],()=>write({...first,favorite:false}),read);
  assert.equal(stale.confirmed,false);assert.deepEqual(stale.result.structuredContent.favorites.propertyIds,ids);
 }finally{await client.close();await server.close();}
});

test("unavailable favorite read never invents success or changes last acknowledged set",async()=>{
 const {persistFavorite}=await import("../clients/chatgpt/favorite-interaction.ts");
 const saved=["a"],pending={workspace:{sessionId:"s",revision:1},propertyId:"b",favorite:true};
 const outcome=await persistFavorite(pending,saved,async()=>{throw Error("timeout");},async()=>({isError:true}));
 assert.equal(outcome.confirmed,false);assert.equal(outcome.result,undefined);assert.deepEqual(saved,["a"]);
});
