import { reportedPropertyClassification, semanticKey } from "./claim-semantics.ts";
/** Retrieval of relevant retained observations, not an eligibility engine.
 * The exact labels, values, qualifiers and source identity remain available in
 * the canonical dossier. Lexical relations never imply a positive match. */
type Observation = {label:string;value:unknown;originalValue?:unknown;qualifier:string;key?:string;category?:string;source?:unknown};
const stop=new Set(["at","least","the","a","an","with","in","and","or","of","to","good","must","have","for","under","over","near","close","preferably","prefer","minimum"]);
// Recognize common label spellings without changing the original observation.
const schoolRatingLabels=new Set(["greatschools","greatschoolsrating","schoolrating","elementaryschoolrating"]);
const schoolNameLabels=new Set(["school","assignedschool","assignedelementaryschool","schoolassignment","schoolassignmentanddistance","elementaryschool","schoolname","nearbyschool","nearbyelementaryschool","nearbyelementary","schools"]);
const schoolDetailLabels=new Set(["schooldistance","elementaryschooldistance","schoolgrades","elementaryschoolgrades","gradelevels","schoolmiles","schooldistanceinmiles"]);
function snapshotKey(o:Observation):string|null {
  const s=o.source;
  if(!s||typeof s!=="object")return null;
  const r=s as Record<string,unknown>;
  const values=[r.publisher,r.recordId,r.url,r.observedAt];
  return values.every(v=>typeof v==="string"&&v.length>0)?JSON.stringify(values):null;
}
function genericRating(claim:Observation) {
  const v=String(claim.originalValue??claim.value).trim();
  return semanticKey(claim.label)==="rating"&&claim.qualifier==="reported"&&/^\d+(?:\.\d+)?\s*\/\s*10$/.test(v)&&Number(v.split("/")[0])<=10;
}
function contextualSchoolField(claim:Observation,schoolSnapshots:Set<string>) {
  const key=semanticKey(claim.label),snapshot=snapshotKey(claim);
  if(!snapshot||!schoolSnapshots.has(snapshot))return false;
  const value=String(claim.originalValue??claim.value).trim();
  // Bare distance/grades are only related context in a school-bearing source
  // snapshot; never assert they are for any particular institution.
  return genericRating(claim)||key==="grades"&&/^(?:PK|TK|K|[0-9]{1,2})(?:\s*[-–]\s*(?:PK|TK|K|[0-9]{1,2}))?$/i.test(value)||
    key==="distance"&&/^\d+(?:\.\d+)?\s*(?:mi|miles?|km|kilometers?)$/i.test(value);
}
function tokens(value:string) {
  return new Set((value.toLowerCase().replace(/\b(front|back|rear)yard(s?)\b/g,"$1 yard$2").match(/[a-z0-9]+/g)??[])
    .map(w=>w==="rear"?"back":w.length>3&&w.endsWith("s")?w.slice(0,-1):w).filter(w=>!stop.has(w)));
}
// Small lexical equivalences are discovery hints only (yard ≠ garden fit).
const outdoor=new Set(["garden","yard","landscaping","landscaped"]);
const direction=new Set(["front","back"]);
const hits=(a:Set<string>,b:Set<string>)=>[...a].filter(t=>b.has(t));
/** Dedicated fact presentation without needing a school search criterion. */
export function schoolObservationIndices(claims:readonly Observation[]) {
  const schoolSnapshots=new Set(claims.filter(c=>schoolNameLabels.has(semanticKey(c.label))&&c.qualifier==="reported"&&typeof c.value==="string"&&c.value.trim())
    .map(snapshotKey).filter((k):k is string=>k!==null));
  const ratingSnapshots=new Set(claims.filter(c=>schoolRatingLabels.has(semanticKey(c.label))||genericRating(c)).map(snapshotKey));
  for(const k of schoolSnapshots)if(!ratingSnapshots.has(k))schoolSnapshots.delete(k);
  return claims.flatMap((c,i)=>schoolRatingLabels.has(semanticKey(c.label))||schoolNameLabels.has(semanticKey(c.label))||schoolDetailLabels.has(semanticKey(c.label))||contextualSchoolField(c,schoolSnapshots)?[i]:[]);
}
export function relatedObservationIndices(target:string,claims:readonly Observation[]) {
  const terms=tokens(target);
  const requestedDirections=hits(terms,direction);
  const isOutdoor=hits(terms,outdoor).length>0;
  const houseType=[...terms].every(t=>["house","single","multi","multiple","family","home","residence"].includes(t))&&terms.size>0;
  const schoolSearch=terms.has("school");
  const schoolIndices=new Set(schoolObservationIndices(claims));
  return claims.flatMap((claim,index)=>{
    const label=tokens(claim.label);
    const value=tokens(String(claim.originalValue??claim.value));
    const all=new Set([...label,...value]);
    const contentTerms=new Set([...terms].filter(t=>!direction.has(t)));
    const direct=hits(contentTerms,all);
    const schoolRelated=schoolSearch&&schoolIndices.has(index);
    const typeRelated=houseType&&reportedPropertyClassification(claim)!==undefined;
    const localizedIrrigation=isOutdoor&&requestedDirections.length>0&&requestedDirections.some(t=>all.has(t))&&/\b(?:sprinklers?|irrigation)\b/i.test(String(claim.originalValue??claim.value));
    const outdoorRelated=isOutdoor&&(hits(all,outdoor).length>0||/^(outdoor|outdoor features|outdoor details|outdoor space|exterior features)$/i.test(claim.label.trim()));
    // A front-only description cannot establish or even serve as a rear-only
    // lead; unlocated outdoor information remains useful but unlocalized.
    const specified=hits(all,direction);
    if(requestedDirections.length&&specified.length&&!requestedDirections.some(t=>specified.includes(t)))return [];
    if(!direct.length&&!outdoorRelated&&!schoolRelated&&!typeRelated&&!localizedIrrigation)return [];
    const score=hits(contentTerms,label).length*4+direct.length*2+
      (outdoorRelated?1:0)+(requestedDirections.some(t=>specified.includes(t))?3:0);
    return [{index,score}];
  }).sort((a,b)=>b.score-a.score||a.index-b.index).map(x=>x.index);
}
export function matchesNamedScope(target:string,scope:string|undefined) {
  if(!scope)return false;
  const a=tokens(target),b=tokens(scope);
  return b.size>0&&a.size===b.size&&hits(a,b).length===b.size;
}

