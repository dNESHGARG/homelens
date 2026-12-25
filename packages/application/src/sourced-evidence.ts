import type {AddressEstimate} from "./map-results.ts";
import { propertyRadius } from "./property-radius.ts";
import { geographicPlace, regionReferenceUrl, propertyDistanceToPlace, stateCode } from "../../data/src/place-reference.ts";
import { searchContextSchema } from "./search-context.ts";
import type { ExtractedObservation, ExtractionResult } from "./evidence-extractor.ts";
import { assessmentKey, criterionAssessmentKey, sameAssessmentRecord, assessmentEvidenceText } from "./qualitative-assessment.ts";
import { bathroomBreakdown, bathroomCountKey, bathroomCountValue, listingBathLayout } from "./bathroom-counts.ts";
import { canonicalPropertyResults } from "./canonical-property.ts";
import { reconcileEvidence, type ReconciliationGuard } from "./evidence-reconciliation.ts";
import { resolvePropertyIdentity } from "./property-identity.ts";
import { claimSemantic, isMarketStatusClaim, isUnknownMarketStatusKey, marketValue, compatibleMarketStatuses, interpretMarketObservation, transactionValue, reportedPropertyClassification, explicitPropertyScope, houseCriterionClass } from "./claim-semantics.ts";
import { z } from "zod";
import { dwellingContext, multiResidenceNotice } from "./dwelling-context.ts";
import { sourceIdentity } from "./workspace-state.ts";
import { resolveAskingPrice, isAskingPrice, type ResolvedAsk } from "./asking-price.ts";
import { partialEvidenceLeads } from "./criterion-evidence.ts";
import { buildDecisionView, decisionIdentity, compareCandidates } from "./decision-view.ts";
import { discoveryPassesSchema, reconcileDiscovery } from "./discovery-receipt.ts";
import { evaluatePropertyDecision } from "./property-decision.ts";
import { compareProperties } from "./property-comparison.ts";
import { rankPropertyDecisions } from "./personalized-ranking.ts";
import type { PropertyRecord } from "../../data/src/property-records.ts";
import type { PropertyCriterion } from "./property-decision.ts";

/**
 * An explicit web-to-HomeLens handoff. The caller must have read the source.
 * A URL is a provenance pointer, never proof that HomeLens inspected the page.
 */
export const sourceSchema = z.object({
  url: z.string().url().refine(url => new URL(url).protocol === "https:", "Use an HTTPS source URL"),
  publisher: z.string().trim().min(1).max(100),
  recordId: z.string().trim().min(1).max(120),
  observedAt: z.string().datetime()
}).strict();

/**
 * Independent, attributed observations that do not fit the fixed ranking
 * attributes. Preserve all these claims across reranking and session updates.
 * Claims report what sources SAY; they are not automatically verified facts.
 */
export const dossierClaimSchema = z.object({
  originalValue: z.union([z.string().max(1600),z.number().finite(),z.boolean()]).optional(), // exact received scalar before deterministic normalization
  originalUnits: z.string().max(40).optional(),
  observationId: z.string().trim().min(1).max(120).describe("Stable acquisition ID for this exact observation, matching the pre-selection manifest when available.").optional(),
  key: z.string().trim().min(1).max(80),
  label: z.string().trim().min(1).max(120),
  value: z.union([z.string().trim().min(1).max(1600), z.number().finite(), z.boolean()]),
  category: z.enum(["price", "market", "physical", "feature", "condition", "neighborhood", "location", "rental", "contact", "other"]),
  source: sourceSchema,
  qualifier: z.enum(["reported", "historical", "conflicting", "unverified"]).default("reported"),
  units: z.string().trim().min(1).max(40).optional(),
  sourceText: z.string().trim().min(1).max(1600).describe("Actual original wording, e.g. a source amenity field; do not synthesize or quote inferred content.").optional(), // original attributed wording if actually available
  assessmentBasis: z.string().min(1).max(120).optional().describe("ID of an existing retained reported observation, bound by the server; not a quotation."),
  assessment: z.object({
    criterionId: z.string().trim().min(1),
    userText: z.string().min(1),
    target: z.string().min(1),
    polarity: z.enum(["supports","refutes","unknown"])
  }).strict().describe("Host semantic assessment of the entire exact qualitative criterion, based on original sourceText; not independent verification. Never use for numeric thresholds, price or availability.").optional(),
  effectiveDate: z.iso.date().optional(), // date explicitly reported by the source, not crawl time
  listingEventId: z.string().trim().min(1).max(120).optional() // explicit common listing event; never infer from address
}).strict().superRefine((claim,ctx)=>{
  if(claim.assessment && (claim.key!=="criterionAssessment" || claim.category!=="feature" || (!claim.assessmentBasis&&(!claim.sourceText || claim.value!==claim.sourceText)))){
    ctx.addIssue({code:"custom",message:"Criterion assessment requires key criterionAssessment, category feature, and identical original sourceText/value."});
  }
  if(claim.assessmentBasis&&!claim.assessment)ctx.addIssue({code:"custom",message:"Assessment basis requires a criterion assessment."});
  if(claim.key==="criterionAssessment" && !claim.assessment)
    ctx.addIssue({code:"custom",message:"criterionAssessment requires exact criterion binding and polarity."});
});
const dossierSchema = z.object({
  summary: z.string().trim().max(2500).optional(),
  claims: z.array(dossierClaimSchema).max(80).default([]),
  coordinates: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
    source: sourceSchema
  }).strict().optional()
}).strict();

export const suppliedSourcePropertySchema = z.object({
  address: z.string().trim().min(1).max(300).describe("Source-reported street address, with exact unit if present; full US address including city/state/ZIP is accepted."),
  city: z.string().trim().min(1).max(100),
  state: z.enum(["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"], {error:"HomeLens supports US home searches only; provide a US state code."}),
  country: z.literal("US",{error:"HomeLens supports US home searches only."}).optional(),
  source: sourceSchema,
  identity: z.object({
    propertyScope: z.enum(["single-home","individual-unit","multi-unit","land","proposed-construction","unknown"]).describe("Source-established scope; explicit single-family property type supports single-home, never infer from bare address.").optional(),
    unitId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/).optional(),
    mls: z.object({namespace:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/),id:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/)}).strict().describe("Actual namespaced MLS listing ID, not publisher listing ID or bare number.").optional(),
    parcel: z.object({namespace:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/),id:z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/)}).strict().optional()
  }).strict().optional(),
  bedrooms: z.number().finite().nonnegative().describe("Main-residence bedrooms when established; preserve listing headline bedroom count as attributed physical listingBedrooms claim even when layout is unknown.").optional(),
  bathrooms: z.number().finite().nonnegative().describe("Main-residence total when established; always preserve separately the listing headline total as attributed physical listingBathrooms claim when main-residence scope is uncertain. Never round. Preserve fullBathrooms, halfBathrooms and partialBathrooms as separately attributed physical claims; partial is not assumed half.").optional(),
  squareFeet: z.number().finite().positive().describe("Main-residence area when established; preserve listingArea claim (sq ft) for listing headline area regardless of layout.").optional(),
  garageSpaces: z.number().int().nonnegative().optional(),
  viewClaim: z.string().trim().max(500).optional(),
  dossier: dossierSchema.optional(),
  /** Optional image supplied by the caller with an explicit authorized-use declaration.
   * The source URL alone is not permission to embed a photo. */
  photo: z.object({
    url: z.string().url().refine(url => new URL(url).protocol === "https:", "Photo must use HTTPS"),
    sourceUrl: z.string().url().refine(url => new URL(url).protocol === "https:", "Image source must use HTTPS"),
    attribution: z.string().trim().min(1).max(200),
    displayAuthorized: z.literal(true)
  }).strict().optional()
}).strict();

