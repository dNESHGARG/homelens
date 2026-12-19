import type { ResolvedAsk } from "./asking-price.ts";
import { evaluatePropertyDecision } from "./property-decision.ts";
import type { PropertyCriterion, PropertyDecision, PropertyCriterionResult, ScopedNumericEvidence } from "./property-decision.ts";
import type { PropertyRecord } from "../../data/src/property-records.ts";

/** A bounded comparison of explicitly supplied records, never a market-wide recommendation. */
export interface ComparisonCandidate {
  record: PropertyRecord;
  /** Retrieval time is not verification or source-update time. */
  fetchedAt: string;
  askingPrice?: ResolvedAsk;
  scoped?: ScopedNumericEvidence;
  bathroomCaveat?:string;
}
export interface ComparisonCell {
  propertyKey: string;
  status: PropertyCriterionResult["status"];
  actual?: number;
  explanation: string;
  sourceReferences: { provider: string; reference: string; observedAt: string }[];
  nextAction?: string;
}
export interface ComparisonRow {
  criterion: PropertyCriterion;
  cells: ComparisonCell[];
}
export interface ComparisonResult {
  kind: "property-comparison";
  criteria: PropertyCriterion[];
  properties: PropertyDecision[];
  rows: ComparisonRow[];
  summaries: {
    propertyKey: string;
    verifiedMusts: number;
    contradictedMusts: number;
    unknownMusts: number;
    conflictingMusts: number;
    verifiedPreferences: number;
    missingPreferences: number;
    excluded: boolean;
  }[];
  disclosure: string;
  recommendation: "insufficient-evidence";
}

/** No score or best-home claim: confidence, source coverage and priorities are not interchangeable. */
export function compareProperties(
  candidates: readonly ComparisonCandidate[],
  criteria: readonly PropertyCriterion[]
): ComparisonResult {
  if (candidates.length < 2 || candidates.length > 3)
    throw new Error("Compare 2 or 3 supplied properties");
  if (!criteria.length || criteria.length > 30)
    throw new Error("Supply 1 to 30 common criteria");
  if (new Set(criteria.map(c => c.id)).size !== criteria.length)
    throw new Error("Duplicate criterion ID");
  const keys = candidates.map(({ record }) => record.provider + ":" + record.sourceId);
  if (new Set(keys).size !== keys.length || keys.some(key => key === ":" || key.endsWith(":")))
    throw new Error("Each property must have a distinct provider and source ID");
  // Each property is evaluated independently with the same criteria and its own fetchedAt.
  const properties = candidates.map(({ record, fetchedAt, askingPrice, scoped, bathroomCaveat }) =>
    evaluatePropertyDecision(record, criteria, fetchedAt,[],{},askingPrice,scoped,bathroomCaveat));
  const rows: ComparisonRow[] = criteria.map((criterion, index) => ({
    criterion,
    cells: properties.map((decision, propertyIndex) => {
      const outcome = decision.criteria[index];
      return {
        propertyKey: keys[propertyIndex],
        status: outcome.status,
        ...(outcome.actual === undefined ? {} : { actual: outcome.actual }),
        explanation: outcome.explanation,
        sourceReferences: outcome.evidence.map(item => item.source),
        ...(outcome.nextAction ? { nextAction: outcome.nextAction } : {})
      };
    })
  }));
  const summaries = properties.map((decision, index) => {
    const required = decision.criteria.filter(item => item.criterion.importance === "must");
    const preferred = decision.criteria.filter(item => item.criterion.importance === "prefer");
    return {
      propertyKey: keys[index],
      verifiedMusts: required.filter(item => item.status === "verified").length,
      contradictedMusts: required.filter(item => item.status === "contradicted").length,
      unknownMusts: required.filter(item => item.status === "unknown").length,
      conflictingMusts: required.filter(item => item.status === "conflicting").length,
      verifiedPreferences: preferred.filter(item => item.status === "verified").length,
      missingPreferences: preferred.filter(item => item.status !== "verified").length,
      excluded: decision.classification === "excluded"
    };
  });
  return {
    kind: "property-comparison",
    criteria: [...criteria],
    properties,
    rows,
    summaries,
    disclosure: "Only supplied properties were evaluated. This is not a complete market search. " +
      "Property characteristics are provider observations, not independently verified real-world facts. " +
      "Current sale/rental availability is unknown for every property.",
    recommendation: "insufficient-evidence"
  };
}
