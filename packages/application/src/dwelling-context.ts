import { bathroomCountKey, bathroomCountValue } from "./bathroom-counts.ts";
import { claimSemantic, semanticKey as key } from "./claim-semantics.ts";
/** Listing-sourced dwelling scope, distinct from market status and eligibility. */
type Claim={key:string;category:string;value:unknown;units?:string;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string}};
export function dwellingContext(claims:readonly Claim[],primary: {bedrooms?:number|null;bathrooms?:number|null;squareFeet?:number|null;garageSpaces?:number|null} = {}) {
  const reports=claims.filter(c=>c.qualifier==="reported" || c.qualifier==="conflicting");
  const projectEvidence=reports.filter(c=>{
    if(typeof c.value!=="string" || !["condition","physical","other"].includes(c.category)) return false;
    const value=c.value.trim().toLowerCase();
    return (["constructionstatus","propertytype","dwellingstatus"].includes(key(c.key)) &&
       /^(proposed development|proposed project|plans only|land only|vacant land|vacant lot|proposed construction)$/.test(value)) ||
       (c.category==="condition" && /\bproposed\b[^.!?]{0,100}\bproject only\b/.test(value));
  });
  // Only explicit project/land-only reports separate these records from actual homes.
  // Do not infer from renovation, guest suites, or merely an unknown dwelling type.
  const combined=(field:string)=>{
    const evidence=reports.filter(c=>claimSemantic(c)===field);
    const valid=evidence.filter(c=>
      typeof c.value==="number" && Number.isFinite(c.value) && c.value>=0 &&
      (field!=="combinedBedrooms"||Number.isInteger(c.value)) &&
      (field!=="combinedArea" || (c.value>0 && /^(sq ft|sqft|ft2|ft²|square feet)$/i.test(c.units?.trim()??""))));
    const values=[...new Set(valid.map(c=>c.value as number))];
    return {value:values.length===1 && valid.length===evidence.length && !evidence.some(c=>c.qualifier==="conflicting")?values[0]:null,evidence};
  };
  // Full and half counts are separate reported dimensions. Never fabricate
  // a total from a full-only count or round a source-stated fractional total.
  const bathCount=(field:string)=>{
    const evidence=reports.filter(c=>bathroomCountKey(c)?.toLowerCase()===field);
    const valid=evidence.filter(c=>bathroomCountValue(c.value)!==undefined&&c.qualifier==="reported");
    const values=[...new Set(valid.map(c=>bathroomCountValue(c.value)!))];
    return valid.length===evidence.length&&values.length===1?values[0]:null;
  };
  const fullBathrooms=bathCount("fullbathrooms"),halfBathrooms=bathCount("halfbathrooms"),partialBathrooms=bathCount("partialbathrooms");
  return {fullBathrooms,halfBathrooms,partialBathrooms,listingBathroomLayout:null as {full:number;half:number;equivalent:number;headline:number}|null,bathroomEquivalentDerived:false,scope:projectEvidence.length?"proposed-or-land-only" as const:"not-established" as const,
    projectEvidence,combinedBedrooms:combined("combinedBedrooms"),combinedBathrooms:combined("combinedBathrooms"),combinedArea:combined("combinedArea"), primary};
}

/** Display the two scopes separately. Never use combined observations as primary. */
export function dwellingDescription(context: ReturnType<typeof dwellingContext>): string | null {
  const combined = [context.combinedBedrooms,context.combinedBathrooms,context.combinedArea];
  if (!combined.some(c=>c?.evidence.length)) return null;
  const facts = combined.map((c,i)=>c?.value!=null ? c.value.toLocaleString("en-US")+" "+["bedrooms","bathrooms","sq ft"][i] : c?.evidence.length ? ["bedrooms","bathrooms","living area"][i]+" unresolved" : null).filter(Boolean);
  const primary=context.primary??{};
  return "Combined property: "+facts.join(" · ")+"; main residence: "+
    [primary.bedrooms!=null?primary.bedrooms+" bedrooms":"bedrooms unknown",
     primary.bathrooms!=null?primary.bathrooms+" bathrooms":"bathrooms unknown",
     primary.squareFeet!=null?primary.squareFeet.toLocaleString("en-US")+" sq ft":"living area unknown"].join(" · ");
}

/** Display-only warning for explicitly reported separate dwellings. No eligibility
 * change or inference of individual-unit dimensions from a listing headline. */
export function multiResidenceNotice(scopes:readonly string[],claims:readonly {value:unknown;qualifier:string;label?:string}[]):string|null {
  const separate=scopes.includes("multi-unit")||claims.some(c=>c.qualifier==="reported"&&typeof c.value==="string"&&
    (/\b(?:two|three|four|[2-9])\s+(?:separate|distinct|detached)\s+(?:(?:tenant[- ]occupied|occupied)\s+)?(?:houses|homes|residences|dwelling units|units)\b/i.test(c.value)||
      /^(?:multi[- ]family(?: (?:home|residence|property))?|duplex|triplex|fourplex|multi[- ]unit)$/i.test(c.value.trim())));
  return separate?"Multiple residences reported. Listing totals may span units; individual-home bedroom and bathroom fit is not established by those totals.":null;
}