export const decisionCriterionSchema = z.discriminatedUnion("comparison", [
  z.object({
    id: z.string().trim().min(1), userText: z.string(), target: z.string(),
    importance: z.enum(["must", "prefer", "open"]),
    weight: z.number().finite().min(0).max(100).optional(),
    field: z.enum(["bedrooms", "bathrooms", "squareFeet", "lotSize", "garageSpaces", "yearBuilt", "askingPrice"]).describe("Use askingPrice for purchase-price constraints in USD; never encode explicit budget as qualitative."),
    comparison: z.enum(["at-least", "at-most"]), threshold: z.number().finite().nonnegative(),
    dwellingScope: z.enum(["whole-property","main-residence"]).optional().describe("Default whole property; use main-residence only when user explicitly requires counts within the main home.")
  }),
  z.object({
    id: z.string().trim().min(1), userText: z.string(), target: z.string(),
    importance: z.enum(["must", "prefer", "open"]),
    weight: z.number().finite().min(0).max(100).optional(),
    field: z.enum(["viewDescription", "availability", "qualitative"]).describe("Use qualitative for arbitrary nonnumeric requirements; viewDescription for actual views; availability only for listing availability."),
    comparison: z.literal("requires-verification"),
    radius: z.object({anchor:z.string().trim().min(1).max(160),distance:z.number().positive().finite(),unit:z.enum(["mi","km"]),method:z.literal("straight-line")}).strict().optional().describe("Only for an explicit property radius criterion (qualitative field); never infer from a discovery radius or commute requirement.")
  })
]);

export const sourcedEvidenceInputSchema = z.object({
  properties: z.array(suppliedSourcePropertySchema).min(1).max(3).refine(items =>
    new Set(items.map(item => sourceIdentity(item.source))).size === items.length,
    "Each supplied record needs a distinct source identity"),
  criteria: z.array(decisionCriterionSchema).min(1).max(30).refine(items =>
    new Set(items.map(item => item.id)).size === items.length, "Criterion IDs must be unique"),
  reviewedAt: z.string().datetime()
}).strict();

export type SourcedEvidenceInput = z.infer<typeof sourcedEvidenceInputSchema>;

/** Detect conflicting explicit numeric observations supplied by distinct sources.
 * Never infer conflicts from free-form prose; retain both claims as sourced data.
 */
function numericSourceConflicts(input: SourcedEvidenceInput["properties"][number]): string[] {
  const fields = ["bedrooms", "bathrooms", "squareFeet", "garageSpaces"] as const;
  const conflicts: string[] = [];
  for (const field of fields) {
    const observations = (input.dossier?.claims ?? [])
      .filter(claim => claimSemantic(claim) === field &&
        claim.category === "physical" && typeof claim.value === "number" &&
        (claim.qualifier === "reported" || claim.qualifier === "conflicting"))
      .map(claim => ({value: claim.value as number, source: claim.source, qualifier:claim.qualifier}));
    const primary = input[field];
    const values = [
      ...(primary === undefined ? [] : [{value: primary, source: input.source, qualifier:"reported"}]),
      ...observations
    ];
    if (values.length < 2) continue;
    const differing = values.some(v => v.value !== values[0].value);
    if (differing && (new Set(values.map(v=>sourceIdentity(v.source))).size>=2 ||
      new Set(values.filter(v=>v.qualifier!=="historical").map(v=>v.value)).size>1)) {
      conflicts.push(field + " has conflicting source-reported values: " +
        values.map(v => v.value + " (" + v.source.publisher + ", " +
          v.source.observedAt + ")").join(" vs "));
    }
  }
  if(reportedBreakdown(input).conflict)conflicts.push("bathrooms stated total and source-reported breakdown do not establish the same count");
  return conflicts;
}
/** Exact same-record explicit numeric claims can fill an omitted structured field.
 * No cross-record transfer, combined scope, rounding or historical claim promotion. */
function reportedBreakdown(input:SourcedEvidenceInput["properties"][number]){
 const claims=(input.dossier?.claims??[]).filter(c=>(c.category==="physical"||!!bathroomCountKey(c))&&c.qualifier==="reported"&&sourceIdentity(c.source)===sourceIdentity(input.source)&&c.source.url===input.source.url&&c.source.observedAt===input.source.observedAt&&(!c.units||/^(count|baths|bathrooms)$/i.test(c.units)));
 const vals=(key:string)=>claims.filter(c=>key==="bathrooms"?claimSemantic(c)==="bathrooms":bathroomCountKey(c)?.toLowerCase()===key).map(c=>c.value);
 return bathroomBreakdown(vals("fullbathrooms"),vals("halfbathrooms"),vals("partialbathrooms"),[...(input.bathrooms===undefined?[]:[input.bathrooms]),...vals("bathrooms")]);
}
function sameRecordNumeric(input:SourcedEvidenceInput["properties"][number],field:"bedrooms"|"bathrooms"|"squareFeet"|"garageSpaces"){
  if(input[field]!==undefined)return input[field];
  const claims=(input.dossier?.claims??[]).filter(c=>claimSemantic(c)===field&&c.qualifier==="reported"&&
    sourceIdentity(c.source)===sourceIdentity(input.source)&&c.source.url===input.source.url&&c.source.observedAt===input.source.observedAt);
  const valid=claims.filter(c=>typeof c.value==="number"&&Number.isFinite(c.value)&&c.value>=0&&
    (field!=="squareFeet"||c.value>0&&/^(sq ft|sqft|ft2|ft²|square feet)$/i.test(c.units??""))&&
    (field==="squareFeet"||!c.units||/^(count|beds|bedrooms|baths|bathrooms|spaces)$/i.test(c.units))&&
    (field!=="garageSpaces"||Number.isInteger(c.value)));
  const values=[...new Set(valid.map(c=>c.value as number))];
  return valid.length===claims.length&&values.length===1?values[0]:field==="bathrooms"&&!claims.length?reportedBreakdown(input).equivalent??undefined:undefined;
}
/** Resolve explicit listing headline counts separately from main-residence facts.
 * Raw positive evidence is limited to exact typed headline observations with
 * matching publisher, record, URL and observation time; retain original spans. */
