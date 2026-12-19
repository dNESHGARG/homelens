import { claimSemantic } from "../../packages/application/src/claim-semantics.ts";
import { isAskingPrice, reportedPriceAmount } from "../../packages/application/src/asking-price.ts";
/** Presentation-only normalization of attributed property claims.
 * Never upgrades a listing report into independently verified physical evidence.
 * No DOM, server state, network access, or implicit currency inference.
 */
export type PropertyClaim = {
  key: string;
  label: string;
  value: string | number | boolean;
  category: string;
  units?: string;
};

const negative = /^(?:false|no|none|not present|not available|absent|0)$/i;
const presenceKey = /^(?:has|is|includes|contains|with)[ _-]?(?:hoa|fee|parking|utilities|deposit|tax|insurance)/i;

/** Negative flags and unrelated marketing text are never positive feature evidence. */
export function hasPositiveFeatureReport(claims: readonly PropertyClaim[], feature: string): boolean {
  const term = feature.trim().toLowerCase();
  if (!term) return false;
  return claims.some(claim => {
    if (claim.category !== "feature" || claim.value === false) return false;
    if (typeof claim.value === "string") {
      const value = claim.value.trim();
      if (negative.test(value)) return false;
      // A denial of the named feature is negative evidence, not a report.
      const denied = /\b(?:no|without|lacks|does not have|not present)\b/i.test(value);
      if (denied && new RegExp("\\b" + term.replace(/[^a-z0-9]/g,"") + "\\b","i").test(value))
        return false;
    }
    const keyAndLabel = (claim.key + " " + claim.label).toLowerCase();
    if (keyAndLabel.includes(term)) return claim.value !== 0;
    return typeof claim.value === "string" && claim.value.toLowerCase().includes(term) &&
      !/\b(?:no|without|lacks)\s+\w{0,20}\s*\b(?:patio|garage|garden)\b/i.test(claim.value);
  });
}

export type CostGroups<T extends PropertyClaim> = { recurring: T[]; upfront: T[] };
const costName = (claim: PropertyClaim) =>
  (claim.key + " " + claim.label).toLowerCase().replace(/[^a-z0-9 ]/gi, " ");
const upfrontPattern = /deposit|application fee|move.in|upfront|one.time|security fee|broker fee|initial fee|closing cost/i;
const recurringPattern = /hoa|homeowners association|association dues|monthly fee|monthly cost|maintenance fee|parking fee|parking cost|utility|utilities|service fee|amenity fee|pet rent|insurance premium|property tax|taxes|recurring|management fee/i;
const moneyInText = /(?:[$€£]|\b(?:USD|EUR|GBP)\b|\d[\d,]*(?:\.\d+)?\s*(?:per\s*month|\/mo|monthly|annual|yearly|one.time))/i;

/** Classified monetary observations only; never uses presence booleans as fees. */
export function groupReportedCosts<T extends PropertyClaim>(claims: readonly T[]): CostGroups<T> {
  const recurring: T[] = [];
  const upfront: T[] = [];
  for (const claim of claims) {
    if (typeof claim.value === "boolean") continue;
    if (presenceKey.test(claim.key)) continue;
    const label = costName(claim);
    const isUpfront = upfrontPattern.test(label);
    const isRecurring = !isUpfront && (recurringPattern.test(label) ||
      ((claim.category === "rental" || claim.category === "other") &&
        /fee per month|monthly charge|monthly parking/i.test(label)));
    if (!isUpfront && !isRecurring) continue;
    const hasAmount = typeof claim.value === "number"
      ? Number.isFinite(claim.value) && claim.value >= 0
      : moneyInText.test(claim.value);
    if (!hasAmount) continue;
    (isUpfront ? upfront : recurring).push(claim);
  }
  return {recurring, upfront};
}

export function reportSupportLabel(
  publishers: number | undefined,
  hasSourceReport: boolean,
  ledgerHasEvidence: boolean
): string {
  if (publishers !== undefined && publishers >= 2)
    return "Multiple publishers report this; independent verification outstanding";
  if (publishers === 1)
    return "One publisher reports this; independent verification outstanding";
  if (hasSourceReport || ledgerHasEvidence)
    return "Listing-reported; independent verification outstanding";
  return "No supporting source report supplied";
}


/** Asking price and advertised base rent are not generic monetary claims.
 * Unknown keys, historical sale prices, cost estimates and fees stay in the
 * full dossier; never promote one of them to an asking price. */
export function groupReportedPrices<T extends PropertyClaim>(claims: readonly T[]) {
  const purchase: T[] = [];
  const rental: T[] = [];
  for (const claim of claims) {
    if (typeof claim.value === "boolean") continue;
    if (typeof claim.value === "number" && (!Number.isFinite(claim.value) || claim.value <= 0)) continue;
    if (typeof claim.value === "string" && !moneyInText.test(claim.value) && reportedPriceAmount(claim.value,claim.units)===null) continue;
    if (isAskingPrice(claim))
      purchase.push(claim);
    else if (claimSemantic(claim)==="monthlyRent")
      rental.push(claim);
  }
  return { purchase, rental };
}

export type ResearchIdentity = { propertySourceId: string; propertyPublisher: string; criterionId: string };

/** Record IDs are scoped to the publisher, not globally unique. */
export function sameResearchIdentity(a: ResearchIdentity, b: ResearchIdentity): boolean {
  return a.propertySourceId === b.propertySourceId &&
    a.propertyPublisher === b.propertyPublisher && a.criterionId === b.criterionId;
}


/** Group research rows by exact source identity, never by address text. */
export function groupResearchChecks<T extends ResearchIdentity>(checks:readonly T[]):T[][] {
  const groups=new Map<string,T[]>();
  for(const check of checks){
    const key=JSON.stringify([check.propertyPublisher,check.propertySourceId]);
    const group=groups.get(key)??[];
    if(!group.some(existing=>sameResearchIdentity(existing,check)))group.push(check);
    groups.set(key,group);
  }
  return [...groups.values()];
}

/** Presentation-only clustering: connected possible links are not an identity
 * merge. Every original record stays separately expandable and attributable. */
export function relatedRecordClusters(ids:readonly string[],links:readonly {sourceRecordIds:readonly string[]}[]):Map<string,string[]> {
  const remaining=new Set(ids),result=new Map<string,string[]>();
  for(const id of ids){
    if(!remaining.delete(id))continue;
    const cluster=[id];
    for(let i=0;i<cluster.length;i++)for(const link of links){
      if(!link.sourceRecordIds.includes(cluster[i]))continue;
      for(const member of link.sourceRecordIds)if(remaining.delete(member))cluster.push(member);
    }
    for(const member of cluster)result.set(member,cluster);
  }
  return result;
}
