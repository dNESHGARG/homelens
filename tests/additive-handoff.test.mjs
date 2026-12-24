import test from "node:test";
import assert from "node:assert/strict";
import {marketValue} from "../packages/application/src/claim-semantics.ts";
import {submitHomeSearch,refineHomeWorkspace} from "../packages/application/src/home-workspace.ts";
import {assessment} from "./fixtures/assessments.mjs";
const time="2026-12-18T19:00:00Z";
const source={publisher:"Synthetic source",recordId:"fixture",url:"https://example.org/fixture",observedAt:time};
const address="123 Fixture Road, Test City, CA 90001";
const garden={id:"garden",userText:"Front and rear gardens",target:"Front and rear gardens",importance:"must",field:"qualitative",comparison:"requires-verification"};
const school={id:"school",userText:"Good elementary schools",target:"Good elementary schools",importance:"must",field:"qualitative",comparison:"requires-verification"};
const baths={id:"bath",userText:"At least three bathrooms",target:"3",importance:"must",field:"bathrooms",comparison:"at-least",threshold:3};
const claim=(key,value,category,extra={})=>({key,label:key,value,category,source,qualifier:"reported",...extra});
const gardenClaim={...assessment(source,garden,"unknown","Landscaped rear garden"),observationId:"a"};
const schoolClaim={...assessment(source,school,"unknown","Fixture Elementary, assigned K-5, 9/10"),observationId:"b"};
const property={address,city:"Test City",state:"CA",source,dossier:{claims:[claim("listingStatus","For sale","market"),claim("listingBathrooms",3,"physical"),gardenClaim]}};
const candidate={address,publisher:source.publisher,recordId:source.recordId,discoveredFields:["criterionAssessment"],acquiredClaims:[
 {id:"a",key:"criterionAssessment",disposition:"transferable"},{id:"b",key:"criterionAssessment",disposition:"transferable"}]};
const pass=(kind)=>({id:kind,kind,sourceLabel:"Synthetic source",query:"Actual fixture query",outcome:"completed",candidates:[{publisher:source.publisher,recordId:source.recordId}]});
const raw={evidenceId:"address",source,mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true,contentStatus:"supplied",content:address};
const submit=(p=property)=>submitHomeSearch({properties:[p],criteria:[garden,school,baths],reviewedAt:time,discoveryAudit:{candidates:[candidate]},discoveryPasses:["broad","targeted","complementary"].map(pass),rawEvidence:[raw]}).structuredContent;
test("terminal status badges with dates and amounts normalize without treating prose as status",()=>{
 for(const v of ["SOLD DEC 3, 2026","Sold on Oct 5, 2026","Sold on oct 2026","Sold for $1,290,000","Sold Dec 3, 2026 for $1.5M"])assert.equal(marketValue(v),"sold",v);
 for(const v of ["Off market jul 2025 for $1.5M","Off Market May 2019 for $1.1M"])assert.equal(marketValue(v),"off-market",v);
 for(const v of ["Previously sold in December 2026, now for sale","not sold","sold nearby","off market unless buyer agrees"])assert.equal(marketValue(v),null,v);
});
test("repeated field keys cannot mask missing acquired observations; address-only is not factual evidence",()=>{
 const s=submit();
 assert.equal(s.acquisitionReceipt.declaredObservations,2);
 assert.equal(s.acquisitionReceipt.retained,1);
 assert.equal(s.acquisitionReceipt.missing,1);
 assert.deepEqual(s.handoffQuality.addressOnlyEntries,["address"]);
 assert.equal(s.evidenceExtraction.observationCount,0);
 assert.equal(s.workspace.phase,"partial");
 assert.equal(s.discoveryReceipt.passes[0].query,"Actual fixture query");
 assert.equal(s.decisionView.counts.recommended,0);
 const explain=s.decisionView.presentation.explanations[0];
 assert.equal(explain.listingFacts.bathrooms,3);
 assert.ok(explain.materialObservations.some(o=>o.text==="Landscaped rear garden"&&o.status==="unknown"));
 const next=refineHomeWorkspace({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"attach-evidence",propertyPublisher:source.publisher,propertySourceId:source.recordId,claim:schoolClaim}]}).structuredContent;
 assert.equal(next.acquisitionReceipt.retained,2);
 assert.equal(next.acquisitionReceipt.missing,0);
 assert.equal(next.decisionView.counts.recommended,0);
 assert.ok(next.decisionView.presentation.explanations[0].materialObservations.some(o=>o.text.includes("9/10")&&o.status==="unknown"));
});
test("terminal label excludes property from recommendation without changing whole-property count",()=>{
 const p={...property,dossier:{claims:[claim("listingStatus","Sold on Oct 5, 2026","market"),claim("listingBathrooms",3,"physical"),claim("askingPrice",1200000,"price",{units:"USD",qualifier:"historical"})]}};
 const s=submit(p);
 assert.equal(s.decisionView.groups.sold.length,1);
 assert.equal(s.decisionView.counts.recommended,0);
 assert.equal(s.results[0].decision.criteria.find(c=>c.criterion.id==="bath").status,"verified");
 assert.equal(s.results[0].askingPrice.amount,null);
});
test("MCP tool schema exposes typed acquisition identities and optional actual query",async()=>{
 const {createHomeLensServer}=await import("../apps/mcp-server/src/server.ts");
 const {Client}=await import("@modelcontextprotocol/client");
 const {InMemoryTransport}=await import("@modelcontextprotocol/server");
 const server=createHomeLensServer(),client=new Client({name:"additive-handoff",version:"1"});
 const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const tool=(await client.listTools()).tools.find(t=>t.name==="submit_home_search");
  const schema=tool.inputSchema.properties;
  assert.equal(schema.discoveryPasses.items.properties.query.type,"string");
  assert.equal(schema.discoveryAudit.properties.candidates.items.properties.acquiredClaims.items.properties.id.type,"string");
  assert.equal(schema.properties.items.properties.dossier.properties.claims.items.properties.observationId.type,"string");
 }finally{await client.close();await server.close();}
});
