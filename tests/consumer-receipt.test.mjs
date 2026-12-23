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
    assert.match(initial.content[0].text,/offer the full saved report on request/);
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

test("ordinary widget preparation saves once, reviews retained facts, then opens the latest revision without a duplicate report",async()=>{
  const input={...structuredClone(template),discoveryMode:"default",presentation:"widget-preparation",skipSchoolResearch:true};
  input.criteria=[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,importance:"must",userText:"At least 3 bedrooms",target:"3 bedrooms"},
    {id:"garden",field:"qualitative",comparison:"requires-verification",importance:"prefer",userText:"Rear garden",target:"Rear garden"}];
  input.listings=input.listings.slice(0,1);
  input.listings[0].facts=[{label:"Beds",value:3},{label:"Listing status",value:"For sale"},{label:"Description",value:"Established rear garden."}];
  const server=createHomeLensServer(),client=new Client({name:"widget-preparation-test",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();await server.connect(st);await client.connect(ct);
  const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert.ok(!r.isError,JSON.stringify(r.content));return r;};
  try{
    const first=await call("submit_discovered_homes",input),prep=first.structuredContent;
    assert.equal(prep.kind,"home-widget-preparation");
    assert.equal(prep.workspace.revision,1);
    assert.equal(prep.propertyEntries,1);
    assert.equal(first.content.length,1);
    assert.match(first.content[0].text,/call show_home_workspace automatically/);
    assert.ok(!prep.textPresentation&&!prep.comparisonExport&&!prep.properties);
    const review=prep.qualitativeReview[0];
    assert.equal(review.criteria[0].criterionId,"garden");
    const update=await call("refine_home_workspace",{sessionId:prep.workspace.sessionId,expectedRevision:1,presentation:"widget-preparation",operations:[{type:"assess-saved-observations",assessments:[{observationId:review.observations[0].observationId,criterionId:"garden",polarity:"supports"}]}]});
    assert.equal(update.structuredContent.workspace.revision,2);
    assert.deepEqual(update.structuredContent.qualitativeReview,[]);
    assert.match(update.content[0].text,/compactView.*FIRST.*final presentation step/);
    assert.equal(update.structuredContent.compactView.revision,2);
    const show=await call("show_home_workspace",{sessionId:prep.workspace.sessionId});
    assert.equal(show.structuredContent.kind,"home-widget-bootstrap");
    assert.equal(show.structuredContent.workspace.revision,2);
    assert.match(show.content[0].text,/lightweight native conversational view/);
    const compact=show.structuredContent.compactView;
    assert.equal(compact.revision,2);
    assert.equal(compact.propertyCount,1);
    assert.equal(compact.sections[0].id,"top");
    const card=compact.sections[0].cards[0];
    assert.deepEqual(card.criteria.supported,["At least 3 bedrooms","Rear garden"]);
    assert.equal(card.photo,undefined);
    assert.equal(card.favorite,false);
    assert.equal(card.map.kind,"saved-address");
    const reopened=await call("show_home_workspace",{sessionId:prep.workspace.sessionId,presentation:"widget-only"});
    assert.equal(reopened.structuredContent.compactView,undefined);
    assert.equal(reopened.structuredContent.workspace.revision,2);
    assert.deepEqual(update.structuredContent.compactView,compact);
    const inline=await call("show_home_workspace",{sessionId:prep.workspace.sessionId,presentation:"after-summary"});
    assert.equal(inline.structuredContent.presentationContext,"after-summary");
    assert.equal(inline.structuredContent.compactView,undefined);
    assert.equal(reopened.structuredContent.presentationContext,undefined);
    assert.deepEqual(inline._meta.homeLensWidgetData,reopened._meta.homeLensWidgetData);
    assert.equal(reopened._meta.homeLensWidgetData.workspace.revision,2);
    assert.equal(reopened._meta.homeLensWidgetData.workspace.sessionId,prep.workspace.sessionId);
    assert.equal(reopened._meta.homeLensWidgetData.kind,"ranked-sourced-properties");
    const favored=await call("refine_home_workspace",{sessionId:prep.workspace.sessionId,expectedRevision:2,operations:[{type:"set-favorite",propertyId:card.id,favorite:true}],presentation:"favorite-receipt"});
    assert.deepEqual(favored.structuredContent.favorites.propertyIds,[card.id]);
    const afterFavorite=await call("show_home_workspace",{sessionId:prep.workspace.sessionId});
    assert.equal(afterFavorite.structuredContent.compactView.sections[0].cards[0].favorite,true);
    const widget=await call("get_home_workspace",{sessionId:prep.workspace.sessionId,presentation:"widget"});
    assert.equal(widget.structuredContent.properties.length,1);
    assert.equal(widget.structuredContent.workspace.revision,3);
    assert.equal(widget.structuredContent.results[0].decision.criteria.find(c=>c.criterion.id==="garden").status,"verified");
    const full=await call("get_home_workspace",{sessionId:prep.workspace.sessionId});
    assert.ok(full.structuredContent.comparisonExport);
    const debug=await call("get_home_input_debug",{sessionId:prep.workspace.sessionId,expectedRevision:3});
    assert.deepEqual(debug.structuredContent.archive[0].arguments,input);
    assert.ok(Buffer.byteLength(JSON.stringify(first))<Buffer.byteLength(JSON.stringify(full))*.2);
  }finally{await client.close();await server.close();}
});
