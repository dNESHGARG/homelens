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