function singleDwellingHeadline(input:SourcedEvidenceInput["properties"][number],related:readonly SourcedEvidenceInput["properties"][number][]):boolean {
  const active=(p:typeof input)=>(p.dossier?.claims??[]).filter(c=>c.qualifier==="reported"||c.qualifier==="conflicting");
  const same=active(input).filter(c=>sameAssessmentRecord(c.source,input.source));
  const classification=(c:typeof same[number])=>explicitPropertyScope(reportedPropertyClassification(c));
  // Establish scope from the headline's own source; contrary reports in any
  // confirmed linked record veto the inference. Never infer from address alone.
  const single=input.identity?.propertyScope==="single-home"||same.some(c=>c.qualifier==="reported"&&classification(c)==="single-home");
  if(!single)return false;
  return [input,...related].every(p=>{
    const observations=active(p);
    if(p.identity?.propertyScope&&p.identity.propertyScope!=="single-home"&&p.identity.propertyScope!=="unknown")return false;
    if(multiResidenceNotice(p.identity?.propertyScope?[p.identity.propertyScope]:[],observations))return false;
    return !observations.some(c=>{
      const scope=classification(c);
      if(scope&&scope!=="single-home"&&scope!=="unknown"||scope==="single-home"&&c.qualifier==="conflicting")return true;
      if(["combinedBedrooms","combinedBathrooms","combinedArea"].includes(claimSemantic(c)??""))return true;
      const text=c.label+" "+String(c.value)+" "+(c.sourceText??"");
      // A single-family classification alone does not rule out an ADU.
      return /\b(?:adu|adus|jadu|accessory dwelling(?: unit)?|guest (?:house|home|cottage|unit|quarters)|second (?:house|home|residence|dwelling|unit)|multiple (?:homes|houses|residences|units)|separate (?:houses|homes|residences|dwelling units|living (?:space|quarters)|apartment|unit|studio)|in[- ]law (?:unit|suite|apartment)|combined[- ]buildings|multi[- ]family|duplex|triplex|fourplex)\b/i.test(text);
    });
  });
}
function scopedEvidence(input:SourcedEvidenceInput["properties"][number],raw:readonly ExtractedObservation[]=[],related:readonly SourcedEvidenceInput["properties"][number][]=[]):import("./property-decision.ts").ScopedNumericEvidence {
  const same=(source:{publisher:string;recordId:string;url?:string;observedAt:string})=>source.publisher===input.source.publisher&&source.recordId===input.source.recordId&&source.url===input.source.url&&source.observedAt===input.source.observedAt;
  const claims=(input.dossier?.claims??[]).filter(c=>sameAssessmentRecord(c.source,input.source));
  const context=dwellingContext(claims);
  const single=singleDwellingHeadline(input,related);
  const entries=[["bedrooms",context.combinedBedrooms,"listingBedrooms"],["bathrooms",context.combinedBathrooms,"listingBathrooms"],["squareFeet",context.combinedArea,"listingArea"]] as const;
  const out:import("./property-decision.ts").ScopedNumericEvidence={};
  for(const [field,total,key] of entries){
    const headline=claims.filter(c=>claimSemantic(c)===key&&(c.qualifier==="reported"||c.qualifier==="conflicting"));
    const extracted=raw.filter(o=>o.key===key&&o.scope==="listing-headline"&&same(o.source));
    if(field==="bathrooms"&&!total.evidence.length&&!extracted.length&&!related.length&&input.bathrooms===undefined&&
      !claims.some(c=>claimSemantic(c)==="bathrooms"&&c.qualifier!=="historical")){
      // An explicit full-bath count is a lower bound, not a total. Interpret
      // old retained "Bathrooms: 3 full" rows without rewriting original facts.
      const full=(c:typeof claims[number])=>bathroomCountKey(c)==="fullBathrooms"?bathroomCountValue(c.value):
        claimSemantic(c)==="listingBathrooms"&&typeof c.value==="string"&&(!c.units||/^(count|baths|bathrooms)$/i.test(c.units))?
          bathroomCountValue(/^(\d+)\s+full(?:\s+(?:baths?|bathrooms?))?$/i.exec(c.value.trim())?.[1]):undefined;
      const candidates=claims.filter(c=>c.qualifier!=="historical"&&(bathroomCountKey(c)==="fullBathrooms"||full(c)!==undefined));
      const counts=[...new Set(candidates.map(full))];
      const incompatible=claims.some(c=>c.qualifier!=="historical"&&
        (c.qualifier==="conflicting"&&["fullBathrooms","halfBathrooms","partialBathrooms"].includes(bathroomCountKey(c)??"")||
        /^(?:bathroom|bath)(?:layout|breakdown)$/i.test(c.label.replace(/\s/g,""))));
      if(candidates.length&&counts.length===1&&counts[0]!==undefined&&candidates.every(c=>c.qualifier==="reported")&&
        !incompatible&&headline.every(c=>full(c)!==undefined)&&sameRecordNumeric(input,"bathrooms")===undefined){
        const source=candidates[0].source;
        out[field]={status:"reported",lowerBound:counts[0],source:{provider:source.publisher,recordId:source.recordId,observedAt:source.observedAt},
          mainResidenceFromHeadline:single,caveat:"Source reports "+counts[0]+" full bathrooms; total bathroom count is not established."};
        continue;
      }
    }
    if(!total.evidence.length&&!headline.length&&!extracted.length)continue;
    const primary=sameRecordNumeric(input,field);
    const mainResidenceFromHeadline=single&&primary===undefined&&!total.evidence.length&&related.every(p=>sameRecordNumeric(p,field)===undefined);
    const observations=[...total.evidence,...headline,...extracted];
    const valid=observations.filter(o=>typeof o.value==="number"&&Number.isFinite(o.value)&&o.value>=0&&(field!=="bedrooms"||Number.isInteger(o.value))&&
      (field==="squareFeet"?o.value>0&&/^(sq ft|sqft|ft2|ft²|square feet)$/i.test(("units" in o?o.units:"unit" in o?o.unit:undefined)??""):! ("units" in o)||!o.units||/^(count|beds|bedrooms|baths|bathrooms)$/i.test(o.units)));
    const values=[...new Set(valid.map(o=>o.value as number))];
    const value=values.length===1&&valid.length===observations.length?values[0]:undefined;
    const conflict=observations.some(c=>c.qualifier==="conflicting")||values.length>1||
      value!==undefined&&primary!==undefined&&primary>value;
    // An explicitly described full/half layout can resolve a generic listing
    // headline's room-count convention, while the raw headline remains intact.
    if(field==="bathrooms"&&value!==undefined&&!conflict&&!total.evidence.length&&input.bathrooms===undefined&&!claims.some(c=>claimSemantic(c)==="bathrooms"&&c.qualifier!=="historical")){
      const layout=listingBathLayout(claims,value);
      if(layout){
        const source=headline[0]?.source??input.source;
        out[field]=layout.status==="conflicting"?{status:"conflicting",caveat:"Explicit bathroom layout and counts disagree; reconcile source evidence."}:
          {status:"reported",value:layout.equivalent,source:{provider:source.publisher,recordId:source.recordId,observedAt:source.observedAt},
            mainResidenceFromHeadline,reportedHeadline:layout.headline,bathroomLayout:{full:layout.full,half:layout.half},
            caveat:"Listing headline: "+layout.headline+" baths; explicit layout: "+layout.full+" full + "+layout.half+" half = "+layout.equivalent+" bath equivalents. Dwelling allocation not established."};
        continue;
      }
    }
    const label=field==="squareFeet"?"living area":field;
    const chosen=valid[0]?.source??input.source;
    out[field]={mainResidenceFromHeadline,status:conflict?"conflicting":value===undefined?"unknown":"reported",value,
      source:{provider:chosen.publisher,recordId:chosen.recordId,observedAt:chosen.observedAt},
      caveat:(total.evidence.length?"Includes combined buildings; ":"Listing headline total; ")+"main-residence "+label+(primary===undefined?" not reported":": "+primary.toLocaleString("en-US"))+". Confirm layout if separate units are present."};
  }
  return out;
}
function bathroomCaveat(input:SourcedEvidenceInput["properties"][number]){
 const b=reportedBreakdown(input);
 if(b.conflict||b.fullCount===null||b.halfCount===null&&b.partialCount===null)return undefined;
 return "Reported breakdown: "+b.fullCount+" full"+(b.halfCount!==null?", "+b.halfCount+" half":"")+(b.partialCount!==null?", "+b.partialCount+" partial (type unspecified)":"")+". Check whether this layout suits your needs.";
}
// Narrow objective classification, not an amenity matcher. Derived evidence
// is explicitly labelled as an interpretation of a retained observation.
function objectiveTypeReports(input:SourcedEvidenceInput["properties"][number],criteria:readonly PropertyCriterion[],
  related:readonly SourcedEvidenceInput["properties"][number][]):NonNullable<PropertyRecord["reportedFeatures"]>{
  const types=(p:typeof input)=>(p.dossier?.claims??[]).filter(c=>reportedPropertyClassification(c)!==undefined&&sameAssessmentRecord(c.source,p.source)&&
    (c.qualifier==="reported"||c.qualifier==="conflicting"));
  const houseClass=(value:string)=>/^(?:single[- ]?family(?: (?:home|house|residence|detached|dwelling|property))?|detached single[- ]?family(?: (?:home|house|residence))?|single[- ]?family (?:home|house|residence|dwelling) with (?:a )?(?:detached )?guest house)$/i.test(value)?"single":
    /^(?:(?:multi|multiple)[- ]?family(?: (?:home|house|residence|dwelling|property|building))?|duplex|triplex|fourplex|two[- ]family(?: (?:home|house|residence|dwelling))?)$/i.test(value)?"multi":
    /^(?:condo(?:minium)?|townhouse|townhome|apartment|vacant (?:land|lot)|land only|manufactured home|mobile home)$/i.test(value)?"other":null;
  const specific=(p:typeof input)=>types(p).flatMap(o=>{
    const value=reportedPropertyClassification(o)??"";
    const kind=houseClass(value);
    return kind?[{o,kind}]:[];
  });
  const current=specific(input);
  if(!current.length)return [];
  const all=[...current,...related.flatMap(specific)];
  const conflicting=new Set(all.map(x=>x.kind)).size>1||all.some(x=>x.o.qualifier==="conflicting");
  // An exact reported classification establishes or refutes the objective
  // requirement. Broad/unknown types and amenity prose establish neither.
  return criteria.filter(c=>c.field==="qualitative"&&houseCriterionClass(c.target)!==null&&
    (houseCriterionClass(c.userText)===houseCriterionClass(c.target)||/^(?:property|home) type$/i.test(c.userText.trim())))
    .flatMap(c=>current.map(({o,kind})=>({
      key:criterionAssessmentKey(c),label:o.label,value:kind!=="other"&&(houseCriterionClass(c.target)==="either"||kind===houseCriterionClass(c.target)),
      qualifier:conflicting?"conflicting":"reported",
      sourceText:"Derived from reported property classification: "+o.label+" = "+String(o.value),
      sameRecordStructured:true,derivedFromObservationId:o.observationId,
      source:{provider:o.source.publisher,recordId:o.source.recordId,observedAt:o.source.observedAt,url:o.source.url}})));
}
// A precise city/state requirement uses the same source-reported structured
// locality shown on the property card. Never use search geography, radius,
// neighborhood, school district or a substring match to establish locality.
function objectiveAddressReports(input:SourcedEvidenceInput["properties"][number],criteria:readonly PropertyCriterion[],
  related:readonly SourcedEvidenceInput["properties"][number][],locationConflict:boolean):NonNullable<PropertyRecord["reportedFeatures"]>{
  const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
  type Locality={city?:string;state:string};
  const ownState=stateCode(input.state);
  if(!ownState||!input.city.trim())return [];
  function parse(value:string,defaultState=ownState!):Locality|null {
    const text=value.trim().replace(/^(?:property\s+)?(?:address\s+)?(?:is\s+)?(?:located\s+)?in\s+/i,"")
      .replace(/^(?:city|location|state)\s*[:=]\s*/i,"").trim();
    const parts=text.split(",").map(p=>p.trim());
    if(parts.length===2){
      const state=stateCode(parts[1]);
      // Explicit city/state pairs must resolve to a real place or the exact
      // attributed listing locality; avoid interpreting arbitrary prose.
      if(state&&parts[0]&&(geographicPlace(parts[0],state)||norm(parts[0])===norm(input.city)))return {city:norm(parts[0]),state};
      return null;
    }
    if(parts.length!==1)return null;
    const state=stateCode(text);
    if(state&&(/^[a-z]{2}$/i.test(text)||norm(text)!==norm(input.city)))return {state};
    if(norm(text)===norm(input.city)||geographicPlace(text,defaultState))return {city:norm(text),state:defaultState};
    return null;
  }
  const ownCity=norm(input.city);
  const members=[input,...related];
  const localityConflict=locationConflict||members.some(p=>norm(p.city)!==ownCity||stateCode(p.state)!==ownState)||
    members.some(p=>(p.dossier?.claims??[]).some(o=>{
      if(!sameAssessmentRecord(o.source,p.source)||!["reported","conflicting"].includes(o.qualifier)||o.assessment)return false;
      const label=o.label.trim().toLowerCase();
      if(label!=="city"&&label!=="state")return false;
      if(o.qualifier==="conflicting"||typeof o.value!=="string")return true;
      return label==="city"?norm(o.value)!==ownCity:stateCode(o.value)!==ownState;
    }));
  return criteria.flatMap(c=>{
    if(c.field!=="qualitative"||propertyRadius(c))return [];
    const target=parse(c.target), requested=parse(c.userText,target?.state??ownState);
    if(!target||(!requested&&!/^(?:city|state|location|property location|property address)$/i.test(c.userText.trim()))||
      requested&&(requested.state!==target.state||requested.city!==target.city))return [];
    const met=target.state===ownState&&(!target.city||target.city===ownCity);
    return [{key:criterionAssessmentKey(c),label:"Listing address locality",value:met,
      qualifier:localityConflict?"conflicting":"reported",sameRecordStructured:true,
      sourceText:"Listing-reported city and state: "+input.city+", "+input.state+". Address not independently verified.",
      source:{provider:input.source.publisher,recordId:input.source.recordId,observedAt:input.source.observedAt,url:input.source.url}}];
  });
}
// Exact source-reported geographic classifications only. A city/state address,
// user-selected search area or proximity preference never proves a broader region.
function objectiveLocationReports(input:SourcedEvidenceInput["properties"][number],criteria:readonly PropertyCriterion[],
  related:readonly SourcedEvidenceInput["properties"][number][]):NonNullable<PropertyRecord["reportedFeatures"]>{
  const labels=new Set(["region","propertyregion","geographicregion","city","county","state","neighborhood"]);
  const label=(v:string)=>v.toLowerCase().replace(/[^a-z]/g,"").replace(/^(?:property|geographic)region$/,"region");
  const normalized=(v:unknown)=>typeof v==="string"?v.trim().toLowerCase().replace(/\s+/g," "):"";
  const claims=(p:typeof input)=>(p.dossier?.claims??[]).filter(c=>labels.has(label(c.label))&&sameAssessmentRecord(c.source,p.source)&&
    (c.qualifier==="reported"||c.qualifier==="conflicting")&&!c.assessment);
  const own=claims(input);
  return criteria.filter(c=>c.field==="qualitative"&&normalized(c.userText)===normalized(c.target)&&
    !(input.dossier?.claims??[]).some(o=>o.assessment&&assessmentKey(o.assessment)===criterionAssessmentKey(c)))
    .flatMap(c=>own.filter(o=>o.qualifier==="reported"&&normalized(o.value)===normalized(c.target)&&
      [...own,...related.flatMap(claims)].filter(other=>label(other.label)===label(o.label))
        .every(other=>other.qualifier==="reported"&&normalized(other.value)===normalized(o.value)))
      .map(o=>({key:criterionAssessmentKey(c),label:o.label,value:true,qualifier:"reported",sameRecordStructured:true,
        derivedFromObservationId:o.observationId,sourceText:"Derived from reported location classification: "+o.label+" = "+String(o.value),
        source:{provider:o.source.publisher,recordId:o.source.recordId,observedAt:o.source.observedAt,url:o.source.url}})));
}
// Positive-only regional membership based on source-reported locality, not search scope.
function geographicReferenceReports(input:SourcedEvidenceInput["properties"][number],criteria:readonly PropertyCriterion[],
  related:readonly SourcedEvidenceInput["properties"][number][]):NonNullable<PropertyRecord["reportedFeatures"]>{
  const place=geographicPlace(input.city,input.state,related);
  if(!place?.bayArea)return [];
  const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
  const members=[input,...related];
  // Explicit source statements take precedence, even when conflicting.
  const explicit=members.some(p=>(p.dossier?.claims??[]).some(o=>
    /^(?:property |geographic )?region$|^(?:city|state|county)$/i.test(o.label.trim())));
  if(explicit)return [];
  return criteria.filter(c=>c.field==="qualitative"&&norm(c.userText)===norm(c.target)&&
    ["northern california","san francisco bay area","bay area"].includes(norm(c.target))&&
    !members.some(p=>(p.dossier?.claims??[]).some(o=>o.assessment&&assessmentKey(o.assessment)===criterionAssessmentKey(c))))
    .map(c=>({key:criterionAssessmentKey(c),label:"Geographic reference",value:true,qualifier:"reported",
      sameRecordStructured:true,derivation:"geographic-reference",
      sourceText:"Listing-reported locality "+place.name+", "+place.state+" matches Census place "+place.geoid+
        "; 2020 county membership is within the nine-county Bay Area in Northern California. Address itself is not independently verified.",
      source:{provider:"HomeLens derivation (US Census / ABAG)",recordId:place.geoid,observedAt:input.source.observedAt,url:regionReferenceUrl}}));
}
/** Only same-record listing-reported points participate. Resolved group
 * members can expose a conflicting threshold, never supply missing own evidence.
 * Map-only cached geocodes and city estimates are not ranking observations. */
