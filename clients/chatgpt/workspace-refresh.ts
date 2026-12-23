type WorkspaceRef={sessionId:string;revision:number};
type SavedSnapshot={kind?:string;workspace?:WorkspaceRef};
export type RefreshOutcome="updated"|"reloaded";
/** Equal revision still rehydrates the UI; never downgrade or replace another
 * session. A read can finish after the host has supplied a newer revision. */
export function classifyWorkspaceRefresh(requested:WorkspaceRef,current:WorkspaceRef|undefined,next:SavedSnapshot|undefined):RefreshOutcome{
  if(!current||current.sessionId!==requested.sessionId||next?.kind!=="ranked-sourced-properties"||
    next.workspace?.sessionId!==requested.sessionId||!Number.isSafeInteger(next.workspace.revision)||
    next.workspace.revision<Math.max(requested.revision,current.revision))throw Error("Unexpected or stale saved workspace response");
  return next.workspace.revision>current.revision?"updated":"reloaded";
}
