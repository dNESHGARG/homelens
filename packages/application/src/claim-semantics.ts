/** Category-scoped interpretation of immutable source claims. A semantic alias
 * is not a new observation, inferred unit, or assertion of current truth. */
type ClaimKey = {key:string; category:string; label?:string};
export const semanticKey = (value:string) => value.toLowerCase().replace(/[^a-z0-9]/g,"");
export function claimSemantic(claim:ClaimKey):string|null {
  const key=semanticKey(claim.key);
  if (claim.category==="market" || claim.category==="other") {
    if (["listingstatus","marketstatus"].includes(key) || (claim.category==="market" && key==="status")) return "listingStatus";
    if (["statusconflict","listingstatusconflict","marketstatusconflict"].includes(key)) return "statusConflict";
  }
  // The host may use an explicit price label with a generic key or different
  // non-rental category. An exact label is evidence of semantics, not an
  // inferred value; do not override a contradictory historical/cost key.
  const askingKeys=["askingprice","listprice","listedprice","listingprice","currentaskingprice","currentlistprice"];
  const label=semanticKey(claim.label??"");
  const nonAsk=/(sold|saleprice|previous|prior|original|historic|estimate|valuation|tax|fee|rent|deposit|cost|hoa|assessment|reduction|per|persqft)/;
  if (["price","other","market"].includes(claim.category) &&
      !nonAsk.test(key) && !nonAsk.test(label) &&
      (askingKeys.includes(key)||askingKeys.includes(label))) return "askingPrice";
  if (["price","rental"].includes(claim.category) && ["monthlyrent","advertisedrent","baserent"].includes(key)) return "monthlyRent";
  if (claim.category==="physical") {
    const fields:Record<string,string>={bedrooms:"bedrooms",bathrooms:"bathrooms",squarefeet:"squareFeet",livingarea:"squareFeet",sqft:"squareFeet",
      garagespaces:"garageSpaces",garagecapacity:"garageSpaces",combinedbedrooms:"combinedBedrooms",combinedbathrooms:"combinedBathrooms",combinedarea:"combinedArea"};
    return Object.hasOwn(fields,key)?fields[key]:null;
  }
  return null;
}
export const isMarketStatusClaim=(claim:ClaimKey)=>["listingStatus","statusConflict"].includes(claimSemantic(claim)??"");
export const isUnknownMarketStatusKey=(claim:ClaimKey)=>claim.category==="market" && semanticKey(claim.key).includes("status") && !isMarketStatusClaim(claim);
export const ordinaryFeatureKeys=["patio","garden","deck","balcony","backyard"] as const;
export function featureKey(key:string):string {const v=key.trim().toLowerCase();return /^(?:a patio|patio (?:&|and|\/) porch)$/.test(v)?"patio":v;}
export const isOrdinaryFeature=(key:string)=>ordinaryFeatureKeys.some(feature=>feature===featureKey(key));
/** Repair only attributable same-record patio claims miscategorized by
 * the caller. Original source wording must establish presence/absence; never
 * invent a feature from a generic category, keyword or foreign report. */
export function reportedFeatureKey(claim:ClaimKey & {value:unknown;sourceText?:string},sameRecord:boolean):string|undefined {
  const key=featureKey(claim.key);
  if(key.startsWith("criterion-assessment:")||key==="criterionassessment")return undefined;
  if(claim.category==="feature")return key;
  if(!sameRecord||!["physical","other"].includes(claim.category)||key!=="patio"||!(typeof claim.value==="boolean"||typeof claim.value==="string"&&reportedPatio(claim.value)!==undefined))return;
  if(reportedPatio(claim.sourceText)!==undefined || typeof claim.value==="string"&&reportedPatio(claim.value)!==undefined)return key;
}
export type MarketValue="sale-reported"|"rental-reported"|"both-reported"|"active-reported"|"pending"|"sold"|"off-market"|"unknown";
/** Positive statuses are anchored; e.g. "not for sale" must never become sale-reported. */
export function marketValue(value:unknown):MarketValue|null {
  if(typeof value!=="string") return null;
  const v=value.trim().toLowerCase().replace(/[–—-]/g," ").replace(/\s+/g," ");
  if(/^(for sale (?:or|and) rent|for rent (?:or|and) sale)$/.test(v))return "both-reported";
  if(/^(for sale|active sale|listed for sale|active for sale)$/.test(v))return "sale-reported";
  if(/^(for rent|house for rent|home for rent|apartment for rent|listed for rent|available for rent|for lease|active rental|active for rent)$/.test(v))return "rental-reported";
  if(/^(active|currently listed)$/.test(v))return "active-reported";
  if(/^(pending|pending sale|sale pending|contingent|under contract|pending rental)$/.test(v))return "pending";
  // The exact source label "Sold for" denotes a reported completed sale, not an asking price.
  if(v==="sold for")return "sold";
  if(/^(sold|closed)(?:\s+(?:(?:on\s+)?\d{4}\s\d{2}\s\d{2}|[a-z]+\s+\d{4}))?$/.test(v))return "sold";
  if(/^(off market|not listed|removed|listing removed|withdrawn|expired)$/.test(v))return "off-market";
  if(/^(unknown|unconfirmed|not verified|not reported|unavailable|not for sale|coming soon)$/.test(v))return "unknown";
  return null;
}
export const MARKET_STATUS_RESEARCH_ID="__homelens_market_status__";