function propertyRadiusReports(input:SourcedEvidenceInput["properties"][number],criteria:readonly PropertyCriterion[],
  related:readonly SourcedEvidenceInput["properties"][number][],locationConflict=false,estimates:Readonly<Record<string,AddressEstimate>>={}):NonNullable<PropertyRecord["reportedFeatures"]>{
  const listing=(p:typeof input)=>p.dossier?.coordinates&&sameAssessmentRecord(p.dossier.coordinates.source,p.source)?p.dossier.coordinates:undefined;
  const groupHasListing=[input,...related].some(p=>p.dossier?.coordinates);
  const estimate=(p:typeof input)=>{
    const e=estimates[sourceIdentity(p.source)];
    return !groupHasListing&&e&&e.address===p.address&&e.city===p.city&&e.state===p.state?e:undefined;
  };
  if(!listing(input)&&!estimate(input))return [];
  return criteria.flatMap(c=>{
    const radius=propertyRadius(c);
    if(!radius)return [];
    return [input,...related].flatMap(p=>{
      const geocoded=estimate(p);
      const point=listing(p)??geocoded;
      if(!point)return [];
      const distance=propertyDistanceToPlace(point,radius.anchor);
      if(!distance)return [];
      const actual=radius.unit==="km"?distance.miles*1.609344:distance.miles;
      const met=actual<=radius.distance;
      return [{key:criterionAssessmentKey(c),label:"Property radius",value:met,qualifier:locationConflict?"conflicting":"reported",
        sameRecordStructured:true,derivation:"property-radius" as const,
        sourceText:"Approx. "+actual.toFixed(2)+" "+radius.unit+(geocoded?" from saved exact-address estimate to ":" from saved listing coordinates to ")+distance.anchor+
          " ("+distance.reference+"); "+(met?"within":"outside")+" "+radius.distance+" "+radius.unit+" straight-line radius.",
        source:{provider:point.source.publisher,recordId:point.source.recordId,observedAt:point.source.observedAt,url:point.source.url}}];
    });
  });
}
function toRecord(input: SourcedEvidenceInput["properties"][number], criteria:readonly PropertyCriterion[]=[],
  related:readonly SourcedEvidenceInput["properties"][number][]=[] ,locationConflict=false,estimates:Readonly<Record<string,AddressEstimate>>={}): PropertyRecord {
  const source = { provider: input.source.publisher, recordId: input.source.recordId,
    observedAt: input.source.observedAt };
  const numeric = (value: number | undefined) => value === undefined ? undefined : { value, source };
  return {
    provider: input.source.publisher,
    sourceId: input.source.recordId,
    address: input.address, city: input.city, state: input.state,
    availability: "unknown",
    reportedFeatures: [...propertyRadiusReports(input,criteria,related,locationConflict,estimates), ...objectiveTypeReports(input,criteria,related), ...objectiveAddressReports(input,criteria,related,locationConflict), ...objectiveLocationReports(input,criteria,related), ...geographicReferenceReports(input,criteria,related), ...(input.dossier?.claims ?? []).flatMap(c => {
      if(!c.assessment || !sameAssessmentRecord(c.source,input.source))return [];
      const evidenceText=assessmentEvidenceText(c,input.dossier?.claims??[]);
      if(!evidenceText)return [];
      return [{key:assessmentKey(c.assessment),label:c.label,value:c.assessment.polarity==="unknown"?"unknown":c.assessment.polarity==="supports",
        qualifier:c.qualifier,sourceText:evidenceText,derivedFromObservationId:c.assessmentBasis,sameRecordStructured:true,
        source:{provider:c.source.publisher,recordId:c.source.recordId,observedAt:c.source.observedAt,url:c.source.url}}];
    })],
    ...(numericSourceConflicts(input).length ? {quality: {
      status: "partial" as const, availabilityConfidence: "unknown" as const,
      fetchedAt: input.source.observedAt, missingFields: [],
      invalidFields: [], conflicts: numericSourceConflicts(input)
    }} : {}),
    ...(sameRecordNumeric(input,"bedrooms") === undefined ? {} : { bedrooms: numeric(sameRecordNumeric(input,"bedrooms")) }),
    ...(sameRecordNumeric(input,"bathrooms") === undefined ? {} : { bathrooms: numeric(sameRecordNumeric(input,"bathrooms")) }),
    ...(sameRecordNumeric(input,"squareFeet") === undefined ? {} : { squareFeet: numeric(sameRecordNumeric(input,"squareFeet")) }),
    ...(sameRecordNumeric(input,"garageSpaces") === undefined ? {} : { garageSpaces: numeric(sameRecordNumeric(input,"garageSpaces")) }),
    ...(input.viewClaim ? { viewDescription: { value: input.viewClaim, source } } : {})
  };
}

