import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {workspaceError} from "../apps/mcp-server/src/workspace-receipt.ts";
import {z} from "zod";
const time="2026-12-24T18:00:00Z",later="2026-12-24T19:00:00Z";
const listing=(n,observedAt=time,extra={})=>({address:`${n} Synthetic Fixture Rd`,city:"Oakland",state:"CA",
  source:{publisher:"Offline Fixture",recordId:`fixture-${n}`,url:`https://example.org/listing/${n}`,observedAt},
  coordinates:{latitude:37.8,longitude:-122.2},
  photo:{url:`https://example.org/photo/${n}.jpg`,sourceUrl:`https://example.org/listing/${n}`,attribution:"Fixture",displayAuthorized:true},
  facts:[{label:"Beds",value:3},{label:"Baths",value:3},{label:"Status",value:"For sale"},{label:"Asking price",value:1200000,units:"USD"}],...extra});
const criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"},
  {id:"baths",field:"bathrooms",comparison:"at-least",threshold:3,userText:"3 bathrooms",target:"3 bathrooms",importance:"must"},
  {id:"budget",field:"askingPrice",comparison:"at-most",threshold:1250000,userText:"Purchase budget",target:"Purchase budget",importance:"must"}];
async function withWorkspace(fn){
  const server=createHomeLensServer(),client=new Client({name:"hl057-offline",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  try{
    const call=(name,args)=>client.callTool({name,arguments:args});
    const ok=async(name,args)=>{const r=await call(name,args);assert.equal(r.isError??false,false,JSON.stringify(r.content));return r.structuredContent;};
    const start=await ok("submit_discovered_homes",{listings:[listing(100)],criteria,reviewedAt:time,presentation:"widget-preparation",chatgptResponse:{status:"unavailable",reason:"Synthetic offline fixture"}});
    const sessionId=start.workspace.sessionId;
    const update=await ok("refine_home_workspace",{sessionId,expectedRevision:1,presentation:"compact",operations:[{type:"set-numeric-threshold",criterionId:"budget",threshold:1500000,userText:"Purchase budget at most $1.5M",target:"$1.5M"}]});
    assert.equal(update.workspace.revision,2);assert.equal(update.propertyEntries,1);
    const inspect=()=>ok("get_home_workspace_state",{sessionId});
    const full=()=>ok("get_home_workspace",{sessionId});
    const append=(listings)=>call("refine_home_workspace",{sessionId,expectedRevision:2,presentation:"widget-preparation",operations:[{type:"ingest-discovery",listings}]});
    await fn({append,inspect,full});
  }finally{await client.close();await server.close();}
}
test("HL-057 revision 2 import succeeds with a repeated unchanged point and two new homes",()=>withWorkspace(async({append,inspect,full})=>{
  const before=await full();const savedPoint=before.properties[0].dossier.coordinates;
  const response=await append([listing(100,later),listing(200,later),listing(300,later)]);
  assert.equal(response.isError??false,false,JSON.stringify(response.content));
  const state=await inspect();assert.equal(state.workspace.revision,3);assert.equal(state.sourceRecords,3);
  assert.equal(state.criteria.find(c=>c.id==="budget").threshold,1500000);
  const after=await full();assert.deepEqual(after.properties.find(p=>p.source.recordId==="fixture-100").dossier.coordinates,savedPoint);
  assert.ok(after.properties.find(p=>p.source.recordId==="fixture-100").dossier.claims.some(c=>c.source.observedAt===later));
}));
test("HL-057 conflicting record, duplicate identity, and changed point fail atomically with safe actionable errors",()=>withWorkspace(async({append,inspect})=>{
  for(const [listings,code,field,index] of [
    [[listing(200),listing(100,later,{address:"999 Conflicting Fixture Rd"}),listing(300)],"IMPORT_SOURCE_IDENTITY_CONFLICT","address",1],
    [[listing(200),listing(200),listing(300)],"IMPORT_DUPLICATE_LISTING","source.recordId",1],
    [[listing(200),listing(100,later,{coordinates:{latitude:38,longitude:-122.2}}),listing(300)],"IMPORT_COORDINATES_CONFLICT","coordinates",1],
    [[listing(200),listing(100,later,{photo:{...listing(100).photo,url:"https://example.org/photo/changed.jpg"}}),listing(300)],"IMPORT_PHOTO_CONFLICT","photo",1],
    [[listing(200),listing(100,later,{facts:Array.from({length:77},(_,i)=>({label:`Fixture fact ${i}`,value:i}))}),listing(300)],"IMPORT_CLAIM_CAPACITY","facts",1]
  ]){
    const r=await append(listings);assert.ok(r.isError,JSON.stringify(r));
    const error=r.structuredContent;
    assert.equal(error.code,code,JSON.stringify(r.content));assert.equal(error.saved,false);
    assert.deepEqual(error.details,{listingIndex:index,field});assert.equal(error.currentRevision,2);
    assert.ok(r.content[0].text.includes("Listing 2"));assert.ok(!JSON.stringify(error).includes("999 Conflicting Fixture Rd"));
    const state=await inspect();assert.equal(state.workspace.revision,2);assert.equal(state.sourceRecords,1);
    assert.equal(state.criteria.find(c=>c.id==="budget").threshold,1500000);
  }
}));
test("HL-057 validation diagnostics identify the failing listing without exposing source content",()=>withWorkspace(async({append,inspect})=>{
  const invalid=listing(300,later,{facts:[{label:"Secret fixture",value:"    "}]});
  const r=await append([listing(200),listing(100,later),invalid]);assert.ok(r.isError,JSON.stringify(r));
  const e=r.structuredContent;assert.equal(e.code,"WORKSPACE_VALIDATION_FAILED");assert.equal(e.currentRevision,2);assert.equal(e.saved,false);
  assert.deepEqual(e.details.issues[0].path.slice(0,2),["listings",2]);
  assert.ok(!JSON.stringify(r).includes("Secret fixture"));
  const state=await inspect();assert.equal(state.sourceRecords,1);assert.equal(state.workspace.revision,2);
  const privateError=new z.ZodError([{code:"custom",path:["secret-field-name"],message:"secret value"}]);
  const safe=workspaceError({sessionId:"missing",expectedRevision:2},privateError);
  assert.equal(safe.structuredContent.code,"WORKSPACE_VALIDATION_FAILED");assert.ok(!JSON.stringify(safe).includes("secret"));
}));
