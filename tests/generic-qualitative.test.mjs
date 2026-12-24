import test from "node:test";
import assert from "node:assert/strict";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {Client} from "@modelcontextprotocol/client";

const time="2026-12-19T11:00:00Z";
const criterion=(id,userText)=>({id,userText,target:userText,field:"qualitative",comparison:"requires-verification",importance:"must"});
const c=criterion("studio","A sound-insulated music practice room");
const d=criterion("garden","A Japanese-style garden with a koi pond");
const property=(id="a",publisher="Fixture A")=>{const source={publisher,recordId:id,url:"https://example.org/"+id,observedAt:time};
return {source,address:"123 Fixture St, Oakland, CA 94602",city:"Oakland",state:"CA",country:"US",identity:{propertyScope:"single-home"},bedrooms:4,dossier:{claims:[{key:"listingStatus",label:"Status",value:"For sale",category:"market",source,qualifier:"reported"}]}};};
const claim=(p,c,polarity,sourceText,extra={})=>({key:"criterionAssessment",label:c.userText,category:"feature",value:sourceText,sourceText,source:p.source,qualifier:"reported",assessment:{criterionId:c.id,userText:c.userText,target:c.target,polarity},...extra});
const detail=(s,id)=>s.results[0].decision.criteria.find(r=>r.criterion.id===id);
test("real MCP: arbitrary distinct requirements, attributed assertions, unknown and refutation, binding, history, conflict, refinement",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"generic-assessment",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try {
  await client.connect(ct);
  const call=async(name,options)=>{const r=await client.callTool({name,arguments:options});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const submit=(properties,criteria)=>call("submit_home_search",{properties,criteria,reviewedAt:time});
  const p=property();const first=claim(p,c,"supports","Soundproofed rehearsal studio with acoustic insulation.");
  p.dossier.claims.push(first,claim(p,d,"supports","Japanese garden surrounds the koi pond."));
  let s=await submit([p],[c,d]);assert.equal(s.decisionView.counts.recommended,1);assert.equal(detail(s,c.id).status,"verified");assert.equal(detail(s,d.id).status,"verified");assert.equal(detail(s,c.id).featureReports[0].sourceText,first.sourceText);
  assert.equal(s.properties[0].dossier.claims[1].assessment.criterionId,c.id);
  const refine=operations=>call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations});
  s=await refine([{type:"set-importance",criterionId:c.id,importance:"prefer"}]);assert.equal(detail(s,c.id).status,"verified");
  const changed={...c,userText:"Sound-insulated room with a grand piano",target:"Sound-insulated room with a grand piano"};
  s=await submit([p],[changed]);assert.equal(detail(s,c.id).status,"unknown");
  const reviseClaim=claim(p,changed,"unknown","Soundproofed rehearsal studio with acoustic insulation.");
  s=await refine([{type:"attach-evidence",propertySourceId:p.source.recordId,propertyPublisher:p.source.publisher,claim:reviseClaim}]);assert.equal(detail(s,c.id).status,"unknown");
  s=await refine([{type:"attach-evidence",propertySourceId:p.source.recordId,propertyPublisher:p.source.publisher,claim:claim(p,changed,"supports","Acoustically insulated rehearsal room includes a grand piano.")}]);assert.equal(detail(s,c.id).status,"verified");
  s=await refine([{type:"attach-evidence",propertySourceId:p.source.recordId,propertyPublisher:p.source.publisher,claim:claim(p,changed,"refutes","No piano is included.")}]);assert.equal(detail(s,c.id).status,"conflicting");assert.equal(s.decisionView.counts.recommended,0);
  const q=property("b","Fixture B");q.dossier.claims.push(claim(q,c,"refutes","Music room is not soundproofed."));
  s=await submit([p,q],[c]);assert.ok(s.results.every(r=>r.decision.criteria[0].status==="conflicting"));assert.equal(s.decisionView.counts.recommended,0);
  const r=property("c");r.dossier.claims.push(claim(r,c,"supports","Former soundproofed studio.",{qualifier:"historical"}),claim(p,c,"supports","Another listing has a soundproofed studio."));
  s=await submit([r],[c]);assert.equal(detail(s,c.id).status,"unknown");
  const only=property("d");only.dossier.claims.push(claim(only,c,"refutes","No sound insulation."));s=await submit([only],[c]);assert.equal(detail(s,c.id).status,"contradicted");
  const numeric={...c,field:"bedrooms",comparison:"at-least",threshold:5};s=await submit([p],[numeric]);assert.equal(detail(s,c.id).status,"contradicted");
  const availability={...c,field:"availability"};s=await submit([p],[availability]);assert.equal(detail(s,c.id).status,"unknown");
  const compound=criterion("compound","Bay Bridge view from the patio");
  const partial=property("partial");partial.dossier.claims.push({key:"patio",label:"Patio",category:"feature",value:true,source:partial.source,qualifier:"reported",sourceText:"Private patio."},claim(partial,compound,"unknown","Views from the upper deck; private patio downstairs."));
  s=await submit([partial],[compound]);assert.equal(detail(s,compound.id).status,"unknown");
  const patio=criterion("patio","Patio");
  const legacy=property("legacy","Legacy publisher"),modern=property("modern","Modern publisher");
  legacy.dossier.claims.push({key:"patio",label:"Patio",category:"feature",value:false,source:legacy.source,qualifier:"reported",sourceText:"No patio."});
  modern.dossier.claims.push(claim(modern,patio,"supports","Private patio."));
  s=await submit([modern,legacy],[patio]);assert.equal(s.results.find(r=>r.source.recordId==="modern").decision.criteria[0].status,"verified");assert.equal(s.results.find(r=>r.source.recordId==="legacy").decision.criteria[0].status,"unknown");
  const bad=property("e");bad.dossier.claims.push({...claim(bad,c,"supports","Source quote"),sourceText:undefined});
  const error=await client.callTool({name:"submit_home_search",arguments:{properties:[bad],criteria:[c],reviewedAt:time}});assert.ok(error.isError);
 } finally {await client.close();await server.close();}
});

