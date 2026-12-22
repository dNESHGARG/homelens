import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
const template=JSON.parse(readFileSync(new URL("./fixtures/nearby-school-search.json",import.meta.url),"utf8"));
test("compact host receipt preserves exact report, full saved state, IDs, archive and text; no extra search",async()=>{
  const original=structuredClone(template);
  original.listings=Array.from({length:50},(_,i)=>{
    const p=structuredClone(template.listings[i%template.listings.length]);p.address=(100+i)+" Synthetic Fixture Rd";
    p.source.recordId="consumer-"+i;p.source.url="https://example.org/consumer/"+i;return p;
  });
  const input={...original,skipSchoolResearch:true,presentation:"consumer"};
  const server=createHomeLensServer(),client=new Client({name:"consumer-test",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content));return r;};
  try{
    const initial=await call("submit_discovered_homes",input),s=initial.structuredContent;
    assert.equal(s.kind,"home-consumer-receipt");assert.equal(s.propertyIndex.length,50);
    const key={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision};
    const full=await call("get_home_workspace",{sessionId:key.sessionId}),f=full.structuredContent;
    assert.deepEqual(s.workspace,f.workspace);assert.deepEqual(s.comparisonExport,f.comparisonExport);
    assert.equal(s.textPresentation.text,f.textPresentation.text);
    assert.ok(initial.content[0].text.includes(f.textPresentation.comparison.markdown));
    assert.deepEqual(s.propertyIndex.map(p=>p.id),f.textPresentation.properties.map(p=>p.id));
    assert.equal(f.properties.length,50);assert.equal(s.inventoryCoverage.entryCount,50);
    assert.ok(Buffer.byteLength(JSON.stringify(initial))<Buffer.byteLength(JSON.stringify(full))*.35,"Compact transport should eliminate duplicated audit graph");
    const report=await call("get_home_comparison",key);
    assert.equal(createHash("sha256").update(report.structuredContent.markdown).digest("hex"),s.comparisonExport.sha256);
    const debug=await call("get_home_input_debug",key);
    assert.deepEqual(debug.structuredContent.archive[0].arguments,input);
    const count=input.listings.reduce((n,p)=>n+p.facts.length,0);assert.equal(debug.structuredContent.lineage.canonicalPreserved,count);
    const favorite=await call("refine_home_workspace",{...key,operations:[{type:"set-favorite",propertyId:s.propertyIndex[0].id,favorite:true}],presentation:"favorite-receipt"});
    assert.deepEqual(favorite.structuredContent.favorites.propertyIds,[s.propertyIndex[0].id]);
    assert.equal(favorite.structuredContent.workspace.revision,key.expectedRevision+1);
    const next=await call("get_home_workspace",{sessionId:key.sessionId});assert.deepEqual(next.structuredContent.properties,f.properties);
  }finally{await client.close();await server.close();}
});

test("default and explicit research mode evaluate the same input identically and archive mode",async()=>{
  const server=createHomeLensServer(),client=new Client({name:"mode-parity",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content));return r.structuredContent;};
  try{
    const run=async discoveryMode=>{
      const input={...template,skipSchoolResearch:true,presentation:"consumer",discoveryMode};
      const result=await call("submit_discovered_homes",input);
      const key={sessionId:result.workspace.sessionId,expectedRevision:result.workspace.revision};
      const all=await call("get_home_workspace",{sessionId:key.sessionId});
      const report=await call("get_home_comparison",key);
      const debug=await call("get_home_input_debug",key);
      assert.deepEqual(debug.archive[0].arguments,input);
      return {properties:all.properties,criteria:all.criteria,decisions:all.propertyResults,
        inventory:all.textPresentation.inventory,report:report.markdown};
    };
    assert.deepEqual(await run("default"),await run("research"));
  }finally{await client.close();await server.close();}
});