export function buildSourcedEvidenceReview(input: SourcedEvidenceInput) {
  const data = sourcedEvidenceInputSchema.parse(input);
  const records = data.properties.map(p=>toRecord(p));
  const criteria = data.criteria as PropertyCriterion[];
  const asks=data.properties.map(p=>resolveAskingPrice(p.dossier?.claims??[],true));
  const reviews = records.map((record,i) => evaluatePropertyDecision(record, criteria, data.reviewedAt,[],{},asks[i],scopedEvidence(data.properties[i]),bathroomCaveat(data.properties[i])));
  const comparison = records.length > 1
    ? compareProperties(records.map((record,i) => ({ record, fetchedAt: data.reviewedAt,askingPrice:asks[i],scoped:scopedEvidence(data.properties[i]),bathroomCaveat:bathroomCaveat(data.properties[i]) })), criteria)
    : undefined;
  const sourceLedger = data.properties.map((property, index) => ({
    property: reviews[index].property.address,
    url: property.source.url,
    publisher: property.source.publisher,
    reference: property.source.recordId,
    observedAt: property.source.observedAt,
    // Not silently reinterpreted as listing update time or fact verification time.
    provenance: "caller-supplied-source-reference",
    independentlyInspectedByHomeLens: false
  }));
  const rows = data.criteria.map((criterion, index) => ({
    criterion: criterion.userText,
    importance: criterion.importance,
    findings: reviews.map((review, propertyIndex) => ({
      address: review.property.address,
      status: review.criteria[index].status,
      ...(review.criteria[index].actual === undefined ? {} : { actual: review.criteria[index].actual }),
      explanation: review.criteria[index].explanation,
      nextAction: review.criteria[index].nextAction ?? null,
      sourceUrl: data.properties[propertyIndex].source.url
    }))
  }));
  const plain = [
    "HomeLens evidence review of " + reviews.length + " explicitly supplied sourced property record(s).",
    "LIMITATION: HomeLens did not retrieve these URLs or inspect photographs; cited attributes were supplied by the caller. A URL alone is not evidence that the claimed attribute appears on the linked page.",
    "No listing availability was independently confirmed. Missing or ambiguous requirements remain unknown.",
    ...rows.map(row => row.criterion + " (" + row.importance + "): " +
      row.findings.map(f => f.address + " = " + f.status +
        (f.actual === undefined ? "" : " (" + f.actual + ")") +
        (f.nextAction ? "; next: " + f.nextAction : "") +
        " [reported source: " + f.sourceUrl + "]").join(" | ")),
    "Source ledger: " + sourceLedger.map(s => s.property + " — " + s.publisher +
      " (" + s.observedAt + ") " + s.url).join(" | ")
  ].join("\n");
  return {
    content: [{ type: "text" as const, text: plain }],
    structuredContent: {
      kind: "sourced-property-review",
      criteria,
      properties: reviews,
      ...(comparison ? { comparison } : {}),
      rows,
      sourceLedger,
      reviewedAt: data.reviewedAt,
      limitation: "Caller-supplied observations; source URLs and photographs were not inspected by HomeLens.",
      listingAvailability: "unknown"
    }
  };
}

