/** Provider-neutral evidence contract. These observations do not imply a listing exists. */
export type VerificationStatus = "verified" | "contradicted" | "inferred" | "conflicting" | "unknown";
export type EvidencePolarity = "supports" | "refutes";
export interface EvidenceSource {
  provider: string;
  reference: string;
  observedAt: string;
}
export interface ClaimObservation {
  criterionId: string;
  polarity: EvidencePolarity;
  /** Direct documentary support is verified; interpretation or proxy is inferred. */
  strength: "direct" | "inferred";
  source: EvidenceSource;
  explanation: string;
}
export interface ClaimAssessment {
  criterionId: string;
  status: VerificationStatus;
  sources: ClaimObservation[];
  nextAction?: string;
}
export interface DecisionCriterion {
  id: string;
  userText: string;
  importance: "must" | "prefer" | "open";
  target: string;
  /** Explicit user's weight; does not change a hard constraint. */
  weight?: number;
}
export interface DecisionAssessment {
  evaluations: ClaimAssessment[];
  /** All musts verified, without any contradictory evidence. */
  confirmed: boolean;
  /** At least one known refutation; should not silently relax the requirement. */
  knownMismatch: boolean;
  unknownMusts: string[];
  disputedMusts: string[];
  verifiedMusts: number;
  totalMusts: number;
  /** Numerator and denominator, not an invented AI fit score. */
  evidenceCoverage: { verified: number; total: number };
}
function validSource(source: EvidenceSource): boolean {
  return Boolean(source.provider.trim() && source.reference.trim() &&
    Number.isFinite(Date.parse(source.observedAt)));
}
export function assessClaim(criterionId: string, observations: readonly ClaimObservation[], nextAction?: string): ClaimAssessment {
  if (!criterionId.trim()) throw new Error("Criterion ID required");
  const relevant = observations.filter(item => item.criterionId === criterionId);
  if (relevant.some(item => !validSource(item.source))) throw new Error("Attributable dated evidence required");
  const supports = relevant.some(item => item.polarity === "supports");
  const refutes = relevant.some(item => item.polarity === "refutes");
  const directSupports = relevant.some(item => item.polarity === "supports" && item.strength === "direct");
  const directRefutes = relevant.some(item => item.polarity === "refutes" && item.strength === "direct");
  let status: VerificationStatus = "unknown";
  if (supports && refutes) status = "conflicting";
  else if (directSupports) status = "verified";
  else if (directRefutes) status = "contradicted";
  else if (supports || refutes) status = "inferred";
  return { criterionId, status, sources: [...relevant], ...(nextAction ? { nextAction } : {}) };
}
export function assessDecision(criteria: readonly DecisionCriterion[], observations: readonly ClaimObservation[]): DecisionAssessment {
  if (new Set(criteria.map(c => c.id)).size !== criteria.length) throw new Error("Duplicate criterion ID");
  const evaluations = criteria.map(c => assessClaim(c.id, observations));
  const musts = criteria.filter(c => c.importance === "must");
  const mustEvaluations = musts.map(c => evaluations.find(e => e.criterionId === c.id)!);
  const knownMismatch = mustEvaluations.some(e => e.sources.some(s => s.polarity === "refutes" && s.strength === "direct"));
  const disputedMusts = mustEvaluations.filter(e => e.status === "conflicting").map(e => e.criterionId);
  const unknownMusts = mustEvaluations.filter(e => e.status === "unknown" || e.status === "inferred").map(e => e.criterionId);
  const verifiedMusts = mustEvaluations.filter(e => e.status === "verified").length;
  return {
    evaluations,
    confirmed: !knownMismatch && disputedMusts.length === 0 && unknownMusts.length === 0 &&
      verifiedMusts === musts.length,
    knownMismatch,
    unknownMusts,
    disputedMusts,
    verifiedMusts,
    totalMusts: musts.length,
    evidenceCoverage: { verified: verifiedMusts, total: musts.length }
  };
}
