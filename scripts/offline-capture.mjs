// Private, local acceptance replay. No HTTP listener, provider requests or
// ChatGPT discovery: the real MCP tool is exercised over an in-memory transport.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {Client} from "@modelcontextprotocol/client";
import {InMemoryTransport} from "@modelcontextprotocol/server";
import {createHomeLensServer} from "../apps/mcp-server/src/server.ts";

const hash=text=>createHash("sha256").update(text,"utf8").digest("hex");
export async function replayCapture(path,{includeWidget=false,prefer=[],schoolResults}={}){
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>{throw new Error("Offline replay forbids HTTP fetch");};
  try{
  const data=JSON.parse(readFileSync(path,"utf8"));
  // A full debug export may contain multiple revisions. Replay only the
  // original lightweight submission, never reconstruct later refinements.
  const archived=data.kind==="home-input-debug"?data.archive?.find(e=>e.revision===1&&e.tool==="submit_discovered_homes"&&e.status==="retained"):null;
  const input=archived?.arguments??data;
  assert.ok(Array.isArray(input.listings),path+": expected original lightweight arguments or a retained revision-1 input debug archive");
  if(archived)assert.equal(hash(JSON.stringify(input)),archived.sha256,"Captured checksum mismatch");
  const server=createHomeLensServer(),client=new Client({name:"offline-acceptance-replay",version:"1"});
  const [ct,st]=InMemoryTransport.createLinkedPair();
  await server.connect(st);
  try{
    await client.connect(ct);
    const call=async(name,args)=>{
      const result=await client.callTool({name,arguments:args});
      assert.ok(!result.isError,path+" "+name+": "+JSON.stringify(result.content));
      return result;
    };
    const initial=await call("submit_discovered_homes",input);
    const original=initial.structuredContent.kind==="home-consumer-receipt"
      ?(await call("get_home_workspace",{sessionId:initial.structuredContent.workspace.sessionId})).structuredContent
      :initial.structuredContent;
    if(initial.structuredContent.kind==="home-consumer-receipt"){
      assert.deepEqual(initial.structuredContent.comparisonExport,original.comparisonExport);
      assert.equal(initial.structuredContent.textPresentation.text,original.textPresentation.text);
    }
    let s=original;
    if(schoolResults){
      const operation=JSON.parse(readFileSync(schoolResults,"utf8"));
      assert.equal(operation.type,"record-nearby-school-research","Expected an exact captured school research operation");
      s=(await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,operations:[operation]})).structuredContent;
      assert.deepEqual(s.properties,original.properties,"School research must not mutate listing facts");
      assert.deepEqual(s.criteria,original.criteria,"School research must not mutate criteria");
    }
    if(prefer.length){
      assert.equal(new Set(prefer).size,prefer.length,"Duplicate preference criterion ID");
      for(const id of prefer)assert.ok(original.criteria.some(c=>c.id===id),"Unknown criterion ID: "+id);
      const refined=await call("refine_home_workspace",{sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision,
        operations:prefer.map(criterionId=>({type:"set-importance",criterionId,importance:"prefer"}))});
      s=refined.structuredContent;
      assert.equal(s.workspace.revision,original.workspace.revision+1+(schoolResults?1:0));
      assert.deepEqual(s.properties,original.properties,"Priority change must preserve source records");
      assert.deepEqual(s.criteria,original.criteria.map(c=>prefer.includes(c.id)?{...c,importance:"prefer"}:c));
    }
    const key={sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision};
    const debug=(await call("get_home_input_debug",key)).structuredContent;
    const count=input.listings.reduce((n,p)=>n+p.facts.length,0);
    assert.deepEqual(debug.archive[0].arguments,input);
    assert.equal(debug.archive[0].sha256,hash(JSON.stringify(input)));
    assert.equal(debug.lineage.received,count);
    assert.equal(debug.lineage.canonicalPreserved,count);
    assert.equal(debug.lineage.presentationPreserved,count);
    assert.equal(s.textPresentation.retainedSourceRecords,input.listings.length);
    const report=(await call("get_home_comparison",key)).structuredContent;
    const read=await client.readResource({uri:s.comparisonExport.uri});
    assert.equal(read.contents[0].text,report.markdown);
    assert.equal(hash(report.markdown),s.comparisonExport.sha256);
    assert.equal(Buffer.byteLength(report.markdown),s.comparisonExport.bytes);
    assert.deepEqual(report.comparison,s.textPresentation.comparison);
    assert.deepEqual(report.inventoryCoverage,s.textPresentation.inventoryCoverage);
    const ledger=report.markdown.split("## Retained source observations\n")[1];
    assert.ok(ledger,"Retained evidence ledger missing");
    const rows=ledger.split("\n").filter(line=>line.startsWith("| ")&&!line.startsWith("| Original label |")&&!line.startsWith("| --- |")&&!line.startsWith("| — | No retained observations |"));
    const cell=v=>String(v??"—").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("|","\\|").replace(/[\r\n\t]/g," ");
    const expectedRows=s.textPresentation.properties.flatMap(p=>p.observations.map(o=>"| "+[o.label,o.value,o.units,o.qualifier,o.source.publisher+" — "+o.source.url,o.source.observedAt].map(cell).join(" | ")+" |"));
    assert.deepEqual(rows,expectedRows,"Report evidence rows differ from canonical observations");
    assert.match(report.markdown,/Market coverage unknown/);
    const metrics={file:path,version:s.runtimeReceipt.version,sourceRecords:s.properties.length,facts:count,canonicalPreserved:debug.lineage.canonicalPreserved,
      presentationPreserved:debug.lineage.presentationPreserved,exportedObservations:rows.length,propertyEntries:s.textPresentation.inventory.length,
      inventoryCoverage:s.textPresentation.inventoryCoverage,phase:s.workspace.phase,revision:s.workspace.revision,preferredEdits:prefer,schoolResearch:{initialTasks:original.schoolResearch.automatic.length,investigated:s.schoolResearch.entries.length,remaining:s.schoolResearch.remaining},recommended:s.decisionView.counts.recommended,recommendationsWithTradeoffs:s.decisionView.consumer.sections["recommended-details"].length,closerLook:s.decisionView.consumer.sections["closer-look"].length,reportIntegrity:"pass"};
    const bootstrap=includeWidget?await call("show_home_workspace",{sessionId:key.sessionId}):null;
    const widget=includeWidget?await call("get_home_workspace",{sessionId:key.sessionId,presentation:"widget"}):null;
    if(widget){
      assert.equal(bootstrap.structuredContent.kind,"home-widget-bootstrap");
      assert.deepEqual(bootstrap.structuredContent.workspace,s.workspace);
      assert.deepEqual(bootstrap._meta.homeLensWidgetData,widget.structuredContent,"Initial widget snapshot diverged from saved read");
      assert.deepEqual(widget.structuredContent.textPresentation.inventoryCoverage,s.textPresentation.inventoryCoverage,"Widget and canonical coverage diverged");
      for(const field of ["properties","propertyResults","results","criteria","favorites","schoolResearch","decisionView"])
        assert.deepEqual(widget.structuredContent[field],s[field],"Widget "+field+" diverged");
    }
    return {input,s,debug,report,metrics,widget,bootstrap};
  }finally{await client.close();await server.close();}
  }finally{globalThis.fetch=originalFetch;}
}
