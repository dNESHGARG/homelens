/** Retrieval of relevant retained observations, not an eligibility engine.
 * The exact labels, values, qualifiers and source identity remain available in
 * the canonical dossier. Lexical relations never imply a positive match. */
type Observation = {label:string;value:unknown;originalValue?:unknown;qualifier:string};
const stop=new Set(["at","least","the","a","an","with","in","and","or","of","to","good","must","have","for","under","over","near","close","preferably","prefer","minimum"]);
function tokens(value:string) {
  return new Set((value.toLowerCase().replace(/\b(front|back|rear)yard(s?)\b/g,"$1 yard$2").match(/[a-z0-9]+/g)??[])
    .map(w=>w==="rear"?"back":w.length>3&&w.endsWith("s")?w.slice(0,-1):w).filter(w=>!stop.has(w)));
}
// Small lexical equivalences are discovery hints only (yard ≠ garden fit).
const outdoor=new Set(["garden","yard","landscaping","landscaped"]);
const direction=new Set(["front","back"]);
const hits=(a:Set<string>,b:Set<string>)=>[...a].filter(t=>b.has(t));
export function relatedObservationIndices(target:string,claims:readonly Observation[]) {
  const terms=tokens(target);
  const requestedDirections=hits(terms,direction);
  const isOutdoor=hits(terms,outdoor).length>0;
  return claims.flatMap((claim,index)=>{
    const label=tokens(claim.label);
    const value=tokens(String(claim.originalValue??claim.value));
    const all=new Set([...label,...value]);
    const contentTerms=new Set([...terms].filter(t=>!direction.has(t)));
    const direct=hits(contentTerms,all);
    const schoolRating=contentTerms.has("school")&&/^(greatschools rating|school rating|elementary school rating)$/i.test(claim.label.trim());
    const outdoorRelated=isOutdoor&&(hits(all,outdoor).length>0||/^(outdoor|outdoor features|outdoor space|exterior features)$/i.test(claim.label.trim()));
    // A front-only description cannot establish or even serve as a rear-only
    // lead; unlocated outdoor information remains useful but unlocalized.
    const specified=hits(all,direction);
    if(requestedDirections.length&&specified.length&&!requestedDirections.some(t=>specified.includes(t)))return [];
    if(!direct.length&&!outdoorRelated&&!schoolRating)return [];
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
