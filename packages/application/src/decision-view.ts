import type { ReconciliationGuard } from "./evidence-reconciliation.ts";
import type { RankedDecision } from "./personalized-ranking.ts";
import { dwellingDescription, type dwellingContext } from "./dwelling-context.ts";
import type { PartialEvidenceLead } from "./criterion-evidence.ts";
import type { ResolvedAsk } from "./asking-price.ts";
export type SortMode = "best-match"|"best-value"|"lowest-price"|"most-space";
export const SORT_MODES: readonly SortMode[] = ["best-match","best-value","lowest-price","most-space"];
export type PrimaryGroup = "recommended"|"unverified"|"excluded"|"known-mismatch"|"sold"|"off-market"|"pending"|"unknown-status"|"other-transaction"|"proposed-or-land-only";
export type GalleryGroup = PrimaryGroup | "eligible" | "needs-verification" | "all";
/** Prefer meaningful saved alternatives, never promote them to recommendations.
 * Preserve a user's populated selection; when it becomes empty, fall back. */
export function chooseGalleryGroup<T extends GalleryGroup>(sections: readonly {id:T; count:number}[], current?:T): T {
  const populated = (id:GalleryGroup) => sections.find(s=>s.id===id && s.count>0);
  if(current) { const selected=populated(current); if(selected) return selected.id; }
  for(const id of ["recommended","unverified","unknown-status","known-mismatch","pending","all"] as const) {
    const section=populated(id); if(section) return section.id;
  }
  return sections.find(s=>s.count>0)?.id ?? sections[0]!.id;
}
export type Candidate = RankedDecision & {
  opportunity: {status:string; actionable:boolean;statusRank:number};
  askingPrice: ResolvedAsk;
  livingArea: number|null;
  dwelling?: ReturnType<typeof dwellingContext>;
  listingTotals?: {bedrooms?:number|null;bathrooms?:number|null;squareFeet?:number|null};
  reconciliationGuard?: ReconciliationGuard;
  partialEvidence?: readonly PartialEvidenceLead[];
  canonicalProperty?: {id:string; status:"resolved-reported"|"unresolved"; sourceRecordIds:string[]; representativeSourceId:string};
};
export function decisionIdentity(candidate: Pick<RankedDecision,"decision"> & Pick<Candidate,"canonicalProperty">): string {
  return candidate.canonicalProperty?.id ?? JSON.stringify([candidate.decision.property.provider,candidate.decision.property.sourceId]);
}
export function primaryGroup(candidate: Candidate): PrimaryGroup {
  if(candidate.dwelling?.scope==="proposed-or-land-only") return "proposed-or-land-only";
  const market = candidate.opportunity.status;
  if (market==="sold" || market==="off-market" || market==="pending") return market;
  if (!candidate.opportunity.actionable)
    return market==="sale-reported" || market==="rental-reported" ? "other-transaction" : "unknown-status";
  return candidate.eligibility==="excluded"?"excluded":candidate.eligibility==="known-mismatch"?"known-mismatch":candidate.eligibility==="needs-verification"?"unverified":"recommended";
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
  // Within equally supported active recommended or unverified homes, prioritize specific
  // descriptive leads before less localized context. Never change eligibility,
  // explicit price/space sort, recommendation membership or market-status grouping.
  if(mode==="best-match"){
    // Use a lexicographic tie break (including across market groups) to
    // keep the comparator transitive. Inactive candidates get no lead credit.
    const market=a.opportunity.statusRank-b.opportunity.statusRank;
    if(market)return market;
    const count=(c:Candidate,strength:"specific"|"related")=>["recommended","unverified"].includes(primaryGroup(c))?(c.partialEvidence??[]).filter(l=>l.strength===strength).length:0;
    const order=count(b,"specific")-count(a,"specific")||count(b,"related")-count(a,"related");
    if(order)return order;
  }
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
/** Explicit machine-readable explanations derived from exactly the same
 * eligibility and opportunity values used by grouping and ranking. */
function explainCandidate(candidate:Candidate) {
  const group=primaryGroup(candidate);
  const reasons: {code:string;message:string}[]=[];
  if(group==="unknown-status") reasons.push(candidate.opportunity.status==="conflicting"
    ? {code:"market-status-conflicting",message:"Listing-status reports conflict."}
    : candidate.opportunity.status==="active-reported" ? {code:"market-transaction-unconfirmed",message:"Active status is source-reported, but sale/rental transaction is not established."}
    : {code:"market-status-unknown",message:"No qualifying sale/rental status established."});
  if(candidate.reconciliationGuard?.reasons.some(r=>r.startsWith("possibly-related-identity-status"))) reasons.push({code:"possible-identity-status-conflict",message:"Possibly related property records have unresolved or contradictory market reports; identity not established."});
  if(candidate.reconciliationGuard?.priceBlocked) reasons.push({code:"reconciled-price-unresolved",message:"Price evidence is unresolved or superseded; not comparable."});
  if(group==="other-transaction") reasons.push({code:"other-transaction",message:"Reported listing transaction differs from the selected search."});
  if(group==="sold" || group==="off-market" || group==="pending") reasons.push({code:"market-"+group,message:
    group==="sold"?"Reported sold.":group==="off-market"?"Reported off market.":"Reported pending."});
  if(group==="proposed-or-land-only") reasons.push({code:"project-or-land-only",message:"Source describes a proposed project or land, not an existing-home opportunity."});
  if(candidate.eligibility==="excluded") reasons.push({code:"excluded-evidence",message:"Property assessment excluded; review its source data warnings."});
  for(const detail of candidate.decision.criteria.filter(d=>d.criterion.importance==="must" && d.status!=="verified")) {
    reasons.push({code:detail.status==="contradicted"?"required-mismatch":detail.status==="conflicting"?"required-conflicting":"required-unresolved",
      message:detail.criterion.userText+": "+(detail.status==="contradicted"?"known mismatch.":detail.status==="conflicting"?"conflicting evidence.":"not established.")});
  }
  for(const detail of candidate.decision.criteria.filter(d=>d.criterion.importance==="prefer" && d.status!=="verified")) {
    reasons.push({code:detail.status==="contradicted"?"preference-mismatch":detail.status==="conflicting"?"preference-conflicting":"preference-unresolved",
      message:detail.criterion.userText+": "+(detail.status==="contradicted"?"preferred feature not met.":detail.status==="conflicting"?"conflicting preference evidence.":"preference not established.")});
  }
  return {id:decisionIdentity(candidate),address:candidate.decision.property.address,group,eligibility:candidate.eligibility,
    marketStatus:candidate.opportunity.status,askingPrice:candidate.askingPrice,reasons,partialEvidence:candidate.partialEvidence??[],
    dwellingDescription:candidate.dwelling?dwellingDescription(candidate.dwelling):null,
    physicalFacts:candidate.dwelling?.primary??null,
    listingFacts:candidate.listingTotals??null,
    materialObservations:candidate.decision.criteria.flatMap(d=>
      (d.featureReports??[]).filter(r=>r.sourceText && r.sourceText.trim().toLowerCase()!==candidate.decision.property.address.trim().toLowerCase())
      .map(r=>({criterionId:d.criterion.id,criterion:d.criterion.userText,status:d.status,
        text:r.sourceText!,qualifier:r.qualifier,source:r.source}))),
    fullBathrooms:candidate.dwelling?.fullBathrooms??null,halfBathrooms:candidate.dwelling?.halfBathrooms??null,partialBathrooms:candidate.dwelling?.partialBathrooms??null,bathroomEquivalentDerived:candidate.dwelling?.bathroomEquivalentDerived??false,
    sourceSupportedFeatures:candidate.decision.criteria.filter(d=>d.status==="verified"&&d.reportStatus==="source-reported-support").map(d=>d.criterion.userText)};
}

export type ConsumerSectionId = "top" | "recommended-details" | "closer-look" | "alternatives" | "stretch-budget";
export type ConsumerSections = {
  sections: Record<ConsumerSectionId, string[]>;
  budgetOverages: Record<string, { amount: number; ceiling: number; currency: "USD" }>;
  otherSaved: string[];
  numericTradeoffs: Record<string, {criterionId:string;amount:number;direction:"below"|"above"}[]>;
};

/** A read-only browse projection; never change canonical eligibility or market status.
 * An unresolved criterion is not a failed requirement. Alternatives must have
 * at least half of mandatory criteria supported; a known budget violation may
 * only enter stretch when every other requirement is supported. Others remain
 * accessible in saved inventory. No implied appraisal or affordability advice. */
export function buildConsumerSections(ordered: readonly Candidate[], intent: "buy"|"rent"|"both"): ConsumerSections {
  const sections: ConsumerSections["sections"] = {top: [], "recommended-details": [], "closer-look": [], alternatives: [], "stretch-budget": []};
  const budgetOverages: ConsumerSections["budgetOverages"] = Object.create(null);
  const otherSaved: string[] = [];
  const numericTradeoffs: ConsumerSections["numericTradeoffs"] = Object.create(null);
  for (const candidate of ordered) {
    const id = decisionIdentity(candidate);
    const group = primaryGroup(candidate);
    const musts = candidate.decision.criteria.filter(d => d.criterion.importance === "must");
    const met = musts.filter(d => d.status === "verified");
    const gaps = musts.filter(d => d.status !== "verified");
    const tradeoffs=gaps.flatMap(d=>{
      if(d.status!=="contradicted" || d.exactValueUnresolved || d.actual===undefined || !Number.isFinite(d.actual) ||
        d.criterion.comparison==="requires-verification")return [];
      const delta=d.actual-d.criterion.threshold;
      if(!Number.isFinite(delta) || (d.criterion.comparison==="at-least"?delta>=0:delta<=0))return [];
      return [{criterionId:d.criterion.id,amount:Math.abs(delta),direction:delta<0?"below" as const:"above" as const}];
    });
    if(tradeoffs.length)numericTradeoffs[id]=tradeoffs;
    const budgetGaps = gaps.filter(d => d.criterion.field === "askingPrice" && d.criterion.comparison === "at-most");
    if (group === "recommended") {
      const preferenceGap = candidate.decision.criteria.some(d => d.criterion.importance === "prefer" && d.status !== "verified");
      sections[preferenceGap ? "recommended-details" : "top"].push(id);
      continue;
    }
    if (group !== "unverified" && group !== "known-mismatch") { otherSaved.push(id); continue; }
    // Never infer an over-budget amount from unknown currencies, historical
    // amounts, unresolved prices or a qualitative price-related criterion.
    if (budgetGaps.some(d => d.status === "contradicted")) {
      const price = candidate.askingPrice;
      if (intent === "buy" && gaps.length === budgetGaps.length && budgetGaps.every(d =>
        d.status === "contradicted" && d.actual === price.amount) &&
        price.status === "resolved" && price.currency === "USD" && price.amount !== null &&
        !candidate.reconciliationGuard?.priceBlocked) {
        const ceiling = Math.min(...budgetGaps.map(d => d.criterion.comparison === "at-most" ? d.criterion.threshold : Infinity));
        if (Number.isFinite(ceiling) && price.amount > ceiling) {
          sections["stretch-budget"].push(id);
          budgetOverages[id] = {amount: price.amount - ceiling, ceiling, currency: "USD"};
          continue;
        }
      }
      otherSaved.push(id); continue;
    }
    const meaningfulFit = musts.length > 0 && met.length > 0 && met.length * 2 >= musts.length;
    if (!meaningfulFit) { otherSaved.push(id); continue; }
    if (group === "unverified" && gaps.every(g => g.status !== "contradicted")) {
      sections["closer-look"].push(id);
    } else if (group === "known-mismatch" && gaps.some(g => g.status === "contradicted")) {
      sections.alternatives.push(id);
    } else otherSaved.push(id);
  }
  return {sections, budgetOverages, otherSaved, numericTradeoffs};
}

export type BrowseSection = { id:string; label:string; description:string; ids:string[] };
/** A complete, disjoint browse projection. Fit/recommendation classification
 * remains unchanged: the remainder is visible in explicitly non-recommended
 * sections, including terminal status and other-transaction records. */
export function buildBrowseSections(
  groups: Partial<Record<PrimaryGroup, readonly string[]>>,
  consumer: Pick<ConsumerSections,"sections"> | undefined,
  allIds: readonly string[],
  recommendationOrder: readonly string[] = groups.recommended ?? []
): BrowseSection[] {
  const known=new Set(allIds), shown=new Set<string>(), sections:BrowseSection[]=[];
  const add=(id:string,label:string,description:string,ids:readonly string[])=>{
    const remaining=ids.filter(key=>{
      if(!known.has(key)||shown.has(key))return false;
      shown.add(key);return true;
    });
    if(remaining.length)sections.push({id,label,description,ids:remaining});
  };
  // Top membership always comes from the actual recommended group; sorting
  // may change its order, never promote any other record.
  const recommended=new Set(groups.recommended??[]);
  const details=new Set(consumer?.sections["recommended-details"]??[]);
  const orderedRecommendations=[...recommendationOrder,...recommended].filter(id=>recommended.has(id));
  add("top","Top Recommendations",consumer?.sections["recommended-details"] ? "Meet your must-haves and stated preferences, based on listing details." : "Meet your must-haves, based on listing details.",
    orderedRecommendations.filter(id=>!details.has(id)));
  add("recommended-details","Eligible · Preferences Not Established","Meet your must-haves; one or more preferences are unconfirmed or not met.",
    orderedRecommendations.filter(id=>details.has(id)));
  add("closer-look","Needs Verification — Not Recommendations","One or more must-haves are unconfirmed. These homes need further research.",consumer?.sections["closer-look"]??[]);
  add("alternatives","Great Alternatives","Consider the trade-offs before widening your search.",consumer?.sections.alternatives??[]);
  add("stretch-budget","If You Stretch Your Budget","Meet your other must-haves, but exceed your purchase budget.",consumer?.sections["stretch-budget"]??[]);
  const remainder: [PrimaryGroup,string,string][]=[
    ["unverified","More Homes to Review","Missing supporting details; not recommended yet."],
    ["unknown-status","Availability Unclear","Listing status or transaction is uncertain; not recommended."],
    ["known-mismatch","Other Trade-offs","Do not meet one or more must-haves; not recommended."],
    ["pending","Pending","Reported pending; not a current recommendation."],
    ["other-transaction","Other Transactions","Different transaction type from your search."],
    ["proposed-or-land-only","Projects & Land","Not established as an existing-home opportunity."],
    ["excluded","Excluded Properties","Do not qualify; retained for reference only."]
  ];
  for(const [id,label,description] of remainder)add(id,label,description,groups[id]??[]);
  const historical=new Set([...(groups.sold??[]),...(groups["off-market"]??[])]);
  add("other-saved","Other Saved Records","Not classified for recommendation; review the reported details.",allIds.filter(id=>!historical.has(id)));
  add("sold","Sold","Reported sold; retained for reference only.",groups.sold??[]);
  add("off-market","Off Market","Reported off market; retained for reference only.",groups["off-market"]??[]);
  return sections;
}

export function buildDecisionView(candidates:readonly Candidate[],intent:"buy"|"rent"|"both"="buy"){
  const groups:Record<PrimaryGroup,string[]>={recommended:[],unverified:[],excluded:[],"known-mismatch":[],sold:[],"off-market":[],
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
  const ordered=[...candidates].sort((a,b)=>compareCandidates(a,b,"best-match"));
  const explanations=ordered.map(explainCandidate);
  const consumer=buildConsumerSections(ordered,intent);
  const browse=buildBrowseSections(groups,consumer,ordered.map(decisionIdentity),orders["best-match"]);
  const defaultGroup=chooseGalleryGroup<GalleryGroup>([...Object.entries(groups).map(([id,ids])=>({id:id as PrimaryGroup,count:ids.length})),{id:"all",count:candidates.length}]);
  const recommendedEligible=recommended.length;
  const matchHeadline=recommended.length
    ? recommended.length+" recommended source-reported "+(recommended.length===1?"opportunity":"opportunities")+"; "+recommendedEligible+" with all mandatory requirements supported."
    : "No recommended source-reported opportunities yet. "+candidates.length+" saved "+(candidates.length===1?"candidate remains":"candidates remain")+" available for review.";
  const headline=matchHeadline+(groups.unverified.length?" "+groups.unverified.length+" unverified candidate"+(groups.unverified.length===1?"":"s")+" requiring further evidence (not recommended).":"");
  const highlightIds=browse.flatMap(section=>section.ids).slice(0,2);
  const highlights=highlightIds.map(id=>explanations.find(x=>x.id===id)!);
  const summary=[headline,...highlights.map(x=>x.address+" — "+(x.group==="recommended"?"Recommended source-reported opportunity":x.group==="unverified"?"Candidate requiring verification; not recommended":"Saved alternative, not recommended")+
      (intent==="buy" && x.askingPrice.amount!==null ? (x.askingPrice.status==="resolved"?", reported ask "+x.askingPrice.currency+" "+x.askingPrice.amount+(x.askingPrice.currencyAssumed?" (USD assumed)":""):", reported amount "+(x.askingPrice.reportedDisplay??x.askingPrice.amount)+"; currency unknown"):"")+
      (x.physicalFacts?"; "+[
        x.physicalFacts.bedrooms!=null?x.physicalFacts.bedrooms+" beds":null,
        x.physicalFacts.bathrooms!=null?(x.bathroomEquivalentDerived?x.physicalFacts.bathrooms+" bath equivalents (from reported full and half counts)":x.fullBathrooms===x.physicalFacts.bathrooms
          ?x.fullBathrooms+" full baths"+(x.halfBathrooms!=null?" and "+x.halfBathrooms+" half baths":"; total bathroom count not established")
          :x.physicalFacts.bathrooms+" stated baths"):null,
        x.physicalFacts.squareFeet!=null?x.physicalFacts.squareFeet+" sq ft":null,
        x.physicalFacts.garageSpaces!=null?x.physicalFacts.garageSpaces+" garage spaces":null
      ].filter(Boolean).join(", "):"")+
      (x.listingFacts && Object.values(x.listingFacts).some(v=>v!=null)?"; listing-reported totals: "+[
        x.listingFacts.bedrooms!=null?x.listingFacts.bedrooms+" beds":null,
        x.listingFacts.bathrooms!=null?x.listingFacts.bathrooms+" baths":null,
        x.listingFacts.squareFeet!=null?x.listingFacts.squareFeet+" sq ft":null
      ].filter(Boolean).join(", "):"")+
      (x.reasons.length?": "+x.reasons.map(r=>r.message).join(" "):"; all mandatory criteria supported by supplied evidence.") +
      (x.sourceSupportedFeatures.length?" Listing-reported: "+x.sourceSupportedFeatures.join(", ")+"; not independently verified.":"") +
      (x.materialObservations.length?" Reported observations (not independent verification or automatic criterion satisfaction): "+
        x.materialObservations.slice(0,5).map(o=>o.criterion+" ["+o.status+"; "+o.qualifier+"]: "+o.text+" ("+o.source.url+")").join("; ")+".":"") +
      (x.dwellingDescription?" "+x.dwellingDescription+".":"") ),
    "Current listing availability is not independently confirmed."].join("\n");
  return {
    groups, consumer, browse, orders, availableModes:modes, defaultMode:"best-match" as const, valuePick,
    presentation:{defaultGroup,headline,summary,explanations,recommendedEligible},
    valueComparableCount:comparable.length,
    counts:{evaluated:candidates.length,unverified:groups.unverified.length,disqualified:groups.excluded.length,eligible:candidates.filter(c=>c.eligibility==="eligible").length,
      needsVerification:candidates.filter(c=>c.eligibility==="needs-verification").length,
      recommended:recommended.length,rendered:null,visibleAfterFilter:null},
    policy:"Best Match ranks hard fit, explicit source-reported mandatory feature support (not verification), stated preference support, source-reported opportunity status, then specific and related descriptive leads for equally supported active recommended or unverified homes, then stable property or unresolved source identity. Equal stated fit is not a value judgment. Value is lower reported USD asking price per supported living sq ft, within equal fit; missing/conflicting values are not comparable. Recommendations are source-reported opportunities, not independently verified availability or fully verified homes."
  };
}
