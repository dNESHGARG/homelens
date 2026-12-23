/** UI-only optimistic membership. The acknowledged snapshot is not mutated
 * until a same-session, next-revision receipt confirms the exact desired set. */
export type FavoriteVersion = {sessionId:string;revision:number};
export type FavoriteMembership = {scope:"workspace-session";propertyIds:string[];disclosure:string};
export type FavoritePending = {workspace:FavoriteVersion;propertyId:string;favorite:boolean};
export type FavoriteReceipt = {kind:"favorite-mutation-receipt";workspace:FavoriteVersion;favorites:FavoriteMembership};

export function displayedFavoriteIds(saved:readonly string[],workspace:FavoriteVersion|undefined,pending:FavoritePending|undefined):string[]{
  if(!workspace||!pending||workspace.sessionId!==pending.workspace.sessionId||workspace.revision!==pending.workspace.revision)return [...saved];
  const ids=new Set(saved);
  if(pending.favorite)ids.add(pending.propertyId);else ids.delete(pending.propertyId);
  return [...ids];
}

export function acceptsFavoriteReceipt(receipt:FavoriteReceipt,pending:FavoritePending,saved:readonly string[]):boolean{
  if(receipt.kind!=="favorite-mutation-receipt"||receipt.workspace?.sessionId!==pending.workspace.sessionId||
     receipt.workspace.revision!==pending.workspace.revision+1||receipt.favorites?.scope!=="workspace-session"||
     !Array.isArray(receipt.favorites.propertyIds))return false;
  const expected=new Set(displayedFavoriteIds(saved,pending.workspace,pending));
  const actual=receipt.favorites.propertyIds;
  return actual.length===expected.size&&new Set(actual).size===actual.length&&actual.every(id=>expected.has(id));
}

type FavoriteResponse={isError?:boolean;structuredContent?:unknown};
type FavoriteSnapshot={kind:string;workspace?:FavoriteVersion;favorites?:FavoriteMembership};
function validMembership(value:FavoriteMembership|undefined):value is FavoriteMembership{
  return value?.scope==="workspace-session"&&Array.isArray(value.propertyIds)&&
    value.propertyIds.every(id=>typeof id==="string")&&new Set(value.propertyIds).size===value.propertyIds.length;
}
function readSnapshot(result:FavoriteResponse,pending:FavoritePending):FavoriteSnapshot|undefined{
  const snapshot=result.structuredContent as FavoriteSnapshot|undefined;
  if(result.isError||snapshot?.kind!=="ranked-sourced-properties"||snapshot.workspace?.sessionId!==pending.workspace.sessionId||
    !Number.isInteger(snapshot.workspace.revision)||snapshot.workspace.revision<pending.workspace.revision||!validMembership(snapshot.favorites))return;
  return snapshot;
}
/** The transport may lose a successful write receipt. Always reconcile against
 * the latest saved workspace before rolling back; never replace the full set
 * with a card-local toggle or retry a possibly committed write. */
export async function persistFavorite<T extends FavoriteResponse>(
  pending:FavoritePending,saved:readonly string[],write:()=>Promise<T>,read:()=>Promise<T>
):Promise<{receipt?:FavoriteReceipt;result?:T;confirmed:boolean;message:string}>{
  const desired=(ids:readonly string[])=>ids.includes(pending.propertyId)===pending.favorite;
  const success=pending.favorite?"Added to favorites.":"Removed from favorites.";
  let code="";
  try{
    const response=await write(),data=response.structuredContent as FavoriteReceipt|undefined;
    if(!response.isError&&data&&acceptsFavoriteReceipt(data,pending,saved))
      return {receipt:data,confirmed:true,message:success};
    const snapshot=readSnapshot(response,pending);
    if(snapshot&&snapshot.workspace!.revision>pending.workspace.revision&&desired(snapshot.favorites!.propertyIds))
      return {result:response,confirmed:true,message:success};
    const error=response.structuredContent as {kind?:string;code?:string}|undefined;
    if(error?.kind==="workspace-operation-error")code=error.code??"";
  }catch{/* An absent receipt is not evidence of failure. */}
  try{
    const result=await read(),snapshot=readSnapshot(result,pending);
    if(snapshot){
      const confirmed=desired(snapshot.favorites!.propertyIds);
      return {result,confirmed,message:confirmed?success:
        "Favorite not saved. Latest saved favorites restored; tap again to retry."};
    }
  }catch{/* Keep the last acknowledged favorites, not an invented state. */}
  return {confirmed:false,message:code==="WORKSPACE_UNAVAILABLE"?
    "Saved workspace unavailable. Reopen it to save favorites.":"Could not confirm favorite. Refresh saved results before retrying."};
}