/** A descriptive lead is neither criterion satisfaction nor a confidence
 * probability. Only bounded garden and school relations have an ordinal
 * distinction; arbitrary text remains accessible but is not ranked. */
export type PartialEvidenceLead = {
  criterionId:string; strength:"specific"|"related"; observationIds:string[];
};
type LeadObservation=Observation & {observationId?:string;key?:string;category?:string;source?:unknown};
type LeadCriterion={criterion:{id:string;userText:string;target:string;importance:string;field:string};status:string};
const uncertain=/\b(?:no|not|never|without|unknown|unverified|unconfirmed|unclear|possible|potential|proposed|planned|future|needs?|missing|verify|confirm|former|removed|nearby)\b/i;
function leadStrength(target:string,o:LeadObservation):"specific"|"related"|null {
  if(o.qualifier!=="reported"||typeof (o.originalValue??o.value)!=="string")return null;
  const value=String(o.originalValue??o.value).trim();
  const text=o.label+" "+value;
  if(uncertain.test(text))return null;
  const terms=tokens(target);
  const all=tokens(text);
  if(terms.has("school")){
    // Ratings are reported observations, never a threshold for "good".
    // Do not rank a higher number as better fit absent the user's threshold.
    if(schoolRatingLabels.has(semanticKey(o.label))&&/^\d+(?:\.\d+)?\s*\/\s*10$/.test(value)&&Number(value.split("/")[0])<=10)return "related";
    if(["assignedschool","assignedelementaryschool","schoolassignment","schoolassignmentanddistance"].includes(semanticKey(o.label)))return "related";
    if(["elementaryschool","schoolname","schooldistance","elementaryschooldistance"].includes(semanticKey(o.label)))return "related";
    return null;
  }
  if(!hits(terms,outdoor).length)return null;
  const sides=hits(terms,direction);
  const specified=hits(all,direction);
  if(sides.length&&specified.length&&!sides.every(d=>specified.includes(d)))return null;
  // For a directional request, explicitly localized planting or landscaping
  // is more informative than just a yard. Unlocated context is never specific.
  // Evidence may still fail the user's definition of garden.
  const localized=!sides.length||sides.every(d=>specified.includes(d));
  const phrase=text.toLowerCase().replace(/\b(front|back|rear)yards?\b/g,"$1 yard").replace(/\brear\b/g,"back");
  const both=/\b(?:landscaped|landscaping|gardens?) (?:in |at |on )?(?:the )?(?:front and back|back and front)\b|\b(?:front and back|back and front) (?:gardens?|landscaping|landscaped)\b/.test(phrase);
  const direct=(side:string)=>new RegExp("\\b"+side+" (?:gardens?|landscaping|landscaped)\\b|\\b(?:landscaped|landscaping|gardens?) (?:in |at |on )?(?:the )?"+side+"(?: yard)?\\b|\\b"+side+" yard (?:is )?(?:landscaped|with (?:a )?garden)\\b").test(phrase);
  if(localized&&(sides.length?both||sides.every(d=>direct(d)):hits(all,new Set(["garden","landscaping","landscaped"])).length>0))return "specific";
  if(hits(all,outdoor).length||localized&&/\b(?:sprinklers?|irrigation)\b/i.test(text))return "related";
  return null;
}

export function partialEvidenceLeads(criteria:readonly LeadCriterion[],claims:readonly LeadObservation[],otherClaims:readonly LeadObservation[]=[]):PartialEvidenceLead[] {
  return criteria.flatMap(({criterion:c,status})=>{
    if(c.importance==="open"||c.field!=="qualitative"||status!=="unknown")return [];
    const target=c.userText+" "+c.target;
    const candidates=relatedObservationIndices(target,claims);
    // Do not let positive descriptions boost a criterion whose relevant
    // source observations explicitly conflict, are negated or are unresolved.
    const blocked=(list:readonly LeadObservation[])=>relatedObservationIndices(target,list).some(i=>{
      const o=list[i]!;return o.qualifier==="conflicting"||o.qualifier==="reported"&&/\b(?:no|not|without|never)\b/i.test(o.label+" "+String(o.originalValue??o.value));
    });
    if(blocked(claims)||blocked(otherClaims))return [];
    const leads=candidates.flatMap(i=>{const o=claims[i]!;const strength=leadStrength(target,o);return strength?[{strength,id:o.observationId}]:[];});
    // Explicitly directional irrigation is context even when the source did
    // not use the word garden/yard (handled in retrieval above).
    if(!leads.length)return [];
    const strength=leads.some(l=>l.strength==="specific")?"specific":"related";
    return [{criterionId:c.id,strength,observationIds:[...new Set(leads.flatMap(l=>l.id?[l.id]:[]))]}];
  });
}
