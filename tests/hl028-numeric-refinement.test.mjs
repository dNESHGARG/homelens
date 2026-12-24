import {assessment} from "./fixtures/assessments.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";
const time="2026-12-19T09:00:00Z";
const property=(publisher,id)=>{
 const source={publisher,recordId:id,url:"https://example.org/"+id,observedAt:time};
 const claim=(key,value,category,extra={})=>({key,label:key,value,category,qualifier:"reported",source,...extra});
 return {source,address:"100 Synthetic Fixture Rd",city:"Example City",state:"CA",identity:{propertyScope:"single-home"},bedrooms:4,bathrooms:3,squareFeet:3006,garageSpaces:2,
 dossier:{claims:[claim("listingStatus","For sale","market"),assessment(claim("patio",true,"feature").source,{id:"patio",userText:"Patio",target:"Has a patio"},"supports","Enjoy morning coffee on the patio"),claim("askingPrice",1725000,"price",{units:"USD"})]}};
};
const manual={id:"address",userText:"100 Synthetic Fixture Rd",target:"100 Synthetic Fixture Rd",field:"qualitative",comparison:"requires-verification",importance:"must"};
const numeric=(id,field,threshold,importance="must")=>({id,field,comparison:"at-least",threshold,importance,userText:id,target:String(threshold)});
test("real MCP atomic refinement adds four numeric criteria and patio, preserves two source records and one grouped property",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"hl028-numeric",version:"1.0.0"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const properties=[property("Fixture A","a"),property("Fixture B","b")];
  const start=await call("submit_home_search",{properties,criteria:[manual],reviewedAt:time});
  assert.equal(start.propertyResults.length,1);
  const criteria=[numeric("beds","bedrooms",3),numeric("baths","bathrooms",3),numeric("area","squareFeet",2000),{id:"patio",field:"qualitative",comparison:"requires-verification",userText:"Patio",target:"Has a patio",importance:"must"},numeric("garage","garageSpaces",2,"prefer")];
  const args={sessionId:start.workspace.sessionId,expectedRevision:start.workspace.revision,operations:[{type:"remove",criterionId:"address"},...criteria.map(criterion=>({type:"add",criterion}))]};
  const invalid=await client.callTool({name:"refine_home_workspace",arguments:{...args,operations:[{type:"remove",criterionId:"address"},{type:"add",criterion:{...criteria[0],threshold:undefined}}]}});
  assert.equal(invalid.isError,true);assert.deepEqual(await call("get_home_workspace",{sessionId:start.workspace.sessionId}),start);
  const next=await call("refine_home_workspace",args);
  assert.equal(next.workspace.revision,start.workspace.revision+1);
  assert.equal(next.workspace.sessionId,start.workspace.sessionId);
  assert.deepEqual(next.properties,start.properties);
  assert.deepEqual(next.criteria,criteria);
  assert.equal(next.propertyResults.length,1);
  assert.equal(next.propertyResults[0].canonicalProperty.sourceRecordIds.length,2);
  assert.ok(next.propertyResults[0].decision.criteria.every(c=>c.status==="verified"));
  assert.equal(next.decisionView.counts.recommended,1);
  assert.deepEqual(await call("get_home_workspace",{sessionId:start.workspace.sessionId}),next);
 }finally{await client.close();await server.close();}
});
