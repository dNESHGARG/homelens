/**
 * Run after npm run build:widget. CHROMIUM_BIN can point to Chrome/Chromium.
 * Same-origin synthetic MCP host only; never connects to ChatGPT or external data.
 */
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startHomeWorkspace, getHomeWorkspace, refineHomeWorkspace } from "../packages/application/src/home-workspace.ts";
import { reviewFixture, priceUpdate } from "../tests/fixtures/hl017-case.mjs";

const widget=await readFile(new URL("../dist/chatgpt/index.html",import.meta.url),"utf8");
const initial=startHomeWorkspace(reviewFixture(false));
const sessionId=initial.structuredContent.workspace.sessionId;
function latest(){return getHomeWorkspace({sessionId});}
function append(){
  let s=latest().structuredContent;
  if(s.workspace.revision!==1) throw Error("Unexpected starting revision");
  s=refineHomeWorkspace({sessionId,expectedRevision:1,operations:[
    {type:"append-discovery",properties:[reviewFixture().properties[1]]}
  ]}).structuredContent;
  return refineHomeWorkspace({sessionId,expectedRevision:s.workspace.revision,operations:[
    {type:"attach-evidence",propertyPublisher:"Fixture listings",propertySourceId:"B",claim:priceUpdate()}
  ]});
}
const harness=`<!doctype html><html><body><pre id="outcome">RUNNING</pre><iframe id="view" style="width:680px;height:900px"></iframe><script>
const out=document.getElementById("outcome");const frame=document.getElementById("view");
let packet,stage=0,working=false;
const assert=(condition,message)=>{if(!condition)throw Error(message)};
const notify=(result)=>frame.contentWindow.postMessage({jsonrpc:"2.0",method:"ui/notifications/tool-result",params:result},"*");
const get=async path=>{const res=await fetch(path);if(!res.ok)throw Error(path);return res.json()};
window.addEventListener("message",async event=>{
  if(event.source!==frame.contentWindow)return;
  const msg=event.data;
  if(msg.method==="ui/initialize")event.source.postMessage({jsonrpc:"2.0",id:msg.id,result:{protocolVersion:msg.params.protocolVersion,hostInfo:{name:"Fixture Host",version:"1.0.0"},hostCapabilities:{serverTools:{}},hostContext:{theme:"light",displayMode:"inline",availableDisplayModes:["inline"]}}},"*");
  else if(msg.method==="ui/notifications/initialized")setTimeout(()=>notify(packet),50);
  else if(msg.method==="tools/call"){
    assert(msg.params.name==="get_home_workspace","unexpected tool");
    const result=await get("/latest");
    event.source.postMessage({jsonrpc:"2.0",id:msg.id,result},"*");
  }
});
const ids=d=>Array.from(d.querySelectorAll(".property-card[data-property-id]")).map(el=>JSON.parse(el.dataset.propertyId)[1]).join(",");
const check=(d,group,revision,expected)=>{
  const list=d.getElementById("results");
  assert(list.dataset.activePropertyGroup===group,"filter: "+list.dataset.activePropertyGroup);
  assert(list.dataset.workspaceRevision===String(revision),"revision: "+list.dataset.workspaceRevision);
  assert(ids(d)===expected,"cards: "+ids(d)+" expected "+expected);
  assert(Number(list.dataset.cardCount)===expected.split(",").filter(Boolean).length,"card count");
};
(async()=>{
 packet=await get("/initial");frame.src="/widget";
 const timer=setInterval(async()=>{
  if(working)return;
  try{
   const d=frame.contentDocument;const list=d?.getElementById("results");if(!list?.dataset.workspaceRevision)return;
   if(stage===0){
    check(d,"recommended",1,"A");working=true;
    packet=await get("/append");stage=1;
    d.getElementById("refresh-results").click();working=false;
   }else if(stage===1 && list.dataset.workspaceRevision==="3"){
    check(d,"recommended",3,"A,B");
    assert(d.querySelector(".decision-brief").textContent.includes("$526,000"),"price delta");
    assert(d.querySelector(".decision-brief").textContent.includes("Best value"),"value pick");
    const sort=d.getElementById("property-sort");sort.value="best-value";sort.dispatchEvent(new Event("change"));
    check(d,"recommended",3,"B,A");
    assert(d.querySelector(".property-card").textContent.includes("$1,199,000"),"resolved card ask");
    d.querySelector('[data-property-group="sold"]').click();check(d,"sold",3,"E,F,G,H");
    d.querySelector('[data-property-group="all"]').click();assert(d.querySelectorAll(".property-card").length===12,"all saved");
    stage=2;frame.src="/widget?reopen=1";
   }else if(stage===2 && frame.contentWindow.location.search.includes("reopen") && list.dataset.workspaceRevision==="3"){
    check(d,"recommended",3,"A,B");out.textContent="PASS: initial one; refreshed two; sorted B,A; sold four; all 12; reopened same revision";
    clearInterval(timer);
   }
  }catch(error){out.textContent="FAIL: "+error.message;clearInterval(timer)}
 },40);
})();
</script></body></html>`;
const server=createServer((req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  try {
    if(path==="/widget"){res.setHeader("content-type","text/html");res.end(widget);return;}
    if(path==="/"){res.setHeader("content-type","text/html");res.end(harness);return;}
    const value=path==="/initial"?initial:path==="/append"?append():path==="/latest"?latest():null;
    if(!value){res.statusCode=404;res.end();return;}res.setHeader("content-type","application/json");res.end(JSON.stringify(value));
  }catch(e){res.statusCode=500;res.end(String(e))}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const profile=await mkdtemp(join(tmpdir(),"hl017-browser-"));
try{
 const bin=process.env.CHROMIUM_BIN || "chromium";
 const child=spawn(bin,["--headless","--disable-gpu","--no-sandbox","--disable-dev-shm-usage",
   "--disable-background-networking","--no-first-run","--user-data-dir="+profile,
   "--virtual-time-budget=15000","--dump-dom","http://127.0.0.1:"+server.address().port+"/"]);
 let stdout="",stderr="";
 child.stdout.on("data",v=>stdout+=v);child.stderr.on("data",v=>stderr+=v);
 const code=await new Promise((resolve,reject)=>{child.on("error",reject);child.on("close",resolve)});
 const match=stdout.match(/<pre id="outcome">([^<]*)<\/pre>/);
 if(code!==0||!match?.[1].startsWith("PASS:"))throw Error("Widget harness not passed: "+(match?.[1]??stderr.slice(-500)));
 console.log(match[1]);
}finally{server.close();await rm(profile,{recursive:true,force:true});}