/**
 * Optional discovery manifest reported by the caller. It is NOT a claim that
 * HomeLens observed the broader search. The ledger makes handoff loss visible.
 */
export const discoveryCandidateSchema = z.object({
  address: z.string().trim().min(1).max(300),
  publisher: z.string().trim().min(1).max(100),
  recordId: z.string().trim().min(1).max(120),
  discoveredFields: z.array(z.string().trim().min(1).max(80)).max(100).default([]).describe("Actual discovered field names before ranking, including material status, price and identity fields; not just the fields selected for handoff."),
  acquiredClaims: z.array(z.object({
    id:z.string().trim().min(1).max(120),
    key:z.string().trim().min(1).max(80),
    disposition:z.enum(["transferable","not-authorized","capacity","not-transmitted"])
  }).strict()).max(160).refine(items=>new Set(items.map(x=>x.id)).size===items.length,"Duplicate acquired observation ID")
    .describe("Caller-reported exact dossier observation inventory before selection. Metadata only; do not include restricted content. Repeated keys require distinct IDs.").optional(),
  omittedReason: z.string().trim().min(1).max(500).optional(),
  sourceUrl: sourceSchema.shape.url.optional(),
  observedAt: sourceSchema.shape.observedAt.optional()
}).strict();
export const discoveryAuditSchema = z.object({
  coverageIncomplete: z.boolean().optional(),
  candidates: z.array(discoveryCandidateSchema).max(100).refine(items =>
    new Set(items.map(c => sourceIdentity(c))).size === items.length,
    "Duplicate discovery identity")
}).strict();

function summarizeDiscovery(
  properties: z.infer<typeof suppliedSourcePropertySchema>[],
  audit: z.infer<typeof discoveryAuditSchema> | undefined
) {
  if (!audit) return { status: "not-provided" as const, discovered: null,
    transmitted: properties.length, retained: properties.length,
    omitted: null, candidates: [] as {address:string; identity:string; sourceRecordId:string; disposition:string;
      reason:string|null; discoveredFields:string[]; retainedFields:string[]; missingFields:string[]}[] };
  const mapped = new Map(properties.map(p => [sourceIdentity(p.source), p]));
  const candidates = audit.candidates.map(c => {
    const identity = c.publisher + ":" + c.recordId;
    const p = mapped.get(sourceIdentity(c));
    // Container-level discovery keys are not flattened property attributes.
    // Count source/dossier as transferred when their corresponding containers
    // exist; never claim an individual claim was retained merely because a
    // dossier exists. Unknown keys remain genuine untransferred fields.
    const retainedFields = p ? [
      "source",
      ...(p.dossier ? ["dossier"] : []),
      ...["address", "city", "state", "country", "bedrooms", "bathrooms", "squareFeet",
        "garageSpaces", "viewClaim", "identity", "photo", "dossier.summary", "dossier.coordinates"]
        .filter(key => key.startsWith("dossier.") ?
          key === "dossier.summary" ? !!p.dossier?.summary : !!p.dossier?.coordinates :
          p[key as keyof typeof p] !== undefined),
      ...(p.dossier?.claims.flatMap(x => [x.key,claimSemantic(x)??x.key,x.label]) ?? [])
    ] : [];
    const uniqueRetainedFields = [...new Set(retainedFields)];
    const discoveredFields = [...new Set(c.discoveredFields)];
    const missingFields = discoveredFields.filter(key => !uniqueRetainedFields.includes(key));
    return { address: c.address, identity, sourceRecordId:sourceIdentity(c), disposition: p ? "retained" : "omitted",
      reason: p ? null : c.omittedReason ?? "No reason supplied by discovery caller",
      discoveredFields, retainedFields:uniqueRetainedFields, missingFields, ...(c.sourceUrl ? {sourceUrl: c.sourceUrl} : {}),
      ...(c.observedAt ? {observedAt: c.observedAt} : {}) };
  });
  const missing = properties.filter(p =>
    !audit.candidates.some(c => c.publisher === p.source.publisher && c.recordId === p.source.recordId));
  for (const p of missing) {
    candidates.push({address:p.address,identity:p.source.publisher+":"+p.source.recordId,sourceRecordId:sourceIdentity(p.source),
      disposition:"retained", reason:"Not included in caller discovery manifest",
      discoveredFields:[],retainedFields:[],missingFields:[]});
  }
  return {status:missing.length || audit.coverageIncomplete?"incomplete":"caller-reported" as const,
    discovered:audit.candidates.length,transmitted:properties.length,retained:properties.length,
    omitted:candidates.filter(c => c.disposition==="omitted").length,candidates};
}

/**
 * A separately sourced opportunity signal, never evidence of physical fit.
 * This ranks SOURCE-REPORTED status only and never asserts current availability.
 */
export function sourceReportedOpportunity(property: z.infer<typeof suppliedSourcePropertySchema>,
  intent: "buy" | "rent" | "both", reviewedAt: string, raw:readonly ExtractedObservation[] = []) {
  const terminal=raw.filter(o=>o.key==="listingStatus"&&(marketValue(o.value)==="sold"||marketValue(o.value)==="off-market")&&
    o.source.publisher===property.source.publisher&&o.source.recordId===property.source.recordId&&o.source.url===property.source.url&&o.source.observedAt===property.source.observedAt);
  // Admit exact same-record terminal observations only as a safety signal;
  // never infer an actionable listing from a raw excerpt.
  const all=[...(property.dossier?.claims??[]),...terminal.map(o=>({key:"listingStatus",label:"Listing status",category:"market" as const,value:o.value,qualifier:"reported" as const,source:property.source,sourceText:String(o.value),effectiveDate:undefined,listingEventId:undefined}))];
  const claims=all.filter(isMarketStatusClaim);
  const relevant=claims.filter(c=>c.qualifier==="reported" || c.qualifier==="conflicting");
  const unknownKeys=all.filter(c=>isUnknownMarketStatusKey(c) && (c.qualifier==="reported" || c.qualifier==="conflicting"));
  const classified=relevant.map(claim=>({claim, availability:marketValue(claim.value), interpreted:interpretMarketObservation(claim,all)}));
  const unrecognized=classified.filter(x=>x.availability===null);
  const unique=compatibleMarketStatuses(classified.map(x=>x.interpreted.value));
  const explicitConflict=relevant.some(c=>c.qualifier==="conflicting" || claimSemantic(c)==="statusConflict")||classified.some(x=>x.interpreted.conflict);
  const hasConflict=explicitConflict || unique.length>1;
  const diagnostic=hasConflict?"conflicting":unknownKeys.length?"unrecognized-key":unrecognized.length?"unrecognized-value":
    !claims.length?"missing":!relevant.length?"no-current-report":!unique.length?"unknown-value":"supported";
  const status=hasConflict?"conflicting":diagnostic==="supported"?unique[0]:"unknown";
  const permitted=status==="both-reported" || (status==="sale-reported" && intent!=="rent") ||
    (status==="rental-reported" && intent!=="buy");
  // Transaction hints support filtering, never active availability.
  const transactionClaims=all.filter(c=>c.qualifier==="reported" || c.qualifier==="conflicting");
  const kinds=transactionClaims.filter(c=>claimSemantic(c)==="transactionType").map(c=>transactionValue(c.value));
  const sale=unique.includes("sale-reported") || unique.includes("both-reported") || transactionClaims.some(isAskingPrice)||kinds.includes("sale")||kinds.includes("both");
  const rent=unique.includes("rental-reported") || unique.includes("both-reported") || transactionClaims.some(c=>claimSemantic(c)==="monthlyRent")||kinds.includes("rental")||kinds.includes("both");
  const transactionKind=sale&&rent?"both":sale?"sale":rent?"rental":"unknown";

  // Recency is transparency metadata only: a report can go stale between checks.
  const supporting=classified.filter(x=>x.interpreted.value===status).map(x=>x.claim);
  const latest = [...(supporting.length?supporting:relevant)].sort((a,b) =>
    b.source.observedAt.localeCompare(a.source.observedAt))[0];
  const ageDays = latest ? Math.max(0, Math.floor(
    (Date.parse(reviewedAt) - Date.parse(latest.source.observedAt)) / 86400000)) : null;
  return {
    status, actionable: permitted, diagnostic, transactionKind,
    statusReports:classified.map(x=>({key:x.claim.key,value:x.claim.value,normalized:x.availability,interpreted:x.interpreted.value,transactionConflict:x.interpreted.conflict,qualifier:x.claim.qualifier,sourceText:x.claim.sourceText??null,source:x.claim.source,effectiveDate:x.claim.effectiveDate??null,listingEventId:x.claim.listingEventId??null})),
    unrecognizedStatusKeys:unknownKeys.map(c=>c.key),
    statusRank: permitted ? (ageDays !== null && ageDays <= 7 ? 0 : 1) :
      status === "pending" ? 2 : status === "unknown" || status === "conflicting" ? 3 :
      status === "off-market" ? 4 : status === "sold" ? 5 : 3,
    ageDays, publisher: latest?.source.publisher ?? null,
    observedAt: latest?.source.observedAt ?? null,
    sourceUrl: latest?.source.url ?? null,
    qualifier: "source-reported" as const
  };
}

