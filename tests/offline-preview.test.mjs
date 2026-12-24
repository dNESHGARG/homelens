import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {runInNewContext} from "node:vm";
import {replayCapture} from "../scripts/offline-capture.mjs";
import {buildOfflinePreview,buildWidgetPreview} from "../scripts/offline-preview-html.mjs";

test("offline preview uses exact MCP report and widget snapshot, safely embeds data and restricts host actions",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"homelens-test-"));
 try{
  const time="2026-12-20T00:00:00Z";
  const marker="</script><script>throw new Error('untrusted source text')</script>";
  const input={reviewedAt:time,criteria:[{id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"}],
    listings:[{address:"1 Fixture St",city:"Fixture City",state:"CA",source:{publisher:"Fixture",url:"https://example.org/home",observedAt:time},facts:[
      {label:"Beds",value:3},{label:"Status",value:"For sale"},{label:"Unknown detail",value:marker}]}]};
  const file=join(dir,"input.json");writeFileSync(file,JSON.stringify(input));
  const capture=await replayCapture(file,{includeWidget:true});
  const widgetHTML="<!doctype html><html><body>Fixture widget</body></html>";
  const preview=buildOfflinePreview(capture,widgetHTML);
  assert.ok(preview.includes('sandbox="allow-scripts"'));assert.ok(preview.includes("connect-src 'none'"));assert.ok(!preview.includes(marker));
  const payload=preview.match(/<script type="application\/json" id="capture">([\s\S]*?)<\/script>/)[1];
  const parsed=JSON.parse(payload);
  assert.deepEqual(parsed.input,input);assert.equal(parsed.markdown,capture.report.markdown);
  assert.deepEqual(parsed.widget,JSON.parse(JSON.stringify(capture.widget)));assert.equal(parsed.widgetHTML,widgetHTML);
  assert.equal(parsed.comparison.rows.length,1);assert.equal(parsed.lineage.received,3);

  // Exercise the actual page script without a browser dependency. This checks
  // DOM wiring and message handling, not browser layout or iframe rendering.
  class Element {
   children=[];listeners={};dataset={};attributes={};textContent="";value="0";hidden=false;
   append(...items){this.children.push(...items);}
   addEventListener(name,fn){this.listeners[name]=fn;}
   setAttribute(key,val){this.attributes[key]=val;}
   insertRow(){const row=new Element();this.append(row);return row;}
   createTHead(){this.head=new Element();return this.head;}
   createTBody(){this.body=new Element();return this.body;}
   insertCell(){const cell=new Element();this.append(cell);return cell;}
   click(){this.listeners.click?.();}
  }
  const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  get("capture").textContent=payload;
  const tabs=["comparison","widget","text","decisions","report","input","lineage"].map(tab=>{const el=new Element();el.dataset.tab=tab;return el;});
  const messages=[],frameWindow={postMessage:(message)=>messages.push(message)};get("view").contentWindow=frameWindow;
  let receive;
  const script=preview.split("</script>\n<script>")[1].split("</script>")[0];
  runInNewContext(script,{document:{getElementById:get,createElement:()=>new Element(),querySelectorAll:()=>tabs},
    window:{addEventListener:(_,fn)=>{receive=fn;}},location:{hash:""},setTimeout:fn=>fn(),matchMedia:()=>({matches:false})});
  assert.equal(get("table").body.children.length,1);
  assert.equal(get("table").body.children[0].children.length,parsed.comparison.columns.length);
  assert.equal(get("canonical-text").textContent,capture.s.textPresentation.text);
  assert.equal(get("raw-report").textContent,capture.report.markdown);
  assert.equal(JSON.parse(get("decision").textContent).canonicalDecisions.length,1);
  tabs[1].click();assert.equal(get("view").srcdoc,widgetHTML);
  const emit=(method,params={},id)=>receive({source:frameWindow,data:{jsonrpc:"2.0",method,params,id}});
  emit("ui/initialize",{protocolVersion:"2026-01-26"},1);assert.equal(messages.at(-1).result.hostInfo.name,"Offline preview");
  emit("ui/notifications/initialized");assert.equal(messages.at(-1).method,"ui/notifications/tool-result");
  assert.deepEqual(JSON.parse(JSON.stringify(messages.at(-1).params)),parsed.bootstrap);
  emit("tools/call",{name:"get_home_workspace",arguments:{sessionId:capture.s.workspace.sessionId}},2);assert.equal(messages.at(-1).result.structuredContent.workspace.revision,1);
  emit("tools/call",{name:"refine_home_workspace",arguments:{}},3);assert.equal(messages.at(-1).result.isError,true);
  emit("tools/call",{name:"get_home_workspace",arguments:{sessionId:"unrelated"}},4);assert.equal(messages.at(-1).result.isError,true);
  // The consumer-style preview starts the exact same widget immediately,
  // without QA tabs or the original submission/duplicate report in the wrapper.
  const direct=buildWidgetPreview(capture,widgetHTML);
  assert.ok(direct.includes('sandbox="allow-scripts"'));assert.ok(direct.includes("connect-src 'none'"));
  assert.ok(!direct.includes('role="tablist"'));assert.ok(!direct.includes(marker));
  const directPayload=direct.match(/<script type="application\/json" id="capture">([\s\S]*?)<\/script>/)[1];
  assert.deepEqual(Object.keys(JSON.parse(directPayload)).sort(),["bootstrap","widget","widgetHTML"]);
  get("capture").textContent=directPayload;get("view").srcdoc="";
  const directScript=direct.split("</script>\n<script>")[1].split("</script>")[0];
  const directContext={document:{getElementById:get},window:{addEventListener:(_,fn)=>{receive=fn;}},location:{search:""},setTimeout:fn=>fn(),matchMedia:()=>({matches:false})};
  runInNewContext(directScript,directContext);
  assert.equal(get("view").srcdoc,widgetHTML);
  emit("ui/notifications/initialized");assert.equal(messages.at(-1).method,"ui/notifications/tool-result");
  assert.equal(get("widget-status").textContent,"");
  emit("tools/call",{name:"refine_home_workspace",arguments:{}},5);assert.equal(messages.at(-1).result.isError,true);
  runInNewContext(directScript,{...directContext,location:{search:"?debug=1"}});
  assert.match(get("view").srcdoc,/data-preview-debug="1"/);

 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("offline preference edit uses actual revision and keeps original archive and all observations intact",async()=>{
 const dir=mkdtempSync(join(tmpdir(),"homelens-pref-"));
 try{
  const time="2026-12-20T00:00:00Z";
  const input={reviewedAt:time,criteria:[
   {id:"beds",field:"bedrooms",comparison:"at-least",threshold:3,userText:"3 bedrooms",target:"3 bedrooms",importance:"must"},
   {id:"garden",field:"qualitative",comparison:"requires-verification",userText:"Front garden",target:"Front garden",importance:"must"}],
   listings:[{address:"1 Fixture St",city:"Fixture City",state:"CA",source:{publisher:"Fixture",url:"https://example.org/home",observedAt:time},facts:[
     {label:"Beds",value:3},{label:"Status",value:"For sale"}]}]};
  const file=join(dir,"input.json");writeFileSync(file,JSON.stringify(input));
  const before=await replayCapture(file);
  const after=await replayCapture(file,{includeWidget:true,prefer:["garden"]});
  assert.equal(before.metrics.recommended,0);
  assert.equal(after.metrics.revision,2);
  assert.equal(after.metrics.recommended,1);
  assert.equal(after.metrics.recommendationsWithTradeoffs,1);
  assert.equal(after.metrics.exportedObservations,2);
  assert.deepEqual(after.debug.archive[0].arguments,input);
  assert.match(after.s.textPresentation.text,/Eligible · Preferences Not Established/);
  assert.doesNotMatch(after.s.textPresentation.text,/No complete source-supported matches established yet/);
  await assert.rejects(replayCapture(file,{prefer:["unknown"]}),/Unknown criterion ID/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});

test("captured synthetic school results replay into the real saved report and widget without HTTP",async()=>{
 const path=new URL("./fixtures/nearby-school-search.json",import.meta.url);
 const results=new URL("./fixtures/nearby-school-results.json",import.meta.url);
 const captured=await replayCapture(path,{includeWidget:true,schoolResults:results});
 assert.equal(captured.metrics.revision,2);
 assert.deepEqual(captured.metrics.schoolResearch,{initialTasks:4,investigated:4,remaining:2});
 assert.equal(captured.metrics.facts,captured.metrics.exportedObservations);
 assert.match(captured.report.markdown,/Synthetic Nearby Elementary/);
 assert.match(captured.report.markdown,/Distance not established|Address-level distance not established/);
 assert.deepEqual(captured.widget.structuredContent.schoolResearch,captured.s.schoolResearch);
 assert.equal(captured.s.schoolResearch.requested.length,2);
 assert.deepEqual(captured.report.schoolComparison,captured.s.schoolResearch.comparison);
 const repeated=await replayCapture(path,{includeWidget:true,schoolResults:results});
 assert.deepEqual(repeated.s.schoolResearch.comparison,captured.s.schoolResearch.comparison);
 assert.match(captured.report.markdown,/School comparison \(K–12\)/);
});
