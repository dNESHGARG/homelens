import test from "node:test";
import assert from "node:assert/strict";
import {randomBytes,randomUUID} from "node:crypto";
import {createRedisWorkspaceStore,workspaceRedisConfig} from "../packages/data/src/redis-workspace-repository.ts";
import {createScopedWorkspaceRepository} from "../packages/data/src/scoped-workspace-repository.ts";
import {configureRedisWorkspaceRetention} from "../packages/application/src/home-workspace.ts";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";

// Offline REST test double of the atomic Lua contract. No external credentials/network.
// Stores the actual encrypted wire payload, never a decrypted fixture.
function fakeRedis(){
  const records=new Map(),calls=[];
  let now=0,fail,loseAck=false;
  const fetcher=async(url,init)=>{
    const cmd=JSON.parse(init.body);calls.push(cmd);
    assert.equal(url,"https://redis.example.org/");
    assert.equal(init.headers.Authorization,"Bearer fixture-secret");
    assert.equal(cmd[0],"EVAL");assert.equal(cmd[2],2);
    const [,script,,key,index,mode,ttl,capacity,expected,record]=cmd;
    assert.match(script,/redis.call\('TIME'\)/);
    assert.match(script,/ZREMRANGEBYSCORE/);
    assert.match(index,/\{workspaces\}:index$/);
    assert.match(key,/\{workspaces\}:[a-f0-9]{64}$/);
    if(fail)throw new Error("do not expose fixture-secret");
    for(const [k,v] of records)if(v.expiry<=now)records.delete(k);
    const old=records.get(key);
    const result=mode==="read"?(!old?["missing"]:["ok",old.record]):
      expected===0&&old?["stale"]:expected!==0&&!old?["missing"]:
      expected!==0&&Number(old.record.split(":")[0])!==expected?["stale"]:
      !old&&records.size>=capacity?["capacity"]:["ok"];
    if(result[0]==="ok")records.set(key,{record:mode==="read"?old.record:record,expiry:now+ttl});
    if(mode==="write"&&loseAck){loseAck=false;throw new Error("ack lost");}
    return new Response(JSON.stringify({result}));
  };
  const config={url:"https://redis.example.org",token:"fixture-secret",encryptionKey:randomBytes(32).toString("base64"),fetcher,ttlMs:100,capacity:2};
  return {config,records,calls,advance:n=>now+=n,fail:v=>fail=v,loseAck:()=>loseAck=true};
}
test("encrypted REST workspace survives adapter recreation, has inactivity TTL and rejects stale/capacity writes",async()=>{
  const f=fakeRedis(),id=randomUUID(),other=randomUUID();
  const a=createRedisWorkspaceStore(f.config),b=createRedisWorkspaceStore(f.config);
  const val={revision:1,address:"Synthetic confidential address",favorites:[]};
  await a.commit(id,0,val);
  assert.equal(f.calls.length,1);
  assert.ok(!JSON.stringify(f.calls).includes(val.address));
  assert.ok(!JSON.stringify(f.calls).includes(id));
  const copy=await b.read(id);assert.deepEqual(copy,val);copy.favorites.push("x");
  assert.deepEqual(await a.read(id),val);
  await b.commit(id,1,{...val,revision:2,favorites:["x"]});
  await assert.rejects(a.commit(id,1,{...val,revision:2}),{code:"STALE_WORKSPACE_REVISION"});
  await b.commit(other,0,val);
  await assert.rejects(a.commit(randomUUID(),0,val),{code:"WORKSPACE_STORAGE_LIMIT"});
  f.advance(80);assert.equal((await a.read(id)).revision,2);
  f.advance(30);assert.equal(await b.read(other),undefined);assert.equal((await b.read(id)).revision,2);
  f.advance(101);assert.equal(await a.read(id),undefined);
  await assert.rejects(a.commit(id,2,{...val,revision:3}),{code:"WORKSPACE_UNAVAILABLE"});
});
test("scope isolation, atomic multi-revision commit, rollback, no fallback, ambiguous acknowledgement",async()=>{
  const f=fakeRedis(),store=createRedisWorkspaceStore(f.config);
  const scope=createScopedWorkspaceRepository(store,v=>v,(_,v)=>v);
  const id=randomUUID();
  assert.throws(()=>scope.repo.read(id),/operation scope/);
  await scope.run(undefined,async()=>{
    scope.repo.create(id,{revision:1,n:0});
    await Promise.resolve();
    scope.repo.replace(id,1,{revision:2,n:1});
  });
  assert.equal(f.calls.length,1);
  assert.deepEqual(await store.read(id),{revision:2,n:1});
  const failed=await scope.run(id,()=>{scope.repo.replace(id,2,{revision:3,n:2});return {isError:true};});
  assert.equal(failed.isError,true);assert.equal((await store.read(id)).revision,2);
  let release;const gate=new Promise(r=>release=r);let entered;const ready=new Promise(r=>entered=r);
  const late=scope.run(id,async()=>{scope.repo.replace(id,2,{revision:3,n:9});entered();await gate;});
  await ready;
  await scope.run(id,()=>scope.repo.replace(id,2,{revision:3,n:3}));
  release();await assert.rejects(late,{code:"STALE_WORKSPACE_REVISION"});
  assert.equal((await store.read(id)).n,3);
  f.loseAck();await assert.rejects(scope.run(id,()=>scope.repo.replace(id,3,{revision:4,n:4})),{code:"WORKSPACE_COMMIT_UNCERTAIN"});
  assert.equal((await store.read(id)).revision,4);
  f.fail(true);await assert.rejects(scope.run(id,()=>assert.fail("must not invoke operation")),{code:"WORKSPACE_STORAGE_UNAVAILABLE"});
  f.fail(false);
  const row=[...f.records.values()][0];row.record=row.record.slice(0,-8)+"AAAAAAAA";
  await assert.rejects(store.read(id),{code:"WORKSPACE_STORAGE_UNAVAILABLE"});
});
test("Redis configuration is opt-in and rejects absent consent or ambiguous local settings",()=>{
  assert.equal(workspaceRedisConfig({}),undefined);
  assert.throws(()=>workspaceRedisConfig({HOMELENS_WORKSPACE_REDIS:"1"}),/authorization/);
  assert.throws(()=>workspaceRedisConfig({HOMELENS_WORKSPACE_REDIS:"1",HOMELENS_LOCAL_WORKSPACE_DIR:"/tmp/path"}),/either/);
  assert.throws(()=>createRedisWorkspaceStore({url:"http://example.org",token:"t",encryptionKey:"bad"}),/HTTPS/);
  assert.throws(()=>createRedisWorkspaceStore({url:"https://example.org",token:"t",encryptionKey:"bad"}),/key/);
});
test("MCP save, reopen, favorite, show and comparison via fresh configured repository",async()=>{
  const f=fakeRedis();
  const call=async(name,args)=>{
    // Recreate the repository and MCP connection each time; no workspace retained in process.
    configureRedisWorkspaceRetention(f.config);
    const server=createHomeLensServer(),client=new Client({name:"redis-fixture",version:"1.0.0"});
    const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
    try{await client.connect(ct);return await client.callTool({name,arguments:args});}
    finally{await client.close();await server.close();}
  };
  const time="2026-12-19T09:00:00Z";
  const created=await call("submit_discovered_homes",{presentation:"widget-preparation",criteria:[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"}],reviewedAt:time,listings:[{address:"100 Synthetic Fixture Rd",city:"Fixture City",state:"CA",source:{publisher:"Fixture",url:"https://example.org/fixture",observedAt:time},facts:[{label:"Beds",value:3},{label:"Listing status",value:"For sale"}]}]});
  assert.ok(!created.isError,JSON.stringify(created));const {sessionId}=created.structuredContent.workspace;
  assert.equal(created.structuredContent.workspace.persistence,"redis");
  const reopened=await call("get_home_workspace",{sessionId});assert.ok(!reopened.isError,JSON.stringify(reopened));
  const propertyId=reopened.structuredContent.propertyResults[0].canonicalProperty.id;
  const refined=await call("refine_home_workspace",{sessionId,expectedRevision:1,operations:[{type:"set-favorite",propertyId,favorite:true}],presentation:"favorite-receipt"});
  assert.ok(!refined.isError,JSON.stringify(refined));assert.equal(refined.structuredContent.workspace.revision,2);
  const widget=await call("show_home_workspace",{sessionId});assert.ok(!widget.isError,JSON.stringify(widget));assert.equal(widget.structuredContent.workspace.revision,2);
  assert.deepEqual(widget._meta.homeLensWidgetData.favorites.propertyIds,[propertyId]);
  const comparison=await call("get_home_comparison",{sessionId,expectedRevision:2});assert.ok(!comparison.isError,JSON.stringify(comparison));
  const stale=await call("refine_home_workspace",{sessionId,expectedRevision:1,operations:[{type:"set-favorite",propertyId,favorite:false}]});
  assert.equal(stale.structuredContent.code,"STALE_WORKSPACE_REVISION");
  assert.equal((await call("get_homelens_runtime",{})).structuredContent.persistence,"redis");
  f.fail(true);
  const failure=await call("get_home_workspace",{sessionId});assert.equal(failure.structuredContent.code,"WORKSPACE_STORAGE_UNAVAILABLE");
  assert.doesNotMatch(JSON.stringify(failure),/fixture-secret/);
});
