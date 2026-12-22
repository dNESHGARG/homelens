import { z } from "zod";

export const MAX_PROPERTY_PHOTOS = 8;
const httpsUrl = z.string().max(2048).url().refine(value => {
  const u = new URL(value);
  return u.protocol === "https:" && !u.username && !u.password;
}, "Use a public HTTPS URL without credentials");
export const propertyPhotoSchema = z.object({
  url: httpsUrl,
  sourceUrl: httpsUrl,
  attribution: z.string().trim().min(1).max(200),
  displayAuthorized: z.literal(true)
}).strict().describe("Exact property photograph explicitly authorized for embedding by its rights holder; a public URL alone is not authorization.");
export type PropertyPhoto = z.infer<typeof propertyPhotoSchema>;
export type PropertyPhotos = { photo?: PropertyPhoto; photos?: PropertyPhoto[] };
export const propertyGallerySchema = z.array(propertyPhotoSchema).min(1).max(MAX_PROPERTY_PHOTOS).optional();

/** Preserve the legacy primary image and append only new, nonconflicting observations. */
export function mergePropertyPhotos(previous: PropertyPhotos, incoming: PropertyPhotos): PropertyPhotos {
  if (previous.photo && incoming.photo && JSON.stringify(previous.photo) !== JSON.stringify(incoming.photo))
    throw new Error("Existing photo cannot be overwritten");
  const photo = previous.photo ?? incoming.photo;
  const all = new Map<string, PropertyPhoto>();
  for (const item of [photo, ...(previous.photos ?? []), ...(incoming.photos ?? [])]) {
    if (!item) continue;
    const prior = all.get(item.url);
    if (prior && JSON.stringify(prior) !== JSON.stringify(item)) throw new Error("Conflicting photo provenance");
    all.set(item.url, item);
  }
  if (all.size > MAX_PROPERTY_PHOTOS) throw new Error("Too many property photos");
  if (photo) all.delete(photo.url);
  return { ...(photo ? {photo} : {}), ...(all.size ? {photos:[...all.values()]} : {}) };
}

export function validPropertyPhotos(value: PropertyPhotos): boolean {
  try { mergePropertyPhotos({}, value); return true; } catch { return false; }
}
