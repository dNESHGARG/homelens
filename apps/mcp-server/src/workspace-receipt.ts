import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { getHomeWorkspace, getWorkspaceInputSchema } from "../../../packages/application/src/home-workspace.ts";

export const VERSION: string = JSON.parse(readFileSync(new URL("../../../plugins/homelens/plugin.json",import.meta.url),"utf8")).version;
const configuredCommit=process.env.HOMELENS_BUILD_COMMIT??process.env.RENDER_GIT_COMMIT;
export const runtimeReceipt = Object.freeze({
  version:VERSION, buildCommit:configuredCommit&&/^[0-9a-f]{40}$/i.test(configuredCommit)?configuredCommit:null,
  instanceId:randomUUID(), persistence:"process-local" as const, comparisonFormatVersion:1
});
type WorkspaceResult = ReturnType<typeof getHomeWorkspace>;
export function withWorkspaceReceipt(result:WorkspaceResult, textFirst=false) {
  const s=result.structuredContent;
  const receiptText="HomeLens "+VERSION+" · session "+s.workspace.sessionId+" · saved revision "+s.workspace.revision+
    " · "+s.textPresentation.retainedSourceRecords+" source records / "+s.textPresentation.inventory.length+" property entries. Exact comparison available via get_home_comparison for this session and revision.";
  return {...result,content:[...(textFirst?[{type:"text" as const,text:s.textPresentation.text}]:result.content),{type:"text" as const,text:receiptText}],
    structuredContent:{...s,runtimeReceipt}};
}
export const comparisonInputSchema=getWorkspaceInputSchema.extend({expectedRevision:z.number().int().positive()}).strict();
export function getSavedComparison(input:z.infer<typeof comparisonInputSchema>) {
  const result=getHomeWorkspace({sessionId:input.sessionId});
  const s=result.structuredContent;
  if(s.workspace.revision!==input.expectedRevision)throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before requesting this comparison.");
  const comparison=s.textPresentation.comparison;
  // No new search, ranking, truncation or host-side artifact generation.
  const metadata=s.textPresentation.metadataOnly;
  const oneLine=(text:string)=>text.replace(/[\r\n\t]+/g," ");
  const metadataLines=metadata.length?["","## Other encountered leads (metadata only, not evaluated)",...metadata.map(lead=>"- "+oneLine(lead.address)+" — "+oneLine(lead.reason??"not fully acquired"))]:[];
  const unaccountedCount=s.textPresentation.unaccounted.length;
  const markdown=["# HomeLens comparison — revision "+s.workspace.revision,
    "HomeLens "+runtimeReceipt.version+" · "+(runtimeReceipt.buildCommit??"build commit unknown"),"",comparison.markdown,...metadataLines,...(unaccountedCount?["","Additional traced identities without saved records: "+unaccountedCount+"."]:[])].join("\n");
  return {content:[{type:"text" as const,text:markdown}],structuredContent:{
    kind:"saved-home-comparison" as const,workspace:s.workspace,runtimeReceipt,comparison,markdown,
    metadataOnly:s.textPresentation.metadataOnly,unaccounted:s.textPresentation.unaccounted}};
}
export function workspaceError(input:{sessionId:string;expectedRevision?:number},error:unknown) {
  const reason=error instanceof Error?error.message:"";
  const code=["WORKSPACE_UNAVAILABLE","STALE_WORKSPACE_REVISION","DISCOVERY_INCOMPLETE","DISCOVERY_IN_PROGRESS","DISCOVERY_PASS_REQUIRED"].find(c=>reason.startsWith(c+":"))??"WORKSPACE_OPERATION_FAILED";
  let currentRevision:number|null=null;
  try {currentRevision=getHomeWorkspace({sessionId:input.sessionId}).structuredContent.workspace.revision;}catch{}
  const message= code==="WORKSPACE_OPERATION_FAILED"?"HomeLens could not complete the operation. Review the requested changes and retry against the current revision.":reason;
  return {isError:true,content:[{type:"text" as const,text:code+" — "+message+" No changes saved. "+(currentRevision===null?"Workspace unavailable in this runtime.":"Current saved revision: "+currentRevision+".")}],
    structuredContent:{kind:"workspace-operation-error" as const,success:false,saved:false,code,message,sessionId:input.sessionId,expectedRevision:input.expectedRevision??null,currentRevision,runtimeReceipt}};
}