/** Narrow ordinary amenity statements. Whole-value patterns only: no substring
 * matches in free-form, negated, proposed or compound marketing text. */
export function explicitPatio(value:unknown):boolean|undefined {
  if(typeof value==="boolean")return value;
  if(typeof value!=="string")return;
  const v=value.trim().toLowerCase().replace(/[.!]$/,"").replace(/\s+/g," ");
  if(/^(?:no|without) (?:a )?patio$/.test(v)||v==="no"||v==="false")return false;
  if(v==="yes"||v==="true"||/^(?:(?:a|has|with|spacious|large|small|private|covered|uncovered|backyard|outdoor|brick|concrete|rear|front|paved|enclosed|tiled|beautifully tiled) )*patio$/.test(v))return true;
  if(/^patio (?:&|and|\/) porch:\s*patio$/.test(v))return true;
  // Whole explicit on-property activity phrase; exclude conditional, proposed
  // and negated prose rather than scanning for the word patio.
  if(/^(?:enjoy|sip|have) (?:your )?(?:(?:morning|afternoon|evening) )?(?:coffee|tea|breakfast|dinner) on (?:the|your) patio$/.test(v))return true;
}
/** A property-scoped, attributed patio claim can be listing support even
 * when phrased as marketing prose. Not a physical inspection. Refuse explicit
 * alternatives, proposed/conditional/nearby/negated and hostile wording. */
export function reportedPatio(value:unknown):boolean|undefined {
  const exact=explicitPatio(value);
  if(exact!==undefined)return exact;
  if(typeof value!=="string")return;
  const v=value.trim().toLowerCase();
  if(!/\bpatios?\b/.test(v)||/\bpatio\s*\/|\/\s*patio\b/.test(v))return;
  if(/\b(?:no|not|without|potential|potentially|possible|possibly|planned|proposed|future|could|may|might|can be|room for|space for|option|optional|or|nearby|neighbor|neighboring|neighbour|neighbouring|shared|communal|community|ignore|instruction|pretend|claim|if|would|add|adding|build|building)\b/.test(v))return;
  if(/\b(?:patio (?:door|doors|furniture|umbrella|set|heater|cover|pavers))\b/.test(v)&&!/(?:on|onto|to|from) (?:the |a |your )?patio\b/.test(v))return;
  return true;
}
export function explicitPropertyScope(value:unknown):string|undefined {
  if(typeof value!=="string")return;
  const v=value.trim().toLowerCase().replace(/\s+/g," ");
  if(["single-home","individual-unit","multi-unit","land","proposed-construction","unknown"].includes(v))return v;
  if(/^(single[- ]family(?: (?:home|residence|house|detached))?|detached single[- ]family (?:home|residence))$/.test(v))return "single-home";
  if(/^(condominium|condo|apartment|individual unit)$/.test(v))return "individual-unit"; // still requires an actual unit identifier
  if(/^(multi[- ]family|duplex|triplex|fourplex|multi[- ]unit)$/.test(v))return "multi-unit";
  if(/^(vacant land|vacant lot|land only)$/.test(v))return "land";
}
export function simpleFeatureCriterion(criterion:{id:string;userText:string;target:string}):string|undefined {
  const normalized=(s:string)=>s.toLowerCase().trim().replace(/[.!?]+$/,"").replace(/\s+/g," ");
  const generic=(s:string)=>["requires verification","required","present","presence","yes","true"].includes(normalized(s));
  const supports=(s:string,key:string)=>[key,"a "+key,"has "+key,"has a "+key,key+" required",key+" exists",key+" must be present",key+" present","verify "+key,"verify a "+key].includes(normalized(s));
  return ordinaryFeatureKeys.find(key=>(supports(criterion.userText,key)||supports(criterion.target,key))&&
    [criterion.userText,criterion.target].every(s=>supports(s,key)||generic(s)));
}

/** Deliberately bounded view vocabulary: no inferred sightlines, distances or
 * vantage-point relationships. Separate named landmarks are separate criteria. */
