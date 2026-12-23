// Offline, synthetic MCP performance benchmark; no network or private listings.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {performance} from "node:perf_hooks";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
const template=JSON.parse(readFileSync(new URL("../tests/fixtures/nearby-school-search.json",import.meta.url),"utf8"));
const repetitions=Number(process.env.HOMELENS_BENCH_REPETITIONS??5);
assert.ok(Number.isInteger(repetitions)&&repetitions>=2&&repetitions<=30);
const percentile=(values,p)=>Math.round([...values].sort((a,b)=>a-b)[Math.ceil(values.length*p)-1]*10)/10;
const summary=values=>({medianMs:percentile(values,.5),p95Ms:percentile(values,.95)});
const bytes=result=>Buffer.byteLength(JSON.stringify(result));
const hash=value=>createHash("sha256").update(value,"utf8").digest("hex");
globalThis.fetch=async()=>{throw new Error("Benchmark forbids network");};
const server=createHomeLensServer(), client=new Client({name:"synthetic-workspace-benchmark",version:"1"});
const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
const call=async(name,args)=>{
  const started=performance.now(), result=await client.callTool({name,arguments:args});
  const elapsed=performance.now()-started;assert.ok(!result.isError,JSON.stringify(result.content));
  return {result,elapsed};
};
try{
  for(const size of [10,50,100]) for(const presentation of ["full","consumer","compact"]){
    const listings=Array.from({length:size},(_,i)=>{
      const item=structuredClone(template.listings[i%template.listings.length]);
      item.address=(100+i)+" Synthetic Benchmark Rd";item.source.recordId="benchmark-"+i;item.source.url="https://example.org/benchmark/"+i;return item;
    });
    const input={...template,listings,skipSchoolResearch:true,presentation};
    const timings={submit:[],widgetRead:[],report:[]};let sizes;
    for(let i=-1;i<repetitions;i++){
      const initial=await call("submit_discovered_homes",input),s=initial.result.structuredContent;
      const key={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision};
      const widget=await call("get_home_workspace",{sessionId:key.sessionId,presentation:"widget"});
      const report=await call("get_home_comparison",key);
      assert.equal(widget.result.structuredContent.properties.length,size);
      assert.equal(report.result.structuredContent.comparisonExport.propertyEntries,size);
      if(presentation!=="full"){
        assert.equal(s.propertyIndex.length,size);
        assert.equal(s.inventoryCoverage.entryCount,size);
        if(presentation==="consumer")assert.equal(s.textPresentation.inventoryCoverage.entryCount,size);
        else assert.equal(s.textPresentation,undefined);
      }else{
        assert.equal(s.properties.length,size);
        assert.equal(s.textPresentation.inventory.length,size);
        assert.deepEqual(widget.result.structuredContent.propertyResults,s.propertyResults);
      }
      assert.equal(hash(report.result.structuredContent.markdown),s.comparisonExport.sha256);
      assert.equal(report.result.structuredContent.comparisonExport.bytes,s.comparisonExport.bytes);
      if(i>=0){timings.submit.push(initial.elapsed);timings.widgetRead.push(widget.elapsed);timings.report.push(report.elapsed);}
      sizes={request:bytes(input),submit:bytes(initial.result),submitContent:bytes(initial.result.content),submitStructured:bytes(s),widgetRead:bytes(widget.result),report:bytes(report.result)};
    }
    console.log(JSON.stringify({records:size,presentation,repetitions,scope:"in-memory MCP; no live discovery, school provider, TLS or browser",...Object.fromEntries(Object.entries(timings).map(([k,v])=>[k,summary(v)])),serializedBytes:sizes}));
  }
}finally{await client.close();await server.close();}
