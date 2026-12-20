import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
import {normalizeLightweightBatch} from "../packages/application/src/lightweight-discovery.ts";
const time="2026-12-19T09:00:00Z";
const source={publisher:"Fixture",url:"https://example.org/a",observedAt:time};
const listing={address:"100 Synthetic Fixture Rd",city:"Example City",state:"CA",source,facts:[
  {label:"Beds",value:"4"},{label:"Baths",value:3},{label:"Living area",value:"2,100 sq ft"},
  {label:"Asking price",value:895000,units:"USD"},{label:"Listing status",value:"For sale"},
  {label:"School rating",value:"9/10"},{label:"Garden",value:"Mature fruit trees"},
  {label:"Garden",value:"Front garden not described",qualifier:"unverified"}
]};
const criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"},
 {id:"school",field:"qualitative",comparison:"requires-verification",userText:"Good school",target:"Good school",importance:"must"}];
test("lightweight ingestion preserves exact original facts, unknown labels and contradictions",()=>{
 const batch=normalizeLightweightBatch({listings:[listing]});
 const p=batch.properties[0], claims=p.dossier.claims;
 assert.equal(claims.length,listing.facts.length);
 assert.equal(claims[0].value,4);assert.equal(claims[0].originalValue,"4");
 assert.equal(claims[2].value,2100);assert.equal(claims[2].originalValue,"2,100 sq ft");
 assert.equal(claims[2].units,"sq ft");
 assert.equal(claims[5].key,"sourceFact");assert.equal(claims[5].label,"School rating");
 assert.equal(claims[7].qualifier,"unverified");
 assert.match(p.source.recordId,/^url:/);
 assert.deepEqual(batch,normalizeLightweightBatch({listings:[listing]}));
 assert.equal(batch.rawEvidence.length,0);
 assert.throws(()=>normalizeLightweightBatch({listings:[listing,listing]}),/Duplicate listing/);
});
test("actual MCP default path shares revisioned workspace, preserves facts and accepts discovery enrichment",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"lightweight-test",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const start=await call("submit_discovered_homes",{criteria,reviewedAt:time,listings:[listing],searchContext:{questions:[{question:"What school rating is acceptable?"}]}});
  assert.equal(start.properties.length,1);
  assert.equal(start.propertyResults[0].decision.criteria[0].status,"verified");
  assert.equal(start.propertyResults[0].decision.criteria[1].status,"unknown");
  assert.equal(start.decisionView.counts.recommended,0);
  const additional={...listing,facts:[{label:"Lot area",value:"0.28 acres"}]};
  const op={type:"ingest-discovery",listings:[additional,{...listing,address:"200 Synthetic Fixture Rd",source:{...source,url:"https://example.org/b"}}],searchContext:{observations:[]}};
  const next=await call("refine_home_workspace",{sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[op]});
  assert.equal(next.workspace.sessionId,start.workspace.sessionId);
  assert.deepEqual(next.criteria,start.criteria);
  assert.equal(next.properties.length,2);
  assert.equal(next.properties[0].dossier.claims.length,listing.facts.length+1);
  assert.deepEqual(next.searchContext,start.searchContext);
  const replay=await call("refine_home_workspace",{sessionId:next.workspace.sessionId,expectedRevision:next.workspace.revision,operations:[op]});
  assert.deepEqual(replay.properties,next.properties);
  assert.deepEqual(await call("get_home_workspace",{sessionId:next.workspace.sessionId}),replay);
 }finally{await client.close();await server.close();}
});