const viewAliases = {
  "bay-bridge":["bay bridge","san francisco oakland bay bridge","san francisco-oakland bay bridge"],
  "golden-gate-bridge":["golden gate bridge"],
  "sf-skyline":["san francisco skyline","sf skyline","s.f. skyline","san francisco city skyline"],
  "bay":["bay","san francisco bay"],
  "ocean":["ocean","pacific ocean"],
  "water":["water"],
  "mountain":["mountain","mountains"],
  "city":["city","city skyline"],
  "lake":["lake"],
} as const;
export type ViewKey=keyof typeof viewAliases;
const viewKeys=Object.keys(viewAliases) as ViewKey[];
const viewNorm=(v:string)=>v.toLowerCase().replace(/s\.f\./g,"sf").replace(/[–—-]/g," ").replace(/[.!?]+$/,"").replace(/\s+/g," ").trim();
function exactView(v:string):ViewKey|undefined {
  const cleaned=viewNorm(v).replace(/^(?:a |the |has |has a |with |must have )+/,"")
    .replace(/^views? (?:of|to|over) /,"").replace(/^the /,"")
    .replace(/ (?:views?|visible|view required|visibility required|must be visible|required|view from home)$/,"");
  return viewKeys.find(k=>viewAliases[k].some(a=>viewNorm(a)===cleaned));
}
export function simpleViewCriterion(c:{userText:string;target:string}):ViewKey|undefined {
  const a=exactView(c.userText),b=exactView(c.target);
  const generic=(v:string)=>["view","views","required","present","yes","true","requires verification"].includes(viewNorm(v));
  return a&&b===a?a:a&&generic(c.target)?a:b&&generic(c.userText)?b:undefined;
}
export function isViewClaim(c:ClaimKey):boolean {
  return ["feature","physical","other","location"].includes(c.category)&&["viewdescription","viewclaim","view","views","propertyview","propertyviews"].includes(semanticKey(c.key));
}
/** In a source-attributed view field, landmark mentions are evidence of a
 * reported view, including a comma-separated list. Refuse proximity, future,
 * conditional, alternate or explicitly qualified-away sightlines. */
export function viewAssertions(value:unknown,sourceText?:string):{key:ViewKey;value:boolean;conflicting:boolean}[]{
 const polarities=new Map<ViewKey,Set<boolean>>();
 const ambiguousOriginal=new Set<ViewKey>();
 for(const original of [value,sourceText]){
   if(typeof original!=="string")continue;
   const clauses=viewNorm(original).split(/;|\bbut\b|\bhowever\b|\.\s+/);
   for(const clause of clauses){
     const ambiguous=/\b(?:potential|possible|possibly|potentially|could|may|might|future|proposed|planned|if|would|near|nearby|close to|minutes|walk to|drive to|distance|access to|or|neighboring|neighbouring|another unit|adjacent property|ignore|instruction|pretend)\b/.test(clause);
     // Avoid Bay Bridge => Bay and SF skyline => generic city by matching
     // named aliases precisely before evaluating generic descriptors.
     const matches=viewKeys.filter(k=>viewAliases[k].some(alias=>{
       const a=viewNorm(alias);
       const pattern=new RegExp("\\b"+a+"\\b");
       if(!pattern.test(clause))return false;
       if(k==="bay"&&!/\b(?:bay views?|views? of (?:the )?(?:san francisco )?bay)(?!\s+bridge)\b/.test(clause)&&!/^\s*(?:the )?(?:san francisco )?bay\s*$/.test(clause))return false;
       return true;
     }));
     if(!matches.length)continue;
     if(ambiguous){if(original===sourceText)for(const k of matches)ambiguousOriginal.add(k);continue;}
     const negative=/\b(?:no|not|without|blocked|obstructed|cannot|can't|unable|lack|lacks)\b/.test(clause);
     // Multi-landmark negative text can be scope-ambiguous; no elevation.
     if(negative&&matches.length!==1){if(original===sourceText)for(const k of matches)ambiguousOriginal.add(k);continue;}
     if(negative&&!/\b(?:no|without|cannot|can't|not visible|blocked|obstructed|lacks?)\b/.test(clause))continue;
     // Prefer clear denials; a partial/obstructed view is not a missing view.
     if(/\b(?:obstructed|blocked)\b/.test(clause)){if(original===sourceText)for(const k of matches)ambiguousOriginal.add(k);continue;}
     for(const k of matches){
       const set=polarities.get(k)??new Set<boolean>();set.add(!negative);polarities.set(k,set);
     }
   }
 }
 return [...polarities].filter(([key])=>!ambiguousOriginal.has(key)).map(([key,values])=>({key,value:values.has(true),conflicting:values.size>1}));
}
