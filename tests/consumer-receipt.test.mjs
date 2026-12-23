import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {workspacePayloadMetrics} from "../apps/mcp-server/src/workspace-receipt.ts";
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


test("compact transport returns canonical text once, preserves report bytes and archives and supports favorites",async()=>{
  const original=structuredClone(template);
  original.listings=Array.from({length:50},(_,i)=>{
    const p=structuredClone(template.listings[i%template.listings.length]);p.address=(100+i)+" Compact Synthetic Fixture Rd";
    p.source.recordId="compact-"+i;p.source.url="https://example.org/compact/"+i;return p;
  });
  const nativeText="Synthetic public-facing debug response (α)\n".repeat(100);
  const input={...original,discoveryMode:"default",skipSchoolResearch:false,chatgptResponse:{status:"complete",provenance:"native-response",text:nativeText,retentionAuthorized:true}};
  const server=createHomeLensServer(),client=new Client({name:"compact-test",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content));return r;};
  try{
    const old=await call("submit_discovered_homes",{...input,presentation:"consumer"});
    const initial=await call("submit_discovered_homes",{...input,presentation:"compact"}),s=initial.structuredContent;
    assert.equal(s.kind,"home-compact-receipt");assert.equal(s.propertyIndex.length,50);assert.equal(s.inventoryCoverage.entryCount,50);
    assert.equal(s.textPresentation,undefined);assert.equal(s.properties,undefined);
    assert.ok(s.schoolResearch.automatic.length>0,"explicit school preference still produces server-side research tasks");
    assert.doesNotMatch(initial.content[0].text,/NEARBY SCHOOL LOOKUP/);
    assert.match(initial.content[0].text,/Use the attached exact revision-bound MCP resource first/);
    assert.equal(initial.content.find(block=>block.type==="resource_link").uri,s.comparisonExport.uri);
    assert.ok(initial.content.every(block=>block.type!=="text"||!block.text.includes(nativeText)),"exact archived debug text must not echo into compact transport");
    assert.deepEqual(s.chatgptDebugReceipt.entries[0].sha256,createHash("sha256").update(nativeText).digest("hex"));
    const key={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision};
    const full=(await call("get_home_workspace",{sessionId:key.sessionId})).structuredContent;
    assert.equal(full.properties.length,50);assert.deepEqual(s.comparisonExport,full.comparisonExport);
    for(const key of ["automatic","requested"])assert.deepEqual(s.schoolResearch[key],full.schoolResearch[key].map(({propertyId,address,levels,coveredLevels})=>({propertyId,address,levels,coveredLevels})));
    assert.ok(initial.content[0].text.endsWith(full.textPresentation.text));
    assert.ok(initial.content[0].text.includes(full.textPresentation.comparison.markdown));
    for(const row of full.textPresentation.comparison.rows)assert.ok(initial.content[0].text.includes(row.cells[0]));
    assert.deepEqual(s.propertyIndex.map(p=>p.id),full.textPresentation.properties.map(p=>p.id));
    assert.ok(Buffer.byteLength(JSON.stringify(initial))<Buffer.byteLength(JSON.stringify(old))*.80,"compact must materially reduce bytes even while retaining complete canonical inventory");
    const metrics=workspacePayloadMetrics(initial,{...input,presentation:"compact"});
    assert.equal(metrics.requestBytes,Buffer.byteLength(JSON.stringify({...input,presentation:"compact"}),"utf8"));
    assert.equal(metrics.responseBytes,Buffer.byteLength(JSON.stringify(initial),"utf8"));
    assert.equal(metrics.responseContentBytes,Buffer.byteLength(JSON.stringify(initial.content),"utf8"));
    assert.equal(metrics.responseStructuredBytes,Buffer.byteLength(JSON.stringify(s),"utf8"));
    const report=await call("get_home_comparison",key);
    assert.equal(createHash("sha256").update(report.structuredContent.markdown).digest("hex"),s.comparisonExport.sha256);
    assert.equal(Buffer.byteLength(report.structuredContent.markdown,"utf8"),s.comparisonExport.bytes);
    const archive=await call("get_home_input_debug",key);
    assert.deepEqual(archive.structuredContent.archive[0].arguments,{...input,presentation:"compact"});
    const factCount=input.listings.reduce((n,p)=>n+p.facts.length,0);
    assert.equal(archive.structuredContent.lineage.canonicalPreserved,factCount);
    assert.equal(archive.structuredContent.lineage.presentationPreserved,factCount);
    const debug=await call("get_home_discovery_debug",key);
    assert.equal(debug.structuredContent.archive[0].text,nativeText);
    const favorite=await call("refine_home_workspace",{...key,operations:[{type:"set-favorite",propertyId:s.propertyIndex[0].id,favorite:true}],presentation:"favorite-receipt"});
    assert.deepEqual(favorite.structuredContent.favorites.propertyIds,[s.propertyIndex[0].id]);
    const next=await call("get_home_workspace",{sessionId:key.sessionId});assert.deepEqual(next.structuredContent.properties,full.properties);
  }finally{await client.close();await server.close();}
});
