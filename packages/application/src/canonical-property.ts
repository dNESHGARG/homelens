import { compareCandidates, decisionIdentity, type Candidate } from "./decision-view.ts";
import type { resolvePropertyIdentity } from "./property-identity.ts";
type Identity = ReturnType<typeof resolvePropertyIdentity>;
/** One conservative representative per established physical identity. Do not splice
 * facts, prices or inactive status from other listings into the selected record.
 * All member decisions and event observations remain available separately. */
export function canonicalPropertyResults<T extends Candidate>(results: readonly T[], identity: Identity) {
  const byId=new Map(results.map(r=>[decisionIdentity(r),r]));
  const rank=(r:T)=>r.opportunity.actionable?0:r.opportunity.status==="conflicting"?1:r.opportunity.status==="unknown"||r.opportunity.status==="active-reported"?2:r.opportunity.status==="pending"?3:r.opportunity.status==="sold"||r.opportunity.status==="off-market"?4:5;
  const projected=identity.groups.map(group=>{
    const members=group.sourceRecordIds.map(id=>byId.get(id));
    if(members.some(m=>!m)||!members.length)throw new Error("Identity projection missing source decision");
    const representative=(members as T[]).sort((a,b)=>rank(a)-rank(b)||compareCandidates(a,b,"best-match"))[0];
    const representativeSourceId=decisionIdentity(representative);
    return {...representative,canonicalProperty:{id:group.status==="resolved-reported"?group.propertyId:representativeSourceId,status:group.status,sourceRecordIds:group.sourceRecordIds,representativeSourceId}};
  });
  if(new Set(projected.flatMap(r=>r.canonicalProperty.sourceRecordIds)).size!==results.length)throw new Error("Identity projection lost source decisions");
  return projected.sort((a,b)=>compareCandidates(a,b,"best-match"));
}
