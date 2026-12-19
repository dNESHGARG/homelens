import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
const observedAt="2026-12-18T19:00:00Z";
const source=(publisher,recordId)=>({publisher,recordId,url:"https://example.org/"+encodeURIComponent(publisher)+"/"+encodeURIComponent(recordId),observedAt});
const id=s=>JSON.stringify([s.publisher,s.recordId]);
const identity=({publisher,recordId})=>({publisher,recordId});
const sources=[source("A:B","C"),source("A","B:C"),source("Synthetic","missing"),source("Synthetic","orphan"),source("Synthetic","metadata"),source("Synthetic","trace-only")];
const prop=(s,i)=>({source:s,address:(i+1)+" Fixture Rd",city:"Test City",state:"CA",bedrooms:3,bathrooms:3,squareFeet:2100,identity:{propertyScope:"single-home"},dossier:{claims:[{key:"listingStatus",label:"Status",category:"market",value:"For sale",qualifier:"reported",source:s}]}});
const manifest=(s,i)=>({address:(i+1)+" Fixture Rd",...identity(s),sourceUrl:s.url,observedAt,discoveredFields:["address","bedrooms"]});
const entry=(s,evidenceId,content)=>({source:s,evidenceId,content,contentStatus:"supplied",mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true});
const omitted={...entry(sources[1],"omission",""),contentStatus:"omitted",omittedReason:"retention-not-authorized"};delete omitted.content;
const input={properties:sources.slice(0,3).map(prop),reviewedAt:observedAt,criteria:[{id:"beds",userText:"3 beds",target:"3",importance:"must",field:"bedrooms",comparison:"at-least",threshold:3}],
 discoveryPasses:[{id:"native",kind:"broad",sourceLabel:"Native discovery",outcome:"limited",limitation:"Partial indexed results",candidates:[sources[0],sources[1],sources[4],sources[5]].map(identity)}],
 discoveryAudit:{coverageIncomplete:true,candidates:[manifest(sources[0],0),manifest(sources[1],1),{...manifest(sources[4],4),omittedReason:"Only address available"}]},
 rawEvidence:[entry(sources[0],"supplied","Bedrooms: 3"),omitted,entry({...sources[2],url:"https://example.org/wrong"},"wrong-url","Bedrooms: 5"),entry(sources[3],"orphan","Bedrooms: 5")]
};
test("actual MCP handoff separates received, explicitly omitted, absent, unlinked and trace-only source records; repairs preserve observations and revision",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"hl027-handoff",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const started=await call("submit_home_search",input);
  const h=started.discoveryHandoff;
  assert.deepEqual(h.counts,{reportedIdentities:5,retainedIdentities:4,missingManifest:1,missingPassTrace:1,traceOnly:1,rawSupplied:1,rawOmittedOnly:1,rawNotReported:2});
  assert.equal(h.manifestMarkedIncomplete,true);
  assert.equal(h.marketCoverage,"unknown");
  const row=s=>h.records.find(r=>r.sourceRecordId===id(s));
  assert.equal(row(sources[0]).rawStatus,"supplied");
  assert.equal(row(sources[1]).rawStatus,"omitted");
  assert.deepEqual(row(sources[1]).omittedEvidence,[{evidenceId:"omission",reason:"retention-not-authorized"}]);
  assert.equal(row(sources[2]).rawStatus,"not-reported");
  assert.equal(row(sources[4]).disposition,"metadata-only");
  assert.equal(row(sources[5]).disposition,"trace-only");
  assert.deepEqual(h.unlinkedEvidence.map(e=>e.reason),["source-url-conflict","unknown-source-identity"]);
  assert.equal(started.discoveryReceipt.unaccounted.length,1);
  // Repair from newly supplied original evidence; the missing reason was not guessed.
  const next=await call("refine_home_workspace",{sessionId:started.workspace.sessionId,expectedRevision:started.workspace.revision,operations:[
   {type:"append-discovery",candidates:[manifest(sources[2],2),{...manifest(sources[5],5),omittedReason:"Only address available"}],passes:[{id:"targeted",kind:"targeted",sourceLabel:"Native discovery",outcome:"completed",candidates:[identity(sources[2])]}]},
   {type:"append-raw-evidence",entries:[entry(sources[2],"correct","Bedrooms: 3")]}
  ]});
  assert.equal(next.workspace.sessionId,started.workspace.sessionId);
  assert.equal(next.workspace.revision,started.workspace.revision+1);
  assert.equal(next.discoveryHandoff.counts.rawSupplied,2);
  assert.equal(next.discoveryHandoff.counts.traceOnly,0);
  assert.equal(next.discoveryHandoff.counts.missingManifest,0);
  assert.equal(next.discoveryHandoff.counts.missingPassTrace,0);
  assert.equal(next.discoveryHandoff.manifestMarkedIncomplete,true);
  assert.deepEqual(next.properties,started.properties);
  assert.deepEqual(next.propertyResults,started.propertyResults);
  assert.equal(next.rawEvidenceReceipt.retained,5);
  assert.deepEqual(await call("get_home_workspace",{sessionId:next.workspace.sessionId}),next);
  const legacy=await call("submit_home_search",{properties:input.properties,criteria:input.criteria,reviewedAt:observedAt});
  assert.equal(legacy.discoveryHandoff.counts.rawNotReported,3);
  assert.equal(legacy.discoveryHandoff.manifestReported,false);
  assert.equal(legacy.rawEvidenceReceipt.status,"not-supplied");
  assert.deepEqual(legacy.propertyResults,started.propertyResults);
 }finally{await client.close();await server.close();}
});
