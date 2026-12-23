import { z } from "zod";

/** The owning revisioned WorkspaceRepository stores these IDs atomically
 * with the workspace. No separate cache, provider call or global user state. */
export const favoriteOperation = z.object({
  type: z.literal("set-favorite"),
  propertyId: z.string().min(1).max(600),
  favorite: z.boolean()
}).strict();

export function projectFavorites(saved: readonly string[], available: readonly string[]) {
  const valid = new Set(available);
  return { scope: "workspace-session" as const,
    propertyIds: [...new Set(saved)].filter(id => valid.has(id)),
    disclosure: "Favorites are saved for this search session only." };
}

/** Explicit desired membership, not a toggle: repeated requests cannot invert
 * state. Reject foreign or stale identity even on remove. */
export function setFavorite(saved: readonly string[], available: readonly string[], id: string, favorite: boolean): string[] {
  if (!available.includes(id)) throw new Error("FAVORITE_PROPERTY_UNKNOWN: choose a property in the current workspace.");
  const next = new Set(projectFavorites(saved, available).propertyIds);
  if (favorite) next.add(id); else next.delete(id);
  return [...next];
}

/** Preserve a favorite after additive source association changes its card ID,
 * provided every prior source record belongs to exactly one new card. Never
 * spread a favorite over split or ambiguous identities. */
export function remapFavoriteIds(saved:readonly string[],before:readonly {id:string;sourceRecordIds:readonly string[]}[],after:readonly {id:string;sourceRecordIds:readonly string[]}[]):string[]{
  const existing=new Set(after.map(card=>card.id));
  const oldCards=new Map(before.map(card=>[card.id,card]));
  return [...new Set(saved.flatMap(id=>{
    if(existing.has(id))return [id];
    const previous=oldCards.get(id)?.sourceRecordIds;
    if(!previous?.length)return [];
    const matches=after.filter(card=>previous.every(source=>card.sourceRecordIds.includes(source)));
    return matches.length===1?[matches[0].id]:[];
  }))];
}
