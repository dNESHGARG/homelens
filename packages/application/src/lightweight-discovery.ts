import { chatgptDebugSchema } from "./chatgpt-debug.ts";
import { createHash } from "node:crypto";
import { z } from "zod";
import { semanticKey, compatibleMarketStatuses, interpretMarketObservation, marketValue } from "./claim-semantics.ts";
import { decisionCriterionSchema, suppliedSourcePropertySchema, sourceSchema, dossierClaimSchema, discoveryAuditSchema } from "./sourced-evidence.ts";
import { contextObservationSchema, refinementQuestionSchema, geographicScopeSchema } from "./search-context.ts";
import { discoveryPassesSchema } from "./discovery-receipt.ts";
import { rawEvidenceBatchSchema, type RawEvidence } from "./raw-evidence.ts";
import { sourceIdentity } from "./workspace-state.ts";

/** Safe, actionable import failures. No raw source values or URLs in errors. */
type ImportErrorCode="IMPORT_DUPLICATE_LISTING"|"IMPORT_SOURCE_IDENTITY_CONFLICT"|"IMPORT_PHOTO_CONFLICT"|"IMPORT_COORDINATES_CONFLICT"|"IMPORT_CLAIM_CAPACITY";
export class DiscoveryImportError extends Error {
  readonly code:ImportErrorCode;
  readonly listingIndex:number;
  readonly field:string;
  constructor(code:ImportErrorCode,listingIndex:number,field:string,message:string){
    super(message);this.code=code;this.listingIndex=listingIndex;this.field=field;
  }
}
const digest=(value:unknown)=>createHash("sha256").update(JSON.stringify(value)).digest("hex");
const publicUrl=sourceSchema.shape.url.refine(url=>{const u=new URL(url);return !u.username&&!u.password;},"URL must not contain credentials");
const factSchema=z.object({
  label:z.string().trim().min(1).max(120).describe("Original source field label or concise description of the reported fact."),
  value:z.union([z.string().min(1).max(1600),z.number().finite(),z.boolean()]),
  units:z.string().trim().min(1).max(40).optional(),
  sourceText:z.string().min(1).max(1600).optional().describe("Actual original wording only if available and authorized; never manufacture a quotation."),
  assessment:dossierClaimSchema.shape.assessment,
  qualifier:z.enum(["reported","historical","conflicting","unverified"]).default("reported"),
  effectiveDate:dossierClaimSchema.shape.effectiveDate.describe("Source-stated effective date only, not retrieval date."),
  listingEventId:dossierClaimSchema.shape.listingEventId.describe("Explicit source listing-event ID only; never infer.")
}).strict().superRefine((fact,ctx)=>{
  if(fact.assessment&&!fact.sourceText?.trim())ctx.addIssue({code:"custom",path:["sourceText"],message:"Assessment requires actual authorized source wording."});
});
const listingSchema=z.object({
  address:suppliedSourcePropertySchema.shape.address,
  city:suppliedSourcePropertySchema.shape.city,
  state:suppliedSourcePropertySchema.shape.state,
  source:z.object({
    publisher:sourceSchema.shape.publisher,url:publicUrl,
    recordId:sourceSchema.shape.recordId.optional().describe("Actual publisher ID if available; otherwise HomeLens assigns a local URL identity."),
    observedAt:sourceSchema.shape.observedAt
  }).strict(),
  facts:z.array(factSchema).max(80).default([]).describe("Preserve the current purchase asking price as Asking price (numeric USD), separate from loan payments, estimates and past sales. Transfer explicit transaction type separately from Active. Include explicit For sale or For rent badges as Listing status even when another field says Active. Transfer exact Beds and Baths separately, including fractional baths, even when reported in remarks. Never infer transaction from price or user intent. Preserve partial/contradictory facts. Optional exact qualitative criterion assessment with authorized original sourceText; no category or observation IDs required."),
  excerpt:z.object({
    content:z.string().min(1).max(32768),mediaType:z.enum(["text/plain","application/json","text/html"]),
    retentionAuthorized:z.literal(true)
  }).strict().optional().describe("Optional authorized original source content as received. Never reconstruct source content or send address-only placeholders."),
  photo:suppliedSourcePropertySchema.shape.photo.describe("Transfer the exact authorized direct HTTPS property photo URL, source page, attribution and displayAuthorized:true when already available from this listing. A listing-page URL or host-only image ref is not a direct photo. Never guess or infer permission."),
  coordinates:z.object({latitude:z.number().min(-90).max(90),longitude:z.number().min(-180).max(180)}).strict().optional()
}).strict();
export const propertyResearchSchema=z.object({
  type:z.literal("attach-property-research"),
  propertyId:z.string().min(1).max(300),
  source:listingSchema.shape.source,
  facts:z.array(factSchema).min(1).max(20)
}).strict();
export function normalizePropertyResearch(raw:z.input<typeof propertyResearchSchema>){
  const data=propertyResearchSchema.parse(raw);
  const source=sourceSchema.parse({...data.source,recordId:data.source.recordId??"url:"+digest(data.source.url)});
  return data.facts.map(f=>normalizeFact(f,source,0,saleContext(data.facts,source,f)));
}
export const lightweightBatchSchema=z.object({
  listings:z.array(listingSchema).min(1).max(100).describe("All encountered attributable listing identities, including pending, sold, rejected and incomplete leads; never just the shortlist or fully verified matches. Preserve available source facts and include incomplete records when their identity and URL are known."),
  searchContext:z.object({observations:z.array(contextObservationSchema).max(24).optional(),questions:z.array(refinementQuestionSchema).max(5).optional(),geography:geographicScopeSchema.nullable().optional()}).strict().optional(),
  discoveryPasses:discoveryPassesSchema.optional().describe("Optional actual pass trace, only if available. Never manufacture a trace.")
}).strict();
export const lightweightSearchInputSchema=lightweightBatchSchema.safeExtend({
  chatgptResponse:chatgptDebugSchema.optional(),
  discoveryLimitation:z.string().trim().min(1).max(300).optional().describe("Actual caller-reported limitations or unavailable sources; not a market coverage guarantee."),
  discoveryAudit:discoveryAuditSchema.optional().describe("Optional preselection inventory of actual encountered identities and source field labels, including metadata-only leads and honest omissions. Not required to manufacture IDs or prove market coverage."),
  skipSchoolResearch:z.boolean().optional().describe("Set true when user prohibits external research or is replaying captured data."),
  discoveryMode:z.enum(["default","research"]).optional().describe("Use default for ordinary bounded discovery, research only when explicitly requested; all captured records remain saved in either mode."),
  presentation:z.enum(["widget-preparation","compact","consumer","full"]).optional().describe("Use widget-preparation for ordinary ChatGPT searches: a small saved-state receipt for automatic widget opening and canonical compact native presentation. Compact is for explicitly requested text: one canonical text block, a property index and exact report receipt. Consumer preserves the legacy duplicate canonical text. Full is for explicit debug and compatibility; all observations stay saved in every mode."),
  criteria:z.array(decisionCriterionSchema).min(1).max(30).describe("Only user-requested criteria for this search. Never convert generic house/homes into a single-family, detached or no-guest-house preference. Never include assistant suggestions as criteria unless the user accepts them. Preserve the user wording and priorities; do not inherit other-chat preferences."),
  reviewedAt:z.string().datetime(),
  transactionIntent:z.enum(["buy","rent","both"]).default("buy"),
  transactionIntentConfirmedByUser:z.boolean().optional()
}).strict();
type Fact=z.infer<typeof factSchema>;
type Claim=z.infer<typeof dossierClaimSchema>;
type Listing=z.infer<typeof listingSchema>;

