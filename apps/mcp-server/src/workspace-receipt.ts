import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { debugEntryLabel } from "../../../packages/application/src/chatgpt-debug.ts";
import { getHomeWorkspace, getWorkspaceInputSchema, getHomeDiscoveryDebug, getHomeInputDebug, getDiscoveryDebugInputSchema } from "../../../packages/application/src/home-workspace.ts";

export const VERSION: string = JSON.parse(readFileSync(new URL("../../../plugins/homelens/plugin.json",import.meta.url),"utf8")).version;
const configuredCommit=process.env.HOMELENS_BUILD_COMMIT??process.env.RENDER_GIT_COMMIT;
export const runtimeReceipt = Object.freeze({
  version:VERSION, buildCommit:configuredCommit&&/^[0-9a-f]{40}$/i.test(configuredCommit)?configuredCommit:null,
  instanceId:randomUUID(), persistence:"process-local" as const, comparisonFormatVersion:2
});
type WorkspaceResult = ReturnType<typeof getHomeWorkspace>;
// The complete comparison is a revision-bound MCP resource, not a host-created
// local file or public HTTP URL. No workspace IDs are listed or discoverable.
export const comparisonResourceTemplate="homelens://workspace/{sessionId}/{revision}/comparison.md";
function comparisonExport(s:WorkspaceResult["structuredContent"]) {
  const comparison=s.textPresentation.comparison;
  const metadata=s.textPresentation.metadataOnly;
  const oneLine=(text:string)=>text.replace(/[\r\n\t]+/g," ");
  const metadataLines=metadata.length?["","## Other encountered leads (metadata only, not evaluated)",...metadata.map(lead=>"- "+oneLine(lead.address)+" — "+oneLine(lead.reason??"not fully acquired"))]:[];
  const unaccountedCount=s.textPresentation.unaccounted.length;
  // The compact table is intentionally selective. The report must also expose
  // every retained observation, including unrecognized labels and duplicates,
  // independently of any semantic mapping, criterion or decision group.
  const mdCell=(value:unknown)=>String(value??"—").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("|","\\|").replace(/[\r\n\t]/g," ");
  const coverageLines=["","## Discovery coverage","Workspace phase: "+s.workspace.phase+". Market coverage unknown.",
    ...(s.workspace.discoveryLimitation?["Caller-reported limitations and handoff gaps: "+mdCell(s.workspace.discoveryLimitation)]:[]),
    "Unstructured limitations are not reconciled listing-status evidence. Missing source records cannot be evaluated."];
  const derivedLines=["","## Derived geographic reference information","Not submitted listing facts. Geography derives from reported locality, not independently verified addresses."];
  for(const property of s.textPresentation.properties){
    const derivations=property.criteria.flatMap(c=>c.geographicDerivations);
    if(!property.cityDistance&&!derivations.length)continue;
    derivedLines.push("- "+mdCell([property.address,property.city,property.state].filter(Boolean).join(", "))+": "+
      [property.cityDistance?property.cityDistance.miles+" mi to "+property.cityDistance.to+" ("+property.cityDistance.method+"; "+property.cityDistance.reference+")":null,
        ...derivations.map(d=>d.detail+" ("+d.source.url+")")].filter(Boolean).map(mdCell).join("; "));
  }
  const evidenceLines=["","## Retained source observations","All retained observations, including facts not interpreted by HomeLens. Source reports only; the exact accepted argument archive is available separately."];
  for(const property of s.textPresentation.properties){
    evidenceLines.push("","### "+mdCell([property.address,property.city,property.state].filter(Boolean).join(", ")),
      "| Original label | Reported value | Units | Qualifier | Source | Observed at |",
      "| --- | --- | --- | --- | --- | --- |");
    for(const o of property.observations){
      evidenceLines.push("| "+[o.label,o.value,o.units,o.qualifier,o.source.publisher+" — "+o.source.url,o.source.observedAt].map(mdCell).join(" | ")+" |");
    }
    if(!property.observations.length)evidenceLines.push("| — | No retained observations | — | — | — | — |");
  }
  const markdown=["# HomeLens comparison — revision "+s.workspace.revision,
    "HomeLens "+runtimeReceipt.version+" · "+(runtimeReceipt.buildCommit??"build commit unknown"),"",...coverageLines,"",comparison.markdown,...metadataLines,...(unaccountedCount?["","Additional traced identities without saved records: "+unaccountedCount+"."]:[]),...(derivedLines.length>3?derivedLines:[]),...evidenceLines].join("\n");
  const report={filename:"HomeLens-"+s.workspace.sessionId+"-revision-"+s.workspace.revision+".md",
    uri:"homelens://workspace/"+s.workspace.sessionId+"/"+s.workspace.revision+"/comparison.md",mimeType:"text/markdown",
    bytes:Buffer.byteLength(markdown,"utf8"),sha256:createHash("sha256").update(markdown,"utf8").digest("hex"),revision:s.workspace.revision,
    propertyEntries:s.textPresentation.inventory.length,sourceRecords:s.textPresentation.retainedSourceRecords};
  return {markdown,report};
}
function reportLink(report:ReturnType<typeof comparisonExport>["report"]) {
  return {type:"resource_link" as const,uri:report.uri,name:report.filename,mimeType:report.mimeType,
    title:"Complete HomeLens comparison",description:"Exact saved comparison for revision "+report.revision+"; every saved property entry and criterion column.",size:report.bytes};
}
export function withWorkspaceReceipt(result:WorkspaceResult, textFirst=false, includeLatestDebug=false) {
  const s=result.structuredContent;
  const {report}=comparisonExport(s);
  const receiptText="HomeLens "+VERSION+" · session "+s.workspace.sessionId+" · saved revision "+s.workspace.revision+
    " · "+s.textPresentation.retainedSourceRecords+" source records / "+s.textPresentation.inventory.length+" property entries. Exact comparison available via get_home_comparison; original accepted arguments and fact lineage via get_home_input_debug for this session and revision.";
  const reportInstruction="Complete report: "+report.filename+" ("+report.propertyEntries+" property entries; resource "+report.uri+"). For each initial or refined search, provide the user a verified downloadable copy of the exact saved comparison when the host supports file creation or resource downloads. Use the attached resource or get_home_comparison with this session and revision; never regenerate or sample the report. If the host cannot deliver a file, display the complete canonical inventory table instead and say download is unavailable. Do not omit the report or claim a file was created without confirmation.";
  const debugBlocks:{type:"text";text:string}[]=[];
  if(includeLatestDebug&&s.chatgptDebugReceipt.entries.some(e=>e.revision===s.workspace.revision)){
    const debug=getHomeDiscoveryDebug({sessionId:s.workspace.sessionId,expectedRevision:s.workspace.revision});
    const entry=debug.archive.find(e=>e.revision===s.workspace.revision)!;
    debugBlocks.push({type:"text",text:debugEntryLabel(entry)});
    if(entry.text!==null)debugBlocks.push({type:"text",text:entry.text});
  }
  // Compact receipt first; it must survive host truncation of long reports.
  // Keep the canonical text intact in the first block for hosts that consume only that block.
  return {...result,content:textFirst?[{type:"text" as const,text:receiptText+"\n"+reportInstruction+"\n\n"+s.textPresentation.text},reportLink(report),...debugBlocks]:
      [...result.content,{type:"text" as const,text:receiptText},...debugBlocks],
    structuredContent:{...s,runtimeReceipt,comparisonExport:report}};
}
export const comparisonInputSchema=getWorkspaceInputSchema.extend({expectedRevision:z.number().int().positive()}).strict();
export function getSavedComparison(input:z.infer<typeof comparisonInputSchema>) {
  const result=getHomeWorkspace({sessionId:input.sessionId});
  const s=result.structuredContent;
  if(s.workspace.revision!==input.expectedRevision)throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before requesting this comparison.");
  const {markdown,report}=comparisonExport(s);
  return {content:[{type:"text" as const,text:markdown},reportLink(report)],structuredContent:{
    kind:"saved-home-comparison" as const,workspace:s.workspace,runtimeReceipt,comparison:s.textPresentation.comparison,markdown,comparisonExport:report,
    metadataOnly:s.textPresentation.metadataOnly,unaccounted:s.textPresentation.unaccounted}};
}
export function readComparisonResource(sessionId:unknown,revision:unknown) {
  const args=comparisonInputSchema.parse({sessionId,expectedRevision:typeof revision==="string"&&/^[1-9]\d*$/.test(revision)?Number(revision):undefined});
  const result=getSavedComparison(args).structuredContent;
  return {contents:[{uri:result.comparisonExport.uri,mimeType:result.comparisonExport.mimeType,text:result.markdown}]};
}
export function getSavedDiscoveryDebug(input:z.infer<typeof getDiscoveryDebugInputSchema>){
  const result=getHomeDiscoveryDebug(input);
  const content:{type:"text";text:string}[]=[{type:"text",text:"HomeLens discovery debug archive · revision "+result.workspace.revision+" · Caller-supplied public-facing responses only. Hidden tool results and subsequent host replies are not observable."}];
  for(const entry of result.archive){
    content.push({type:"text",text:debugEntryLabel(entry)});
    if(entry.text!==null)content.push({type:"text",text:entry.text});
  }
  return {content,structuredContent:{kind:"chatgpt-discovery-debug" as const,...result,runtimeReceipt}};
}
export function getSavedInputDebug(input:z.infer<typeof getDiscoveryDebugInputSchema>){
  const result=getHomeInputDebug(input);
  return {content:[{type:"text" as const,text:"HomeLens accepted argument archive and fact lineage · revision "+result.workspace.revision+" · exact caller-submitted JSON values only, not hidden search or final host reply.\n"+JSON.stringify(result,null,2)}],
    structuredContent:{kind:"home-input-debug" as const,...result,runtimeReceipt}};
}
export function workspaceError(input:{sessionId:string;expectedRevision?:number},error:unknown) {
  const reason=error instanceof Error?error.message:"";
  const code=["WORKSPACE_UNAVAILABLE","STALE_WORKSPACE_REVISION","DISCOVERY_INCOMPLETE","DISCOVERY_IN_PROGRESS","DISCOVERY_PASS_REQUIRED","DEBUG_ARCHIVE_CAPACITY","CHATGPT_DEBUG_REQUIRED"].find(c=>reason.startsWith(c+":"))??"WORKSPACE_OPERATION_FAILED";
  let currentRevision:number|null=null;
  try {currentRevision=getHomeWorkspace({sessionId:input.sessionId}).structuredContent.workspace.revision;}catch{}
  const message= code==="WORKSPACE_OPERATION_FAILED"?"HomeLens could not complete the operation. Review the requested changes and retry against the current revision.":reason;
  return {isError:true,content:[{type:"text" as const,text:code+" — "+message+" No changes saved. "+(currentRevision===null?"Workspace unavailable in this runtime.":"Current saved revision: "+currentRevision+".")}],
    structuredContent:{kind:"workspace-operation-error" as const,success:false,saved:false,code,message,sessionId:input.sessionId,expectedRevision:input.expectedRevision??null,currentRevision,runtimeReceipt}};
}
