/** Listing-sourced dwelling scope, distinct from market status and eligibility. */
type Claim={key:string;category:string;value:unknown;units?:string;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string}};
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export function dwellingContext(claims:readonly Claim[],primary: {bedrooms?:number|null;bathrooms?:number|null;squareFeet?:number|null} = {}) {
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
    const evidence=reports.filter(c=>key(c.key)===field && c.category==="physical");
    const valid=evidence.filter(c=>
      typeof c.value==="number" && Number.isFinite(c.value) && c.value>=0 &&
      (field!=="combinedbedrooms"||Number.isInteger(c.value)) &&
      (field!=="combinedarea" || (c.value>0 && /^(sq ft|sqft|ft2|ft²|square feet)$/i.test(c.units?.trim()??""))));
    const values=[...new Set(valid.map(c=>c.value as number))];
    return {value:values.length===1 && valid.length===evidence.length && !evidence.some(c=>c.qualifier==="conflicting")?values[0]:null,evidence};
  };
  return {scope:projectEvidence.length?"proposed-or-land-only" as const:"not-established" as const,
    projectEvidence,combinedBedrooms:combined("combinedbedrooms"),combinedBathrooms:combined("combinedbathrooms"),combinedArea:combined("combinedarea"), primary};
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
