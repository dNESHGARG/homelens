import { z } from "zod";

/** Caller-reported search activity, independent of the property handoff.
 * A completed pass means the caller performed it, not that the market is covered.
 */
export const discoveryIdentitySchema = z.object({
  publisher: z.string().trim().min(1).max(100),
  recordId: z.string().trim().min(1).max(120)
}).strict();
type Identity = z.infer<typeof discoveryIdentitySchema>;
const identityKey = (item: Identity) => JSON.stringify([item.publisher, item.recordId]);
export const discoveryPassSchema = z.object({
  id: z.string().trim().min(1).max(80),
  kind: z.enum(["broad", "targeted", "complementary", "follow-up"]),
  sourceLabel: z.string().trim().min(1).max(150),
  query: z.string().trim().min(1).max(1000).describe("Actual executed query, if available; never reconstruct an unknown query.").optional(),
  outcome: z.enum(["completed", "limited", "unavailable", "not-needed"]),
  candidates: z.array(discoveryIdentitySchema).max(100),
  limitation: z.string().trim().min(1).max(300).optional()
}).strict().refine(pass =>
  new Set(pass.candidates.map(identityKey)).size === pass.candidates.length,
  "Duplicate identity in search pass"
).refine(pass =>
  pass.outcome === "completed" ||
  (!!pass.limitation && (pass.outcome === "limited" || pass.candidates.length === 0)),
  "Limited, unavailable or unnecessary passes need an explanation; unperformed passes cannot report candidates"
);
export const discoveryPassesSchema = z.array(discoveryPassSchema).max(12).refine(passes =>
  new Set(passes.map(pass => pass.id)).size === passes.length,
  "Duplicate search pass ID"
).refine(passes =>
  new Set(passes.flatMap(pass => pass.candidates.map(identityKey))).size <= 200,
  "Search trace capacity exceeded (200 source identities)"
);
export type DiscoveryPass = z.infer<typeof discoveryPassSchema>;

/** Reconcile the union of reported identities, without treating metadata as
 * evaluated homes or inferring why an unmatched identity was not saved. */
export function reconcileDiscovery(
  full: readonly Identity[],
  metadata: readonly Identity[],
  passes: readonly DiscoveryPass[] | undefined
) {
  const fullKeys = new Set(full.map(identityKey));
  const known = new Set([...fullKeys, ...metadata.map(identityKey)]);
  const traced = new Map<string, Identity>();
  for (const pass of passes ?? []) for (const candidate of pass.candidates)
    traced.set(identityKey(candidate), candidate);
  const unaccounted = [...traced].filter(([key]) => !known.has(key)).map(([, identity]) => identity);
  const expectedKinds = ["broad", "targeted", "complementary"] as const;
  const unreportedPassKinds = expectedKinds.filter(kind => !(passes ?? []).some(pass => pass.kind === kind));
  return {
    traceReported: !!passes?.length,
    marketCoverage: "unknown" as const,
    recordedIdentities: known.size,
    fullRecords: fullKeys.size,
    metadataOnly: known.size - fullKeys.size,
    reportedPassIdentities: passes?.length ? traced.size : null,
    unaccounted,
    untracedRecordedIdentities: passes?.length
      ? [...known].filter(key => !traced.has(key)).length : null,
    unreportedPassKinds,
    passes: (passes ?? []).map(pass => ({
      id: pass.id, kind: pass.kind, sourceLabel: pass.sourceLabel,
      outcome: pass.outcome, limitation: pass.limitation, ...(pass.query ? {query:pass.query}:{}),
      encountered: pass.candidates.length,
      accounted: pass.candidates.filter(candidate => known.has(identityKey(candidate))).length
    })),
    limitation: "Caller-reported search passes only; HomeLens did not independently perform the searches. Overall market coverage and relevant-property recall are unknown."
  };
}
