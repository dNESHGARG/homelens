import { normalizePropertyCriterion } from "./property-decision.ts";
import type { RawEvidenceLedger } from "./raw-evidence.ts";
import type { SourcedRankingInput } from "./sourced-evidence.ts";
type Property = SourcedRankingInput["properties"][number];
type Criterion = SourcedRankingInput["criteria"][number];
type Dossier = NonNullable<Property["dossier"]>;
type Claim = Dossier["claims"];
type PropertyEntity = Omit<Property,"dossier"> & { dossier?: Omit<Dossier,"claims"> };

/** Source record identity is an exact tuple. Cross-publisher address matches are
 * NOT established property identity; retain them separately until adjudicated. */
export const sourceIdentity = (source: {publisher:string;recordId:string}): string =>
  JSON.stringify([source.publisher, source.recordId]);

export interface CanonicalWorkspaceState {
  rawEvidence: RawEvidenceLedger;
  records: Record<string, PropertyEntity>;
  recordOrder: string[];
  observations: Record<string, Claim>;
  criteria: Record<string, Criterion>;
  criterionOrder: string[];
  context: Omit<SourcedRankingInput,"properties"|"criteria">;
}

/** Normalize once at the ingestion / commit boundary. No duplicated mutable
 * ranking, eligibility or criterion outcome lives in the domain state. */
export function normalizeWorkspace(input: SourcedRankingInput, rawEvidence: RawEvidenceLedger = []): CanonicalWorkspaceState {
  const { properties, criteria, ...context } = structuredClone(input);
  return {
    context,
    rawEvidence: structuredClone(rawEvidence),
    records: Object.fromEntries(properties.map(({dossier,...property}) => [
      sourceIdentity(property.source),
      dossier ? { ...property, dossier: { ...Object.fromEntries(Object.entries(dossier).filter(([key]) => key !== "claims")) } } : property
    ])),
    recordOrder: properties.map(p => sourceIdentity(p.source)),
    observations: Object.fromEntries(properties.filter(p => p.dossier).map(p => [sourceIdentity(p.source), p.dossier!.claims])),
    criteria: Object.fromEntries(criteria.map(c => [c.id,normalizePropertyCriterion(c)])),
    criterionOrder: criteria.map(c => c.id)
  };
}

/** Compatibility projection for existing source-based evaluators and tools. */
export function selectWorkspaceInput(state: CanonicalWorkspaceState): SourcedRankingInput {
  return structuredClone({
    ...state.context,
    properties: state.recordOrder.map(id => {
      const {dossier,...record} = state.records[id];
      return dossier ? { ...record, dossier: { ...dossier, claims: state.observations[id] ?? [] } } : record;
    }),
    criteria: state.criterionOrder.map(id => state.criteria[id])
  });
}
