// Self-contained developer QA document. Private data is serialized as inert
// JSON, and rendered using textContent; never interpolate data into HTML.
const safeJSON=value=>JSON.stringify(value).replaceAll("<","\\u003c").replaceAll(">","\\u003e").replaceAll("&","\\u0026");
// The simulated host installs its listener before the iframe starts. Keep one
// bridge for both modes so read-only replay cannot diverge.
const offlineHostBridge=`const reply=(msg,result)=>frame.contentWindow.postMessage({jsonrpc:"2.0",id:msg.id,result},"*");
window.addEventListener("message",e=>{
 if(e.source!==frame.contentWindow||!e.data||e.data.jsonrpc!=="2.0")return;
 const msg=e.data;
 if(msg.method==="ui/initialize")reply(msg,{protocolVersion:msg.params.protocolVersion,hostInfo:{name:"Offline preview",version:"1.0.0"},hostCapabilities:{serverTools:{}},hostContext:{theme:matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light",displayMode:"inline",availableDisplayModes:["inline"]}});
 else if(msg.method==="ui/notifications/initialized"){
   setTimeout(()=>{frame.contentWindow.postMessage({jsonrpc:"2.0",method:"ui/notifications/tool-result",params:p.bootstrap??p.widget},"*");set("widget-status",readyMessage);},50);
 }else if(msg.method==="tools/call"){
   const args=msg.params?.arguments??{};
   if(msg.params?.name==="get_home_workspace"&&args.sessionId===p.widget.structuredContent.workspace.sessionId)reply(msg,p.widget);
   else {reply(msg,{isError:true,content:[{type:"text",text:"Read-only offline preview. No changes saved or external tool calls performed."}]});set("widget-status","Read-only preview: change or external request was not executed.");}
 }else if(msg.id!==undefined)frame.contentWindow.postMessage({jsonrpc:"2.0",id:msg.id,error:{code:-32601,message:"Unavailable in offline preview"}},"*");
});
function widgetDocument(){return /(?:^|[?&])debug=1(?:&|$)/.test(location.search??"")?p.widgetHTML.replace("<html",'<html data-preview-debug="1"'):p.widgetHTML;}
`;
export function buildWidgetPreview(capture,widgetHTML){
  if(!capture.widget)throw Error("Offline preview requires actual show_home_workspace output");
  const payload=safeJSON({widget:capture.widget,bootstrap:capture.bootstrap,widgetHTML});
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; frame-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>HomeLens — Widget preview</title>
<style>
:root{color-scheme:light dark;font:14px/1.5 system-ui,sans-serif}*{box-sizing:border-box}body{margin:0;background:Canvas;color:CanvasText;display:flex;flex-direction:column;height:100dvh}header{margin:0 auto;padding:10px 16px;width:100%;max-width:950px;font-size:12px;color:GrayText}header p{margin:2px 0}#widget-status:empty{display:none}iframe{width:100%;max-width:950px;flex:1;min-height:0;border:0;margin:0 auto;background:Canvas}
</style></head>
<body><header><p>Offline preview · Recorded data · Read-only</p><p id="widget-status" role="status">Loading HomeLens…</p></header>
<iframe id="view" title="HomeLens widget" sandbox="allow-scripts"></iframe>
<script type="application/json" id="capture">${payload}</script>
<script>
const p=JSON.parse(document.getElementById("capture").textContent),$=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value,frame=$("view"),readyMessage="";
${offlineHostBridge}
frame.srcdoc=widgetDocument();
</script></body></html>`;
}

export function buildOfflinePreview(capture,widgetHTML){
  const {input,s,debug,report,metrics,widget,bootstrap}=capture;
  if(!widget)throw Error("Offline preview requires actual show_home_workspace output");
  const payload=safeJSON({input,canonical:{properties:s.properties,propertyResults:s.propertyResults,sourceResults:s.results,decisionView:s.decisionView,criteria:s.criteria,workspace:s.workspace},
    lineage:debug.lineage,comparison:report.comparison,markdown:report.markdown,filename:report.comparisonExport.filename,
    coverage:s.workspace.discoveryLimitation??"Market coverage unknown.",text:s.textPresentation.text,metrics,widget,bootstrap,widgetHTML});
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; frame-src 'self' blob:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<title>HomeLens — Offline Preview</title>
<style>
:root{color-scheme:light dark;font:15px/1.5 system-ui,sans-serif;--line:light-dark(#d6d9dc,#41474d);--panel:light-dark(#f5f6f7,#1c2227);--muted:light-dark(#575e66,#aeb6bd);--accent:light-dark(#155b47,#91d8be)}*{box-sizing:border-box}body{margin:0;background:Canvas;color:CanvasText}header{padding:24px 26px 14px;border-bottom:1px solid var(--line)}h1{font-size:24px;margin:0 0 4px;letter-spacing:-.5px}h2{margin:0 0 12px;font-size:18px}p{margin:6px 0;color:var(--muted)}#summary{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0 8px}.stat{border:1px solid var(--line);border-radius:9px;padding:8px 13px;background:var(--panel)}.stat strong{display:block;font-size:20px}.stat span{font-size:12px;color:var(--muted)}nav{display:flex;gap:6px;flex-wrap:wrap;padding:12px 24px;border-bottom:1px solid var(--line)}button{font:inherit;cursor:pointer;color:inherit;border:1px solid var(--line);background:var(--panel);border-radius:7px;padding:7px 11px}button[aria-selected="true"]{border-color:var(--accent);color:var(--accent);font-weight:650}main{padding:20px 24px}section[hidden]{display:none}iframe{width:100%;height:76vh;border:1px solid var(--line);border-radius:10px;background:Canvas}pre{white-space:pre-wrap;overflow-wrap:anywhere;padding:16px;border:1px solid var(--line);border-radius:9px;background:var(--panel);font-size:13px;max-height:78vh;overflow:auto}table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:9px 12px;border:1px solid var(--line);text-align:left;vertical-align:top;min-width:120px}thead{position:sticky;top:0;background:var(--panel)}.table-wrap{overflow:auto;max-height:75vh}#coverage{max-width:1100px}select{font:inherit;max-width:100%;padding:8px;background:Canvas;color:CanvasText;border:1px solid var(--line);border-radius:6px}.actions{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px}.status{color:var(--accent)}
</style></head>
<body><header><h1>HomeLens · Offline preview</h1><p id="build"></p><p>Captured listing evidence only. This local preview does not search, contact a provider, or reproduce ChatGPT's final reply.</p><div id="summary"></div><p id="coverage"></p></header>
<nav role="tablist" aria-label="Preview sections">
<button role="tab" aria-selected="true" data-tab="comparison">Comparison</button>
<button role="tab" aria-selected="false" data-tab="widget">Actual widget</button>
<button role="tab" aria-selected="false" data-tab="text">Canonical text</button>
<button role="tab" aria-selected="false" data-tab="decisions">Property decisions</button>
<button role="tab" aria-selected="false" data-tab="report">Exact report</button>
<button role="tab" aria-selected="false" data-tab="input">Original JSON</button>
<button role="tab" aria-selected="false" data-tab="lineage">Fact lineage</button>
</nav><main>
<section id="comparison"><div class="actions"><h2>All saved properties</h2><button id="download">Download exact Markdown report</button></div><div id="notes"></div><div class="table-wrap"><table id="table"></table></div></section>
<section id="widget" hidden><p>Actual bundled HomeLens widget, simulated host, read-only snapshot. Filters and evidence inspection work locally; changes to criteria and external links are not supported.</p><p id="widget-status" role="status">Open the widget tab to load the preview.</p><iframe id="view" title="Actual HomeLens widget" sandbox="allow-scripts"></iframe></section>
<section id="text" hidden><h2>Canonical HomeLens text (not ChatGPT's final answer)</h2><pre id="canonical-text"></pre></section>
<section id="decisions" hidden><h2>Property decision and canonical evidence</h2><label for="property">Source record </label><select id="property"></select><pre id="decision"></pre></section>
<section id="report" hidden><h2>Exact downloadable report</h2><pre id="raw-report"></pre></section>
<section id="input" hidden><h2>Accepted original argument values</h2><pre id="original"></pre></section>
<section id="lineage" hidden><h2>Fact preservation audit</h2><pre id="audit"></pre></section>
</main><script type="application/json" id="capture">${payload}</script>
<script>
const p=JSON.parse(document.getElementById("capture").textContent),$=id=>document.getElementById(id);
const set=(id,value)=>$(id).textContent=value,pretty=value=>JSON.stringify(value,null,2);
set("build","Version "+p.metrics.version+" · "+p.metrics.phase+" discovery · revision "+p.metrics.revision+" · offline replay"+(p.metrics.preferredEdits?.length?" · priority edits: "+p.metrics.preferredEdits.join(", "):""));
set("coverage",p.coverage+" · "+p.metrics.inventoryCoverage.summary);
for(const [label,value] of [["Source records",p.metrics.sourceRecords],["Property entries",p.metrics.propertyEntries],["Facts preserved",p.metrics.canonicalPreserved+"/"+p.metrics.facts],["Worth a closer look",p.metrics.closerLook],["Recommended",p.metrics.recommended],["With preference trade-offs",p.metrics.recommendationsWithTradeoffs]]){
 const box=document.createElement("div"),n=document.createElement("strong"),l=document.createElement("span");box.className="stat";n.textContent=value;l.textContent=label;box.append(n,l);$("summary").append(box);
}
for(const note of p.comparison.notes){const e=document.createElement("p");e.textContent=note;$("notes").append(e);}
const header=$("table").createTHead().insertRow();
for(const name of p.comparison.columns){const th=document.createElement("th");th.textContent=name;header.append(th);}
const tbody=$("table").createTBody();for(const property of p.comparison.rows){const row=tbody.insertRow();for(const cell of property.cells)row.insertCell().textContent=cell;}
set("canonical-text",p.text);set("raw-report",p.markdown);set("original",pretty(p.input));set("audit",pretty(p.lineage));
for(const [i,property] of p.canonical.properties.entries()){
 const opt=document.createElement("option");opt.value=i;opt.textContent=property.address+", "+property.city+" — "+property.source.publisher;$("property").append(opt);
}
function decision(){
 const property=p.canonical.properties[Number($("property").value)];
 if(!property)return;
 const matches=p.canonical.propertyResults.filter(r=>r.canonicalProperty?.sourceRecordIds?.some(id=>{try{const x=JSON.parse(id);return x[0]===property.source.publisher&&x[1]===property.source.recordId;}catch{return false;}}));
 const sourceDecision=p.canonical.sourceResults.find(r=>r.source?.publisher===property.source.publisher&&r.source?.recordId===property.source.recordId);
 set("decision",pretty({sourceRecord:property,sourceDecision:sourceDecision??null,canonicalDecisions:matches}));
}
$("property").addEventListener("change",decision);decision();
$("download").addEventListener("click",()=>{const url=URL.createObjectURL(new Blob([p.markdown],{type:"text/markdown;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=p.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
const frame=$("view");let started=false;const readyMessage="Snapshot delivered to widget.";
${offlineHostBridge}
for(const tab of document.querySelectorAll("[data-tab]"))tab.addEventListener("click",()=>{
 for(const other of document.querySelectorAll("[data-tab]")){const selected=other===tab;other.setAttribute("aria-selected",String(selected));$(other.dataset.tab).hidden=!selected;}
 if(tab.dataset.tab==="widget"&&!started){started=true;frame.srcdoc=widgetDocument();}
});
if(location.hash==="#widget")document.querySelector('[data-tab="widget"]').click();
</script></body></html>`;
}