// Only exact, well-defined physical/market/price aliases are normalized.
// Arbitrary amenities and descriptions remain literal observations; they do not
// automatically satisfy natural-language criteria.
const physical:Record<string,string>={
  beds:"listingBedrooms",bedrooms:"listingBedrooms",listingbedrooms:"listingBedrooms",wholepropertybedrooms:"listingBedrooms",wholelistingbedrooms:"listingBedrooms",
  baths:"listingBathrooms",bathrooms:"listingBathrooms",listingbathrooms:"listingBathrooms",wholepropertybathrooms:"listingBathrooms",wholelistingbathrooms:"listingBathrooms",
  sqft:"listingArea",squarefeet:"listingArea",livingarea:"listingArea",livingareasqft:"listingArea",listingarea:"listingArea",
  primarybedrooms:"bedrooms",mainresidencebedrooms:"bedrooms",
  primarybathrooms:"bathrooms",mainresidencebathrooms:"bathrooms",
  primarylivingareasqft:"squareFeet",mainresidencearea:"squareFeet",
  combinedbedrooms:"combinedBedrooms",combinedbathrooms:"combinedBathrooms",combinedarea:"combinedArea",
  fullbathrooms:"fullBathrooms",halfbathrooms:"halfBathrooms",partialbathrooms:"partialBathrooms",
  garagespaces:"garageSpaces",garagecapacity:"garageSpaces"
};
const areaKeys=new Set(["listingArea","squareFeet","combinedArea"]);
// Accept explicit garage capacity only, not carports, shared parking, plans or narrative.
function garageCapacity(value:unknown):number|undefined{
  if(typeof value==="number")return Number.isSafeInteger(value)&&value>=0?value:undefined;
  if(typeof value!=="string")return undefined;
  const text=value.trim().toLowerCase();
  const match=text.match(/^(\d+|one|two|three|four|five|six)[ -]+(?:car|vehicle)(?: (?:attached|detached|enclosed))? garage$/);
  const words:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6};
  const count=match?(words[match[1]]??Number(match[1])):/^\d+$/.test(text)?Number(text):NaN;
  return Number.isSafeInteger(count)&&count>=0?count:undefined;
}
function normalizeFact(fact:Fact,source:z.infer<typeof sourceSchema>,occurrence:number,salePriceContext:boolean):Claim{
  const labelKey=semanticKey(fact.label);
  let key="sourceFact",category:Claim["category"]="other",value=fact.value,units=fact.units;
  if(fact.assessment){
    key="criterionAssessment";category="feature";value=fact.sourceText!.trim();
  }else if(Object.hasOwn(physical,labelKey)||(labelKey==="garage"&&garageCapacity(value)!==undefined)){
    key=physical[labelKey]??"garageSpaces";category="physical";
    if(key==="garageSpaces")value=garageCapacity(value)??value;
    // Parse only exact nonnegative numeric text, not narrative, ranges or estimates.
    const area=areaKeys.has(key);
    if(typeof value==="string"){
      const number=area?value.trim().replace(/\s*(?:sq\.?\s*ft\.?|sqft|square feet)$/i,""):value.trim();
      if(/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(number)){
        const parsed=Number(number.replaceAll(",",""));
        if(Number.isFinite(parsed)&&parsed<=Number.MAX_SAFE_INTEGER)value=parsed;
      }
    }
    // Bare living-area labels don't establish units; explicit sq ft labels do.
    if(area && !units && (["sqft","squarefeet","livingareasqft","primarylivingareasqft"].includes(labelKey) ||
      typeof fact.value==="string"&&/(?:sq\.?\s*ft\.?|sqft|square feet)$/i.test(fact.value.trim())))units="sq ft";
  }else if(["askingprice","listprice","listedprice","listingprice","currentaskingprice","currentlistprice"].includes(labelKey)||(labelKey==="price"&&salePriceContext&&fact.qualifier==="reported")){
    key="askingPrice";category="price";
  }else if(isStatus(fact)){
    key="listingStatus";category="market";
  }else if(isTransaction(fact)){
    key="transactionType";category="market";
  }else if(["monthlyrent","advertisedrent","baserent"].includes(labelKey)){
    key="monthlyRent";category="rental";
  }else if(["propertytype","propertyscope","hometype"].includes(labelKey)){
    key="propertyType";category="physical";
  }else if(["hoa","hoafee","monthlyhoafee","parkingfee","deposit","securitydeposit"].includes(labelKey)){
    key=labelKey;category="price";
  }
  // The original label and original scalar survive every normalization. No
  // source quote is invented from structured data.
  return dossierClaimSchema.parse({key,label:fact.label,value,originalValue:fact.value,
    ...(fact.units!==undefined?{originalUnits:fact.units}:{}),
    ...(units!==undefined?{units}:{}),category,qualifier:fact.qualifier,source,
    ...(fact.sourceText!==undefined?{sourceText:fact.sourceText.trim()}:{}),
    ...(fact.assessment?{assessment:fact.assessment}:{}),
    ...(fact.effectiveDate!==undefined?{effectiveDate:fact.effectiveDate}:{}),
    ...(fact.listingEventId!==undefined?{listingEventId:fact.listingEventId}:{}),
    observationId:"ingest:"+digest([source,fact,occurrence])});
}
const statusLabels=["listingstatus","marketstatus","status","listingbadge","statusbadge","listingstatusbadge","listingstatusdisplay","availabilitystatus","marketingstatus","mlsstatus","listingtype","listingcategory"];
const transactionLabels=["transactiontype","transaction","listingtransactiontype","transactionkind"];
// Only fill missing headline counts from a single explicit, current description.
function roomFacts(facts:Listing["facts"]):Listing["facts"] {
  const remarks=facts.filter(f=>["listingremarks","publicremarks","listingdescription"].includes(semanticKey(f.label)));
  const remark=remarks[0];
  if(remarks.length!==1||remark.qualifier!=="reported"||typeof remark.value!=="string"||remark.assessment)return [];
  const text=remark.value;
  // Limit hypothetical language to the sentence containing the counts.
  // A later reference to landscaping potential or an extra room isn't a total.
  if(/\b(?:j?adus?|accessory dwelling|guest[- ]?(?:house|home|cottage)|duplex|triplex|fourplex|multi[- ]?family|units?|in[- ]law suite|(?:second|separate|multiple|two) (?:houses?|homes?|residences?|dwellings?))\b/i.test(text))return [];
  const mentions=text.match(/\b\d+(?:\.\d+)?[\s-]*(?:bedrooms?|beds?|br|bd|bathrooms?|baths?|ba)\b/gi);
  if(mentions?.length!==2)return [];
  const match=/\b(?:offering|offers|features|featuring|boasts|has|includes|this|with)\s+(\d{1,2})[\s-]*(?:bedrooms?|beds?|br|bd)\b\s*(?:,\s*(?:and\s+)?|and\s+|[&/]\s*|\s+)(\d{1,2}(?:\.5)?)[\s-]*(?:bathrooms?|baths?|ba)\b/i.exec(text);
  if(!match)return [];
  const sentence=text.split(/(?<=[.!?])\s+/).find(part=>part.includes(match[0]));
  if(!sentence||/\b(?:not|never|potential|proposed|planned|previously|formerly|could|would|will|up to|possible|option|plans?|converted|future|if|example|model|similar|neighboring|nearby)\b/i.test(sentence))return [];
  const extra:Listing["facts"]=[];
  for(const [index,label] of ["Bedrooms","Bathrooms"].entries()){
    const field=label.toLowerCase();
    if(facts.some(f=>Object.hasOwn(physical,semanticKey(f.label))&&physical[semanticKey(f.label)].toLowerCase().endsWith(field)))continue;
    extra.push({label,value:Number(match[index+1]),qualifier:"reported",sourceText:match[0],
      effectiveDate:remark.effectiveDate,listingEventId:remark.listingEventId});
  }
  return facts.length+extra.length<=80?extra:[];
}
function isTransaction(f:Fact){
  return transactionLabels.includes(semanticKey(f.label))||
    (semanticKey(f.label)==="listingtype"&&typeof f.value==="string"&&/^(sale|rental|rent|lease)$/i.test(f.value.trim()));
}
function isStatus(f:Fact){
  const label=semanticKey(f.label);
  if(["listingtype","listingcategory"].includes(label))return ["sale-reported","rental-reported","both-reported"].includes(marketValue(f.value)??"");
  return statusLabels.includes(label);
}
function saleContext(facts:Fact[],source:z.infer<typeof sourceSchema>,price:Fact){
  if(semanticKey(price.label)!=="price")return false;
  const statuses=facts.filter(f=>isStatus(f)&&f.qualifier!=="historical");
  const transactionClaims=facts.filter(f=>isTransaction(f)).map(f=>({...f,key:"transactionType",category:"market",source}));
  const interpreted=statuses.map(f=>interpretMarketObservation({...f,key:"listingStatus",category:"market",source},transactionClaims));
  const reconciled=compatibleMarketStatuses(interpreted.map(s=>s.value));
  return statuses.some((f,i)=>interpreted[i].value==="sale-reported"&&f.listingEventId===price.listingEventId&&f.effectiveDate===price.effectiveDate)&&statuses.every(f=>f.qualifier==="reported")&&
    interpreted.every(s=>s.value!==null&&s.value!=="unknown"&&!s.conflict)&&reconciled.length===1&&reconciled[0]==="sale-reported";
}
function normalizeListing(listing:Listing){
  const source=sourceSchema.parse({...listing.source,recordId:listing.source.recordId??"url:"+digest(listing.source.url)});
  const occurrences=new Map<string,number>();
  const claims=[...listing.facts,...roomFacts(listing.facts)].map(f=>{
    const key=digest(f),n=occurrences.get(key)??0;occurrences.set(key,n+1);return normalizeFact(f,source,n,saleContext(listing.facts,source,f));
  });
  const property=suppliedSourcePropertySchema.parse({address:listing.address,city:listing.city,state:listing.state,source,
    ...(listing.photo?{photo:listing.photo}:{}),
    dossier:{claims,...(listing.coordinates?{coordinates:{...listing.coordinates,source}}:{})}});
  const raw:RawEvidence[] = listing.excerpt?[{source,evidenceId:"ingest:"+digest([source,listing.excerpt]),contentStatus:"supplied",
    completeness:"excerpt",...listing.excerpt}]:[];
  return {property,raw};
}
export function normalizeLightweightBatch(raw:z.input<typeof lightweightBatchSchema>){
  const data=lightweightBatchSchema.parse(raw);
  const normalized=data.listings.map((listing,index)=>{
    try{return normalizeListing(listing);}
    catch(error){
      if(error instanceof z.ZodError)throw new z.ZodError(error.issues.map(issue=>({...issue,path:["listings",index,...issue.path]})));
      throw error;
    }
  });
  const properties=normalized.map(n=>n.property);
  const seen=new Set<string>();
  for(const [index,p] of properties.entries()){
    const id=sourceIdentity(p.source);
    if(seen.has(id))throw new DiscoveryImportError("IMPORT_DUPLICATE_LISTING",index,"source.recordId","Duplicate listing identity in this batch; combine facts for the same record and observation time.");
    seen.add(id);
  }
  return {properties,rawEvidence:rawEvidenceBatchSchema.parse(normalized.flatMap(n=>n.raw)),
    searchContext:data.searchContext,discoveryPasses:data.discoveryPasses};
}
