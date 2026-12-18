import type { RankedDecision } from "./personalized-ranking.ts";
import type { ResolvedAsk } from "./asking-price.ts";
export type SortMode = "best-match"|"best-value"|"lowest-price"|"most-space";
export const SORT_MODES: readonly SortMode[] = ["best-match","best-value","lowest-price","most-space"];
export type PrimaryGroup = "recommended"|"known-mismatch"|"sold"|"off-market"|"pending"|"unknown-status"|"other-transaction"|"proposed-or-land-only";
export type Candidate = RankedDecision & {
  opportunity: {status:string; actionable:boolean;statusRank:number};
  askingPrice: ResolvedAsk;
  livingArea: number|null;
  dwelling?: {scope:string};
};
export function decisionIdentity(candidate: Pick<RankedDecision,"decision">): string {
  return JSON.stringify([candidate.decision.property.provider,candidate.decision.property.sourceId]);
}
export function primaryGroup(candidate: Candidate): PrimaryGroup {
  if(candidate.dwelling?.scope==="proposed-or-land-only") return "proposed-or-land-only";
  const market = candidate.opportunity.status;
  if (market==="sold" || market==="off-market" || market==="pending") return market;
  if (!candidate.opportunity.actionable)
    return market==="sale-reported" || market==="rental-reported" ? "other-transaction" : "unknown-status";
  return candidate.eligibility==="known-mismatch" || candidate.eligibility==="excluded"
    ? "known-mismatch" : "recommended";
}
const eligibleOrder: Record<RankedDecision["eligibility"],number> = {
  eligible:0,"needs-verification":1,"known-mismatch":2,excluded:3
};
const reportedRequiredSupport = (candidate:Candidate) => candidate.decision.criteria.filter(c=>c.criterion.importance==="must")
  .reduce((score,c)=>score+(c.reportStatus==="source-reported-support"?1:
    c.reportStatus==="source-reported-refutation"||c.reportStatus==="conflicting-reports"?-1:0),0);
const statedFit = (a:Candidate,b:Candidate) =>
  eligibleOrder[a.eligibility]-eligibleOrder[b.eligibility] ||
  reportedRequiredSupport(b)-reportedRequiredSupport(a) ||
  b.decision.assessment.verifiedMusts-a.decision.assessment.verifiedMusts ||
  (b.preferenceFit.percent??-1)-(a.preferenceFit.percent??-1);
const stable = (a:Candidate,b:Candidate) =>
  a.opportunity.statusRank-b.opportunity.statusRank || decisionIdentity(a).localeCompare(decisionIdentity(b));
export function pricePerSquareFoot(candidate:Candidate): number|null {
  return candidate.askingPrice.status==="resolved" && candidate.askingPrice.currency==="USD" &&
    candidate.askingPrice.amount!==null && candidate.livingArea!==null && candidate.livingArea>0
    ? candidate.askingPrice.amount/candidate.livingArea : null;
}
function numericOrder(a:number|null,b:number|null,ascending:boolean):number {
  if(a===null) return b===null?0:1;
  if(b===null) return -1;
  return ascending?a-b:b-a;
}
/** Explicit modes act within equal stated fit. No arbitrary weighted size/price score.
 * Value comparisons are asking-price arithmetic, never a prediction or ownership-cost estimate. */
export function compareCandidates(a:Candidate,b:Candidate,mode:SortMode):number {
  const fit=statedFit(a,b);
  if(fit) return fit;
  if(mode==="best-value"){
    const order=numericOrder(pricePerSquareFoot(a),pricePerSquareFoot(b),true);
    if(order) return order;
  }
  if(mode==="lowest-price"){
    const amount=(c:Candidate)=>c.askingPrice.status==="resolved" && c.askingPrice.currency==="USD"?c.askingPrice.amount:null;
    const order=numericOrder(amount(a),amount(b),true);
    if(order) return order;
  }
  if(mode==="most-space"){
    const order=numericOrder(a.livingArea,b.livingArea,false);
    if(order) return order;
  }
  return stable(a,b);
}
export function buildDecisionView(candidates:readonly Candidate[],intent:"buy"|"rent"|"both"="buy"){
  const groups:Record<PrimaryGroup,string[]>={recommended:[],"known-mismatch":[],sold:[],"off-market":[],
    pending:[],"unknown-status":[],"other-transaction":[],"proposed-or-land-only":[]};
  // Every candidate belongs to exactly one primary group; physical and market
  // secondary reasons remain on the original record.
  for(const c of [...candidates].sort((a,b)=>compareCandidates(a,b,"best-match")))
    groups[primaryGroup(c)].push(decisionIdentity(c));
  const recommended=candidates.filter(c=>primaryGroup(c)==="recommended");
  // Purchase asking prices must not sort rental or mixed-transaction results.
  const modes: readonly SortMode[] = intent==="buy" ? SORT_MODES : ["best-match","most-space"];
  const orders=Object.fromEntries(modes.map(mode=>[mode,[...recommended].sort((a,b)=>compareCandidates(a,b,mode)).map(decisionIdentity)])) as Partial<Record<SortMode,string[]>>;
  const top=[...recommended].sort((a,b)=>compareCandidates(a,b,"best-match"))[0];
  const comparable=intent==="buy" && top ? recommended.filter(c=>statedFit(c,top)===0 && pricePerSquareFoot(c)!==null):[];
  const orderedComparable=[...comparable].sort((a,b)=>compareCandidates(a,b,"best-value"));
  // Identical unit prices are a tie, not a unique value recommendation.
  const valuePick=orderedComparable.length>=2 &&
    pricePerSquareFoot(orderedComparable[0])!==pricePerSquareFoot(orderedComparable[1])
    ? decisionIdentity(orderedComparable[0]):null;
  return {
    groups, orders, availableModes:modes, defaultMode:"best-match" as const, valuePick,
    valueComparableCount:comparable.length,
    counts:{evaluated:candidates.length,eligible:candidates.filter(c=>c.eligibility==="eligible").length,
      needsVerification:candidates.filter(c=>c.eligibility==="needs-verification").length,
      recommended:recommended.length,rendered:null,visibleAfterFilter:null},
    policy:"Best Match ranks hard fit, explicit source-reported mandatory feature support (not verification), stated preference support, source-reported opportunity recency, then stable source identity. Equal stated fit is not a value judgment. Value is lower reported USD asking price per supported living sq ft, within equal fit; missing/conflicting values are not comparable. Recommendations are source-reported opportunities, not independently verified availability or fully verified homes."
  };
}