/** Ranking accepts more sourced candidates than the 2–3-property comparison widget. */
export const sourcedRankingInputSchema = sourcedEvidenceInputSchema.safeExtend({
  properties: z.array(suppliedSourcePropertySchema).min(1).max(12).refine(items =>
    new Set(items.map(item => sourceIdentity(item.source))).size === items.length,
    "Each supplied record needs a distinct source identity"),
  discoveryAudit: discoveryAuditSchema.describe("Independent manifest of every known candidate identity, full or metadata-only. Mark coverageIncomplete when inventory is partial; do not omit known leads.").optional(),
  discoveryPasses: discoveryPassesSchema.describe("Actual discovery passes and every encountered identifiable listing, independent of the shortlist; report limited/unavailable passes honestly.").optional(),
  transactionIntent: z.enum(["buy","rent","both"]).default("buy"),
  transactionIntentConfirmedByUser: z.boolean().optional(),
  searchContext: searchContextSchema.optional()
});

export type SourcedRankingInput = z.infer<typeof sourcedRankingInputSchema>;

// Keep individual tool handoffs small, but rank the cumulative workspace.
export const MAX_WORKSPACE_CANDIDATES = 100;
export const accumulatedRankingInputSchema = sourcedRankingInputSchema.safeExtend({
  properties: z.array(suppliedSourcePropertySchema).min(1).max(MAX_WORKSPACE_CANDIDATES).refine(items =>
    new Set(items.map(item => sourceIdentity(item.source))).size === items.length,
    "Each supplied record needs a distinct source identity")
}).refine(input => new Set([
  ...input.properties.map(p => sourceIdentity(p.source)),
  ...(input.discoveryAudit?.candidates ?? []).map(c => sourceIdentity(c))
]).size <= MAX_WORKSPACE_CANDIDATES, "Workspace discovery capacity exceeded");

