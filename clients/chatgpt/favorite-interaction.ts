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