test("real MCP: budget uses the exact resolved card ask, including assumed USD, and recomputes on refinement",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"budget-assessment",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try {
  await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  const budget={id:"budget",userText:"All I can spend is 1.75 million",target:"$1,750,000",field:"askingPrice",comparison:"at-most",threshold:1750000,importance:"must"};
  const price=(p,value,units,sourceText)=>({key:"askingPrice",label:"Asking price",category:"price",value,units,sourceText,source:p.source,qualifier:"reported"});
  const submit=(p)=>call("submit_home_search",{properties:[p],criteria:[budget],reviewedAt:time});
  const p=property("budget");p.dossier.claims.push(price(p,"$549,000",undefined,"$549,000"));
  let s=await submit(p);
  assert.equal(detail(s,"budget").status,"verified");assert.equal(detail(s,"budget").actual,549000);
  assert.equal(s.decisionView.counts.recommended,1);
  s=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[{type:"set-numeric-threshold",criterionId:"budget",threshold:500000,userText:"At most $500,000",target:"$500,000"}]});
  assert.equal(detail(s,"budget").status,"contradicted");
  const high=property("high");high.dossier.claims.push(price(high,1800000,"USD"));
  s=await submit(high);assert.equal(detail(s,"budget").status,"contradicted");
  const foreign=property("foreign");foreign.dossier.claims.push(price(foreign,549000,"CAD"));
  s=await submit(foreign);assert.equal(detail(s,"budget").status,"unknown");
  s=await submit(property("missing"));assert.equal(detail(s,"budget").status,"unknown");
  const conflict=property("conflict");conflict.dossier.claims.push(price(conflict,549000,"USD"),price(conflict,1800000,"USD"));
  s=await submit(conflict);assert.equal(detail(s,"budget").status,"conflicting");assert.equal(s.decisionView.counts.recommended,0);
 } finally {await client.close();await server.close();}
});