/** Repeatable recomputation from unchanged observations when priorities/weights change. */
export function buildRankedSourcedProperties(input: SourcedRankingInput, suppliedGuards?:Readonly<Record<string,ReconciliationGuard>>, suppliedIdentity?:ReturnType<typeof resolvePropertyIdentity>, extraction:readonly ExtractionResult[] = [], estimates:Readonly<Record<string,AddressEstimate>>={}) {
  const data = accumulatedRankingInputSchema.parse(input);
  // Generic property discovery starts in Buy. An explicit Rent/Both choice
  // is honored; the view selection must not delete or overwrite inventory.
  if (!data.transactionIntentConfirmedByUser) data.transactionIntent = "buy";
  const criteria = data.criteria as PropertyCriterion[];
  const identity=suppliedIdentity??resolvePropertyIdentity(data.properties,[]);
  const guards=suppliedGuards??reconcileEvidence(data,[...extraction],identity).guards;
  const raw=extraction.flatMap(e=>e.observations);
  const scoped=new Map(data.properties.map(p=>{
    const group=identity.groups.find(g=>g.sourceRecordIds.includes(sourceIdentity(p.source)));
    const related=data.properties.filter(other=>other!==p&&group?.sourceRecordIds.includes(sourceIdentity(other.source)));
    return [sourceIdentity(p.source),scopedEvidence(p,raw,related)] as const;
  }));
  const opportunities = new Map(data.properties.map(p => {
    const id=sourceIdentity(p.source), opportunity=sourceReportedOpportunity(p,data.transactionIntent,data.reviewedAt,raw), guard=guards[id];
    if(guard?.marketBlock){
      const conflict=guard.marketBlock==="conflicting"||opportunity.status==="conflicting";
      return [id,{...opportunity,status:conflict?"conflicting" as const:"unknown" as const,actionable:false,
        diagnostic:conflict?"conflicting" as const:"unknown-value" as const,statusRank:3}] as const;
    }
    return [id,opportunity] as const;
  }));
  // One resolved amount for both price-fit evaluation and card presentation.
  const asks=new Map<string,ResolvedAsk>(data.properties.map(property=>{
    const key=sourceIdentity(property.source),guard=guards[key],opportunity=opportunities.get(key);
    const terminal=opportunity?.status==="sold"||opportunity?.status==="off-market"||opportunity?.statusReports.some(r=>r.normalized==="sold"||r.normalized==="off-market");
    const ask:ResolvedAsk=terminal?{status:"unknown",amount:null,currency:null,effectiveDate:null,source:null,reason:"Reported terminal listing status; earlier asking amount is retained in history, not a current offer"}:guard?.priceBlocked?{status:guard.priceBlockStatus??"unknown",amount:null,currency:null,effectiveDate:null,source:null,reason:"Cross-source price unresolved or superseded; retained observations not comparable"}:resolveAskingPrice(property.dossier?.claims??[],true);
    return [key,ask];
  }));
  const decisions = data.properties.map(item => {
    const group=identity.groups.find(g=>g.sourceRecordIds.includes(sourceIdentity(item.source)));
    const related=data.properties.filter(p=>p!==item&&group?.sourceRecordIds.includes(sourceIdentity(p.source)));
    const record = toRecord(item,criteria,related,group?.diagnostics.includes("cross-source-location-conflict")??false,estimates);
    const scope=dwellingContext(item.dossier?.claims ?? []);
    if(scope.scope==="proposed-or-land-only"){
      // Proposed specifications must not establish current physical attributes.
      const {bedrooms,bathrooms,squareFeet,garageSpaces,viewDescription,reportedFeatures,...identity}=record;
      const decision=evaluatePropertyDecision(identity,criteria,data.reviewedAt);
      return {...decision, classification:"excluded" as const,
        assessment:{...decision.assessment,confirmed:false},
        dataWarnings:[...decision.dataWarnings,"Source describes proposed project or land only, not established existing home"]};
    }
    return evaluatePropertyDecision(record, criteria, data.reviewedAt,guards[sourceIdentity(item.source)]?.physicalFields,guards[sourceIdentity(item.source)]?.thresholdReports,asks.get(sourceIdentity(item.source)),scoped.get(sourceIdentity(item.source)),bathroomCaveat(item),{...opportunities.get(sourceIdentity(item.source))!,intent:data.transactionIntent});
  });
  const ranked = rankPropertyDecisions(decisions, criteria);
  const byIdentity = new Map(data.properties.map(item => [sourceIdentity(item.source), item]));
  const results = ranked.map(item => {
    const key = decisionIdentity(item);
    const property = byIdentity.get(key)!;
    return {
      ...item,
      source: {
        url: property.source.url, publisher: property.source.publisher,
        observedAt: property.source.observedAt, recordId: property.source.recordId,
        independentlyInspectedByHomeLens: false
      }
    };
  });
  // Within equal physical fit and preference support, favor better sourced
  // opportunity status. Never discard pending, sold, or off-market candidates.
  const eligibilityRank: Record<string,number> = {
    eligible: 0, "needs-verification": 1, "known-mismatch": 2, excluded: 3
  };
  results.sort((a,b) => {
    const base = eligibilityRank[a.eligibility] - eligibilityRank[b.eligibility] ||
      (b.preferenceFit.percent ?? -1) - (a.preferenceFit.percent ?? -1);
    if (base) return base;
    const opportunityA = opportunities.get(decisionIdentity(a))!;
    const opportunityB = opportunities.get(decisionIdentity(b))!;
    return opportunityA.statusRank - opportunityB.statusRank ||
      a.decision.property.provider.localeCompare(b.decision.property.provider) ||
      a.decision.property.sourceId.localeCompare(b.decision.property.sourceId);
  });
  const projectedResults = results.map(result => {
    const key = decisionIdentity(result);
    const property = byIdentity.get(key)!;
    const guard=guards[key];
    const disputedArea = numericSourceConflicts(property).some(conflict => conflict.startsWith("squareFeet "))||!!guard?.physicalFields.includes("squareFeet");
    const conflicts=numericSourceConflicts(property);
    const primary=Object.fromEntries((["bedrooms","bathrooms","squareFeet","garageSpaces"] as const).map(field=>[
      field, result.decision.classification==="excluded" || guard?.physicalFields.includes(field) || conflicts.some(c=>c.startsWith(field+" ")) ||
      result.decision.dataWarnings.some(w=>w===field+" failed validation") ? null : sameRecordNumeric(property,field)??null]));
    const breakdown=reportedBreakdown(property);
    const listingBath=scoped.get(key)?.bathrooms;
    const dwelling={...dwellingContext(property.dossier?.claims ?? [],primary),listingBathroomLayout:listingBath?.bathroomLayout&&listingBath.value!==undefined?{...listingBath.bathroomLayout,equivalent:listingBath.value,headline:listingBath.reportedHeadline!}:null,bathroomEquivalentDerived:property.bathrooms===undefined&&breakdown.equivalent!==null&&primary.bathrooms===breakdown.equivalent};
    const listingTotals=Object.fromEntries(Object.entries(scoped.get(key)??{}).map(([field,fact])=>[field,
      result.decision.classification==="excluded"||fact.status!=="reported"||guard?.physicalFields.includes(field==="bedrooms"?"listingBedrooms":field==="bathrooms"?"listingBathrooms":"listingArea")||guard?.physicalFields.includes(field==="bedrooms"?"combinedBedrooms":field==="bathrooms"?"combinedBathrooms":"combinedArea")?null:fact.reportedHeadline??fact.value??null]));
    const group=identity.groups.find(g=>g.sourceRecordIds.includes(key));
    const otherClaims=data.properties.filter(p=>p!==property&&group?.sourceRecordIds.includes(sourceIdentity(p.source))).flatMap(p=>p.dossier?.claims??[]);
    const partialEvidence=partialEvidenceLeads(result.decision.criteria,
      (property.dossier?.claims??[]).filter(c=>sameAssessmentRecord(c.source,property.source)),otherClaims);
    return {...result, partialEvidence, dwelling, listingTotals, opportunity: opportunities.get(key)!,
      askingPrice:asks.get(key)!, 
      ...(guard?.reasons.length?{reconciliationGuard:guard}:{}),
      livingArea:disputedArea || dwelling.scope==="proposed-or-land-only" ? null : Object.hasOwn(listingTotals,"squareFeet")?(listingTotals.squareFeet??null):(primary.squareFeet??null)};
  });
  projectedResults.sort((a,b)=>compareCandidates(a,b,"best-match"));
  const audit = summarizeDiscovery(data.properties,data.discoveryAudit);
  // Only non-empty, attributable outdoor-only observations may be attached to
  // a same-address lead as supplemental display evidence. No listing totals,
  // identity claims, market claims or assessments are borrowed.
  const supplementalIds=new Set(data.properties.filter(p=>{
    const claims=p.dossier?.claims??[];
    return claims.length>0&&claims.every(c=>c.qualifier==="reported"&&!c.assessment&&
      sameAssessmentRecord(c.source,p.source)&&c.key==="sourceFact"&&typeof c.value==="string"&&
      /^(?:yards?|front yard|backyard|back yard|rear yard|gardens?|front garden|rear garden|outdoor space|outdoor features|landscaping)$/i.test(c.label.trim()));
  }).map(p=>sourceIdentity(p.source)));
  const propertyResults=canonicalPropertyResults(projectedResults,identity,supplementalIds);
  const projection = buildDecisionView(propertyResults,data.transactionIntent);
  const decisionView = {...projection, counts:{...projection.counts,
    discovered:audit.discovered, handedOff: data.properties.length,
    distinctSourceIdentities: data.properties.length,
    // Source identity validation prevents exact duplicate records, not cross-publisher home dedup.
    deduplicatedHomes:null, resolvedProperties:identity.resolvedGroupCount, unresolvedIdentities:identity.unresolvedRecordCount, duplicateSourceRecords:identity.duplicateSourceRecordCount
  }};
  const recommendations = (decisionView.orders["best-match"] ?? []).map(id =>
    propertyResults.find(r=>decisionIdentity(r)===id)!);
  const text = [
    decisionView.presentation.summary,
    "Use ONLY these canonical recommended source-reported opportunities for the default shortlist: " +
      (recommendations.map(r=>r.decision.property.address+" ("+r.eligibility+")").join("; ") || "none") +
      ". Other records remain accessible in the primary market/fit groups. Do not claim visible or rendered cards without actual widget observation.",
    decisionView.policy,
    "HomeLens evaluated " + propertyResults.length + " candidates from " + results.length + " source records; " + identity.resolvedGroupCount + " resolved property groups and " + identity.unresolvedRecordCount + " unresolved identities. Unique market-home total unknown.",
    "Eligibility is separate from preference fit. Percentages represent the fraction of configured preference weight supported by supplied source evidence, NOT confidence or probability.",
    "Source URLs were not fetched or verified by HomeLens. Active sale/rental availability remains unknown.",
    ...propertyResults.map((result, index) =>
      (index + 1) + ". " + result.decision.property.address + " — " + result.eligibility +
      ", preferences " + (result.preferenceFit.percent === null ? "not scored" : result.preferenceFit.percent + "% supported") +
      " (" + result.preferenceFit.unresolvedWeight + " unresolved weight)" +
      ", source: " + result.source.url)
  ].join("\n");
  return {
    content: [{ type: "text" as const, text }],
    structuredContent: {
      kind: "ranked-sourced-properties" as const,
      criteria,
      properties: data.properties,
      reviewedAt: data.reviewedAt,
      discoveryAudit: audit,
      searchContext: data.searchContext,
      discoveryReceipt: reconcileDiscovery(data.properties.map(p => p.source),
        data.discoveryAudit?.candidates ?? [], data.discoveryPasses),
      transactionIntent: data.transactionIntent,
      results: projectedResults,
      propertyResults,
      decisionView,
      listingAvailability: "unknown" as const,
      limitation: "Caller-supplied observations; HomeLens did not inspect source pages or verify availability."
    }
  };
}
