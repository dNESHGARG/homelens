/** Listing-sourced dwelling scope, distinct from market status and eligibility. */
type Claim={key:string;category:string;value:unknown;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string}};
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,"");
export function dwellingContext(claims:readonly Claim[]) {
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
    const evidence=reports.filter(c=>key(c.key)===field && c.category==="physical" &&
      typeof c.value==="number" && Number.isFinite(c.value) && c.value>=0 &&
      (field!=="combinedbedrooms"||Number.isInteger(c.value)));
    const values=[...new Set(evidence.map(c=>c.value as number))];
    return {value:values.length===1 && !evidence.some(c=>c.qualifier==="conflicting")?values[0]:null,evidence};
  };
  return {scope:projectEvidence.length?"proposed-or-land-only" as const:"not-established" as const,
    projectEvidence,combinedBedrooms:combined("combinedbedrooms"),combinedBathrooms:combined("combinedbathrooms")};
}