test("MCP: whole-property totals are deterministic; main-residence scope and genuine total conflicts remain separate",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"dwelling-scope",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try {
  await client.connect(ct);
  const p=property("scope");p.bedrooms=3;
  const physical=(key,value)=>({key,label:key,category:"physical",value,source:p.source,qualifier:"reported"});
  p.dossier.claims.push(physical("combinedBedrooms",4),physical("combinedBathrooms",3),{key:"askingPrice",label:"Ask",category:"price",value:549000,source:p.source,qualifier:"reported"});
  const beds={id:"beds",userText:"3+ bedrooms",target:"3",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must"};
  const baths={...beds,id:"baths",field:"bathrooms",userText:"3+ bathrooms"};
  const budget={...beds,id:"budget",field:"askingPrice",comparison:"at-most",threshold:1750000,userText:"Max price"};
  const submit=async(criteria,properties=[p])=>{const r=await client.callTool({name:"submit_home_search",arguments:{properties,criteria,reviewedAt:time}});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  let s=await submit([beds,baths,budget]);
  assert.equal(detail(s,"beds").actual,4);assert.equal(detail(s,"baths").actual,3);
  assert.equal(detail(s,"baths").status,"verified");assert.match(detail(s,"baths").caveat,/main-residence bathrooms not reported/);
  assert.equal(detail(s,"budget").status,"verified");assert.equal(s.decisionView.counts.recommended,1);
  s=await submit([beds,{...baths,dwellingScope:"main-residence"},budget]);assert.equal(detail(s,"baths").status,"unknown");
  s=await submit([{...baths,threshold:4}]);assert.equal(detail(s,"baths").status,"contradicted");
  p.dossier.claims.push(physical("combinedBathrooms",2));s=await submit([baths]);assert.equal(detail(s,"baths").status,"conflicting");
  const bad=property("bad");bad.bathrooms=4;bad.dossier.claims.push({...physical("combinedBathrooms",3),source:bad.source});
  s=await submit([baths],[bad]);assert.equal(detail(s,"baths").status,"conflicting");
 } finally {await client.close();await server.close();}
});

test("MCP: detached-unit listing headline survives missing primary fields, exact raw fallback and genuine scope conflicts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"headline-counts",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try {
  await client.connect(ct);
  const p=property("headline");delete p.bedrooms;
  p.dossier.claims.push({key:"sourceFact",label:"Listing description",category:"other",value:"Main house plus a detached ADU; allocation of headline dimensions not reported.",source:p.source,qualifier:"reported"});
  const physical=(key,value,units)=>({key,label:key,category:"physical",value,units,source:p.source,qualifier:"reported"});
  p.dossier.claims.push(physical("listingBedrooms",4,"count"),physical("listingBathrooms",3,"count"),physical("listingArea",2298,"sq ft"),{key:"askingPrice",label:"Ask",category:"price",value:1499000,source:p.source,qualifier:"reported"});
  const beds={id:"beds",userText:"3+ bedrooms",target:"3",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must"};
  const baths={...beds,id:"baths",field:"bathrooms",userText:"3+ bathrooms"};
  const area={...beds,id:"area",field:"squareFeet",threshold:2000,userText:"2,000+ sq ft"};
  const budget={...beds,id:"budget",field:"askingPrice",comparison:"at-most",threshold:1750000};
  const submit=async(criteria,rawEvidence=[])=>{const r=await client.callTool({name:"submit_home_search",arguments:{properties:[p],criteria,reviewedAt:time,rawEvidence}});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  let s=await submit([beds,baths,area,budget]);
  assert.equal(detail(s,"beds").actual,4);assert.equal(detail(s,"baths").actual,3);assert.equal(detail(s,"area").actual,2298);
  assert.equal(detail(s,"budget").status,"verified");assert.equal(s.decisionView.counts.recommended,1);
  assert.deepEqual(s.results[0].listingTotals,{bedrooms:4,bathrooms:3,squareFeet:2298});
  assert.match(detail(s,"baths").caveat,/main-residence bathrooms not reported/);
  s=await submit([beds,{...baths,dwellingScope:"main-residence"}]);assert.equal(detail(s,"baths").status,"unknown");
  p.dossier.claims=p.dossier.claims.filter(c=>!c.key.startsWith("listing")||c.key==="listingStatus");
  const raw={evidenceId:"exact-headline",source:p.source,mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true,contentStatus:"supplied",content:"4 beds · 3 baths · 2,298 sqft"};
  s=await submit([beds,baths,area,budget],[raw]);assert.equal(detail(s,"baths").actual,3);assert.equal(detail(s,"beds").actual,4);assert.equal(detail(s,"area").actual,2298);
  assert.equal(s.decisionView.counts.recommended,1);assert.deepEqual(s.results[0].listingTotals,{bedrooms:4,bathrooms:3,squareFeet:2298});assert.equal(s.properties[0].bedrooms,undefined);
  s=await submit([{...baths,dwellingScope:"main-residence"}],[raw]);assert.equal(detail(s,"baths").status,"unknown");
  s=await submit([baths],[{...raw,source:{...p.source,url:"https://example.org/other"}}]);assert.equal(detail(s,"baths").status,"unknown");
  p.dossier.claims.push(physical("listingBathrooms",2,"count"));
  s=await submit([baths],[raw]);assert.equal(detail(s,"baths").status,"conflicting");assert.equal(s.decisionView.counts.recommended,0);
 }finally{await client.close();await server.close();}
});

test("MCP: priced sold badge vetoes stale active snippet and earlier ask without losing reported headline counts",async()=>{
 const server=createHomeLensServer(),client=new Client({name:"sold-headline",version:"1"});const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);
 try{
  await client.connect(ct);
  const p=property("sold-fixture");delete p.bedrooms;
  p.dossier.claims.push({key:"askingPrice",label:"Earlier ask",category:"price",value:1198000,source:p.source,qualifier:"reported"});
  const beds={id:"beds",userText:"3+ bedrooms",target:"3",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must"};
  const baths={...beds,id:"baths",field:"bathrooms"};
  const budget={...beds,id:"budget",field:"askingPrice",comparison:"at-most",threshold:1750000};
  const raw=(evidenceId,content)=>({evidenceId,source:p.source,mediaType:"text/plain",completeness:"excerpt",retentionAuthorized:true,contentStatus:"supplied",content});
  const submit=async()=>{const r=await client.callTool({name:"submit_home_search",arguments:{properties:[p],criteria:[beds,baths,budget],reviewedAt:time,rawEvidence:[raw("sold-badge","Sold for $1,290,000"),raw("headline","3 beds · 3 baths · 1,823 sqft")]}});assert.ok(!r.isError,JSON.stringify(r));return r.structuredContent;};
  let s=await submit();assert.equal(s.results[0].opportunity.status,"conflicting");
  assert.equal(s.results[0].opportunity.actionable,false);assert.equal(s.decisionView.counts.recommended,0);
  assert.equal(s.results[0].askingPrice.status,"unknown");assert.equal(detail(s,"budget").status,"unknown");
  assert.equal(detail(s,"beds").actual,3);assert.equal(detail(s,"baths").actual,3);
  assert.equal(s.properties[0].dossier.claims.find(c=>c.key==="askingPrice").value,1198000);
  assert.ok(s.results[0].opportunity.statusReports.some(r=>r.normalized==="sold"&&r.value==="Sold for $1,290,000"));
  p.dossier.claims.shift();s=await submit();assert.equal(s.results[0].opportunity.status,"sold");assert.equal(s.results[0].opportunity.actionable,false);
 }finally{await client.close();await server.close();}
});
