import { compareCandidates, decisionIdentity, type Candidate } from "./decision-view.ts";
import type { resolvePropertyIdentity } from "./property-identity.ts";
type Identity = ReturnType<typeof resolvePropertyIdentity>;
/** One representative per established identity or narrowly associated unresolved records. Do not splice
 * facts, prices or inactive status from other listings into the selected record.
 * All member decisions and event observations remain available separately. */
export function canonicalPropertyResults<T extends Candidate>(results: readonly T[], identity: Identity, supplementalIds: ReadonlySet<string> = new Set()) {
  const byId=new Map(results.map(r=>[decisionIdentity(r),r]));
  const rank=(r:T)=>r.opportunity.actionable?0:r.opportunity.status==="conflicting"?1:r.opportunity.status==="unknown"||r.opportunity.status==="active-reported"?2:r.opportunity.status==="pending"?3:r.opportunity.status==="sold"||r.opportunity.status==="off-market"?4:5;
  // A missing scope on a second publisher must not make the same apparent
  // listing appear twice. This is a presentation association ONLY: it does not
  // change physical identity, evidence reconciliation or source decisions.
  // Require an isolated exact-address pair, one explicit single-home record,
  // no contradictory identity evidence, and identical known listing totals,
  // transaction and asking amount, or strictly outdoor-only supplementary
  // evidence without independent market claims. Ambiguous units and incomplete or conflicting multi-source components stay apart.
  const byRecord=new Map(identity.groups.flatMap(g=>g.sourceRecordIds.map(id=>[id,g] as const)));
  const associated=new Map<string,string[]>();
  const omitted=new Set<string>();
  const supplemental=new Set<string>();
  const degree=new Map<string,number>();
  for(const link of identity.possibleLinks)for(const id of link.sourceRecordIds)degree.set(id,(degree.get(id)??0)+1);
  for(const link of identity.possibleLinks){
    const [a,b]=link.sourceRecordIds;
    if(!a||!b||link.sourceRecordIds.length!==2||degree.get(a)!==1||degree.get(b)!==1)continue;
    const ga=byRecord.get(a),gb=byRecord.get(b);
    if(!ga||!gb||ga.sourceRecordIds.length!==1||gb.sourceRecordIds.length!==1)continue;
    const known=ga.status==="resolved-reported"?ga:gb,unknown=known===ga?gb:ga;
    if(known.status!=="resolved-reported"||known.scope!=="single-home"||known.diagnostics.length||
      unknown.status!=="unresolved"||unknown.diagnostics.length!==1||unknown.diagnostics[0]!=="unit-or-single-home-scope-not-established")continue;
    const x=byId.get(a)!,y=byId.get(b)!;
    if(!x||!y||x.decision.property.provider.trim().toLowerCase()===y.decision.property.provider.trim().toLowerCase()||
      x.reconciliationGuard?.reasons.length||y.reconciliationGuard?.reasons.length)continue;
    const primary=byId.get(known.sourceRecordIds[0])!, extra=byId.get(unknown.sourceRecordIds[0])!;
    if(supplementalIds.has(unknown.sourceRecordIds[0])&&primary.opportunity.actionable&&
      ["sale-reported","rental-reported"].includes(primary.opportunity.status)&&extra.opportunity.status==="unknown"&&!extra.opportunity.actionable){
      associated.set(known.propertyId,[unknown.sourceRecordIds[0]]);
      omitted.add(unknown.propertyId);
      supplemental.add(known.propertyId);
      continue;
    }
    if(!x.opportunity.actionable||!y.opportunity.actionable||x.opportunity.status!==y.opportunity.status||
      !["sale-reported","rental-reported"].includes(x.opportunity.status)||
      x.askingPrice.status!=="resolved"||y.askingPrice.status!=="resolved"||
      x.askingPrice.amount==null||x.askingPrice.amount!==y.askingPrice.amount||
      x.askingPrice.currency==null||x.askingPrice.currency!==y.askingPrice.currency)continue;
    if(!(["bedrooms","bathrooms","squareFeet"] as const).every(field=>
      typeof x.listingTotals?.[field]==="number"&&x.listingTotals[field]!>0&&x.listingTotals[field]===y.listingTotals?.[field]))continue;
    if(x.decision.criteria.some(c=>c.status==="conflicting"||y.decision.criteria.some(d=>d.criterion.id===c.criterion.id&&
      (d.status==="conflicting"||c.status==="verified"&&d.status==="contradicted"||c.status==="contradicted"&&d.status==="verified"))))continue;
    associated.set(known.propertyId,[unknown.sourceRecordIds[0]]);
    omitted.add(unknown.propertyId);
  }
  // For a multi-provider listing, allow more than two corroborating records
  // on one card only when a single established single-home group anchors the
  // entire component and all reported listing totals/price/transaction agree.
  // An unknown unit, conflicting group or incomplete bridge cannot merge homes.
  const adjacency=new Map<string,Set<string>>();
  for(const {sourceRecordIds:[a,b]} of identity.possibleLinks){
    if(!a||!b)continue;
    if(!adjacency.has(a))adjacency.set(a,new Set());
    if(!adjacency.has(b))adjacency.set(b,new Set());
    adjacency.get(a)!.add(b);adjacency.get(b)!.add(a);
  }
  const visited=new Set<string>();
  for(const root of adjacency.keys()){
    if(visited.has(root))continue;
    const component:string[]=[],queue=[root];visited.add(root);
    for(let i=0;i<queue.length;i++){
      const id=queue[i];component.push(id);
      for(const neighbor of adjacency.get(id)??[])if(!visited.has(neighbor)){visited.add(neighbor);queue.push(neighbor);}
    }
    if(component.length<3)continue;
    const groups=[...new Set(component.map(id=>byRecord.get(id)!))];
    const known=groups.filter(g=>g.status==="resolved-reported");
    if(known.length!==1||known[0].scope!=="single-home"||known[0].diagnostics.length||associated.has(known[0].propertyId))continue;
    const anchor=known[0],others=groups.filter(g=>g!==anchor);
    if(!others.length||others.some(g=>g.status!=="unresolved"||g.sourceRecordIds.length!==1||
      g.diagnostics.length!==1||g.diagnostics[0]!=="unit-or-single-home-scope-not-established"))continue;
    const ids=groups.flatMap(g=>g.sourceRecordIds);
    // Require every cross-group pair to be address-compatible, not just a chain.
    if(ids.some(a=>ids.some(b=>a!==b&&byRecord.get(a)!==byRecord.get(b)&&!adjacency.get(a)?.has(b))))continue;
    const members=ids.map(id=>byId.get(id)!);
    if(members.some(m=>!m)||new Set(members.map(m=>m.decision.property.provider.trim().toLowerCase())).size!==members.length)continue;
    const first=members[0];
    if(!first.opportunity.actionable||!["sale-reported","rental-reported"].includes(first.opportunity.status)||
      first.askingPrice.status!=="resolved"||first.askingPrice.amount==null||first.askingPrice.currency==null)continue;
    if(members.some(m=>m.reconciliationGuard?.reasons.length||!m.opportunity.actionable||m.opportunity.status!==first.opportunity.status||
      m.askingPrice.status!=="resolved"||m.askingPrice.amount!==first.askingPrice.amount||m.askingPrice.currency!==first.askingPrice.currency||
      !(["bedrooms","bathrooms","squareFeet"] as const).every(field=>typeof first.listingTotals?.[field]==="number"&&first.listingTotals[field]!>0&&first.listingTotals[field]===m.listingTotals?.[field])))continue;
    if(members.some(x=>x.decision.criteria.some(c=>c.status==="conflicting"||members.some(y=>y.decision.criteria.some(d=>d.criterion.id===c.criterion.id&&
      (d.status==="conflicting"||c.status==="verified"&&d.status==="contradicted"||c.status==="contradicted"&&d.status==="verified"))))))continue;
    associated.set(anchor.propertyId,others.flatMap(g=>g.sourceRecordIds));
    for(const group of others)omitted.add(group.propertyId);
  }
  const projected=identity.groups.filter(group=>!omitted.has(group.propertyId)).map(group=>{
    const secondary=associated.get(group.propertyId);
    const sourceRecordIds=secondary?[...group.sourceRecordIds,...secondary].sort():group.sourceRecordIds;
    const members=sourceRecordIds.map(id=>byId.get(id));
    if(members.some(m=>!m)||!members.length)throw new Error("Identity projection missing source decision");
    const representative=(members as T[]).sort((a,b)=>rank(a)-rank(b)||compareCandidates(a,b,"best-match"))[0];
    const representativeSourceId=decisionIdentity(representative);
    return {...representative,canonicalProperty:{id:group.status==="resolved-reported"?group.propertyId:representativeSourceId,status:secondary?"unresolved" as const:group.status,sourceRecordIds,representativeSourceId,...(secondary?{possibleDuplicate:true as const}:{}),...(supplemental.has(group.propertyId)?{supplementalEvidence:true as const}:{})}};
  });
  if(projected.flatMap(r=>r.canonicalProperty.sourceRecordIds).length!==results.length||new Set(projected.flatMap(r=>r.canonicalProperty.sourceRecordIds)).size!==results.length)throw new Error("Identity projection lost source decisions");
  return projected.sort((a,b)=>compareCandidates(a,b,"best-match"));
}
