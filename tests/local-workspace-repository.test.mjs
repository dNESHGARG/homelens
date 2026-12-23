import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomUUID} from "node:crypto";
import {createLocalWorkspaceRepository} from "../packages/data/src/local-workspace-repository.ts";
test("opt-in local store survives recreation, keeps revisions, isolation and expiry",()=>{
  const dir=mkdtempSync(join(tmpdir(),"homelens-fixture-")),id=randomUUID();
  let now=Date.now();const repo=()=>createLocalWorkspaceRepository(dir,v=>v,(_,v)=>v,{now:()=>now,ttlMs:100});
  try{
    repo().create(id,{revision:1,items:["fixture"]});
    assert.equal(statSync(join(dir,id+".json")).mode&0o777,0o600);
    const recovered=repo().read(id);assert.deepEqual(recovered,{revision:1,items:["fixture"]});
    recovered.items.push("changed");assert.deepEqual(repo().read(id).items,["fixture"]);
    repo().replace(id,1,{revision:2,items:["fixture","favorite"]});
    assert.throws(()=>repo().replace(id,1,{revision:2,items:[]}),/STALE/);
    now+=101;assert.equal(repo().read(id),undefined);
    assert.throws(()=>repo().read("../outside"),/Invalid workspace ID/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test("canonical workspace and favorites reopen in a new Node process",async()=>{
  const {execFileSync}=await import("node:child_process");
  const dir=mkdtempSync(join(tmpdir(),"homelens-restart-"));
  const module=new URL("../packages/application/src/home-workspace.ts",import.meta.url).href;
  const run=(script)=>JSON.parse(execFileSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",script],{encoding:"utf8",env:{...process.env,HL_RESTART_DIR:dir}}));
  const init='import {configureLocalWorkspaceRetention,submitDiscoveredHomes,refineHomeWorkspace,getHomeWorkspace} from '+JSON.stringify(module)+';configureLocalWorkspaceRetention(process.env.HL_RESTART_DIR);';
  try{
    const created=run(init+`const s=submitDiscoveredHomes({criteria:[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must",userText:"3 beds",target:"3 beds"}],listings:[{address:"100 Fixture Lane",city:"Oakland",state:"CA",source:{publisher:"Fixture",url:"https://example.org/fixture",observedAt:"2026-12-17T19:00:00.000Z"},facts:[{label:"Beds",value:3}]}],reviewedAt:"2026-12-17T19:00:00.000Z"}).structuredContent;const id=s.propertyResults[0].canonicalProperty.id;const r=refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:1,operations:[{type:"set-favorite",propertyId:id,favorite:true}]}).structuredContent;console.log(JSON.stringify({workspace:r.workspace,favorites:r.favorites,properties:r.properties}));`);
    const reopened=run(init+'const r=getHomeWorkspace({sessionId:'+JSON.stringify(created.workspace.sessionId)+'}).structuredContent;console.log(JSON.stringify({workspace:r.workspace,favorites:r.favorites,properties:r.properties}));');
    assert.deepEqual(reopened,created);assert.equal(reopened.workspace.persistence,"local-disk");
  }finally{rmSync(dir,{recursive:true,force:true});}
});
