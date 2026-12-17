import type { PropertyDecision, PropertyCriterion } from "./property-decision.ts";

/** A preference fit score, never a probability, accuracy or confidence score. */
export interface RankedDecision {
  decision: PropertyDecision;
  eligibility: "eligible" | "needs-verification" | "known-mismatch" | "excluded";
  preferenceFit: {
    supportedWeight: number;
    possibleWeight: number;
    unresolvedWeight: number;
    percent: number | null;
  };
  reasons: string[];
}

const order: Record<RankedDecision["eligibility"], number> = {
  eligible: 0, "needs-verification": 1, "known-mismatch": 2, excluded: 3
};

/** Does not mutate input property evidence, criteria or decisions. */
export function rankPropertyDecisions(
  decisions: readonly PropertyDecision[], criteria: readonly PropertyCriterion[]
): RankedDecision[] {
  if (new Set(criteria.map(c => c.id)).size !== criteria.length)
    throw new Error("Duplicate criterion ID");
  const preferences = criteria.filter(c => c.importance === "prefer");
  for (const c of preferences) {
    if (c.weight !== undefined && (!Number.isFinite(c.weight) || c.weight < 0 || c.weight > 100))
      throw new Error("Preference weights must be finite numbers from 0 to 100");
  }
  const possibleWeight = preferences.reduce((sum, c) => sum + (c.weight ?? 1), 0);
  return decisions.map(decision => {
    const results = new Map(decision.criteria.map(item => [item.criterion.id, item]));
    const supportedWeight = preferences.reduce((sum, c) =>
      sum + (results.get(c.id)?.status === "verified" ? c.weight ?? 1 : 0), 0);
    const unresolvedWeight = preferences.reduce((sum, c) => {
      const status = results.get(c.id)?.status;
      return sum + (status === "unknown" || status === "conflicting" ? c.weight ?? 1 : 0);
    }, 0);
    const eligibility: RankedDecision["eligibility"] =
      decision.classification === "confirmed-property-fit" ? "eligible" :
      decision.classification === "known-mismatch" ? "known-mismatch" :
      decision.classification === "excluded" ? "excluded" : "needs-verification";
    const reasons = decision.criteria.filter(item => item.criterion.importance !== "open")
      .map(item => item.criterion.userText + ": " +
        (item.status === "verified" ? "source-supported" :
          item.status === "contradicted" ? "known mismatch" :
          item.status === "conflicting" ? "conflicting sources" : "unverified"));
    return {
      decision, eligibility,
      preferenceFit: {
        supportedWeight, possibleWeight, unresolvedWeight,
        percent: possibleWeight > 0 ? Math.round(100 * supportedWeight / possibleWeight) : null
      },
      reasons
    };
  }).sort((a, b) =>
    order[a.eligibility] - order[b.eligibility] ||
    (b.preferenceFit.percent ?? -1) - (a.preferenceFit.percent ?? -1) ||
    a.decision.property.provider.localeCompare(b.decision.property.provider) ||
    a.decision.property.sourceId.localeCompare(b.decision.property.sourceId));
}
