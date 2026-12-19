/** Resolve explicitly sourced asking-price observations, not sale prices, fees,
 * tax estimates or undated crawling order. No independent verification. */
export type PriceClaim = {
  key: string; label?: string; category: string; value: string | number | boolean; units?: string;
  qualifier: string; sourceText?: string; effectiveDate?: string; listingEventId?: string;
  source: { publisher: string; recordId: string; url: string; observedAt: string };
};
export type ResolvedAsk = {
  status: "resolved" | "unknown" | "conflicting";
  amount: number | null; currency: string | null;
  effectiveDate: string | null; source: PriceClaim["source"] | null;
  reason: string;
};
const semanticKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g,"");
export function isAskingPrice(claim: Pick<PriceClaim,"category"|"key"|"label">): boolean {
  const key = semanticKey(claim.key);
  return claim.category === "price" && (
    ["askingprice","listprice","listingprice"].includes(key) ||
    (key === "price" && ["listedprice","askingprice","listprice","listingprice"].includes(semanticKey(claim.label ?? "")))
  );
}
/** An explicit currency enrichment of the exact prior observation, not a
 * later price or a guess. The earlier incomplete observation remains saved. */
export function enrichesAskingCurrency(older:PriceClaim,newer:PriceClaim):boolean {
  return isAskingPrice(older) && isAskingPrice(newer) && older.qualifier==="reported" &&
    newer.qualifier==="reported" && !older.units && /^[A-Z]{3}$/.test(newer.units?.trim().toUpperCase()??"") &&
    typeof older.value==="number" && older.value===newer.value &&
    older.source.publisher===newer.source.publisher && older.source.recordId===newer.source.recordId &&
    older.source.url===newer.source.url && older.source.observedAt===newer.source.observedAt &&
    older.effectiveDate===newer.effectiveDate && older.listingEventId===newer.listingEventId;
}
export function resolveAskingPrice(claims: readonly PriceClaim[]): ResolvedAsk {
  const unresolved = (status: "unknown"|"conflicting", reason: string): ResolvedAsk =>
    ({status, amount:null, currency:null, effectiveDate:null, source:null, reason});
  const asking = claims.filter(isAskingPrice);
  const candidatesReported = asking.filter(c => c.qualifier === "reported" || c.qualifier === "conflicting");
  const reports = candidatesReported.filter(c=>!candidatesReported.some(other=>enrichesAskingCurrency(c,other)));
  if (!reports.length) return unresolved("unknown","No non-historical asking price reported");
  if (reports.some(c => c.qualifier === "conflicting"))
    return unresolved("conflicting","Explicitly conflicting asking-price report");
  const valid = reports.filter(c => typeof c.value === "number" && Number.isFinite(c.value) &&
    c.value > 0 && /^[A-Z]{3}$/.test(c.units?.trim().toUpperCase() ?? "") &&
    (!c.effectiveDate || c.effectiveDate <= c.source.observedAt.slice(0,10)));
  if (valid.length !== reports.length) {
    // Retain a consistent numeric amount when only currency is missing. This
    // is NOT a comparable ask; never infer USD from a city or dollar symbol.
    const amount = reports[0].value;
    const amountOnly = typeof amount==="number" && Number.isFinite(amount) && amount>0 &&
      reports.every(c=>c.value===amount && !c.units && (!c.effectiveDate || c.effectiveDate<=c.source.observedAt.slice(0,10)));
    if(amountOnly) return {...unresolved("unknown","Reported amount; currency not supplied — not comparable"),amount,
      source:reports.length===1?reports[0].source:null};
    return unresolved("unknown","Asking-price amount or currency not comparable");
  }
  const amountKey = (c: PriceClaim) => c.units!.trim().toUpperCase()+":"+c.value;
  const sameAmount = new Set(valid.map(amountKey)).size === 1;
  const sameDatedEvent = valid.every(c => c.effectiveDate && c.listingEventId) &&
    new Set(valid.map(c => c.listingEventId)).size === 1 &&
    new Set(valid.map(c => c.units!.trim().toUpperCase())).size === 1;
  let candidates = valid;
  let reason = "Consistent source-reported asking amount; current price not independently confirmed";
  if (!sameAmount) {
    if (!sameDatedEvent) return unresolved("conflicting","Different amounts without comparable effective dates and listing event");
    const latestDate = valid.map(c=>c.effectiveDate!).sort().at(-1)!;
    candidates = valid.filter(c=>c.effectiveDate===latestDate);
    if (new Set(candidates.map(amountKey)).size !== 1)
      return unresolved("conflicting","Different amounts on the same latest effective date");
    reason = "Later reported effective date for the same listing event; earlier observations retained";
  }
  const chosen = [...candidates].sort((a,b)=>
    (b.effectiveDate ?? "").localeCompare(a.effectiveDate ?? "") ||
    b.source.observedAt.localeCompare(a.source.observedAt) ||
    a.source.publisher.localeCompare(b.source.publisher) ||
    a.source.recordId.localeCompare(b.source.recordId) ||
    a.source.url.localeCompare(b.source.url))[0];
  return {status:"resolved", amount:chosen.value as number,currency:chosen.units!.trim().toUpperCase(),
    effectiveDate:chosen.effectiveDate ?? null, source:chosen.source, reason};
}
