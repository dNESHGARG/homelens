import { createHash } from "node:crypto";
import type { SourcedRankingInput } from "./sourced-evidence.ts";
import type { ExtractionResult, ExtractedObservation } from "./evidence-extractor.ts";
import { sourceIdentity } from "./workspace-state.ts";
import { isMarketStatusClaim, marketValue, explicitPropertyScope, reportedPropertyClassification } from "./claim-semantics.ts";
import { dwellingContext } from "./dwelling-context.ts";
type Property = SourcedRankingInput["properties"][number];
type Identifier = {namespace:string; id:string};
type EventRef = {source:{publisher:string;recordId:string;observedAt:string;url?:string}; transactionConflict?:boolean; kind:"mls"|"publisher-event"; identifier:Identifier; sourceRecordId:string; evidenceId?:string; claimIndex?:number; explicitEventId?:string; transaction:"sale"|"rent"|"unknown"; effectiveDates:string[]};
type RecordIdentity = {
  sourceRecordId:string; addressKey:string|null; unit?:string; zip?:string; scopeKey:string|null; scope:"single-home"|"individual-unit"|"unknown";
  parcels:Identifier[]; coordinates?:{latitude:number;longitude:number}; events:EventRef[]; evidenceIds:string[]; diagnostics:string[];
};
const tuple=(...parts:unknown[])=>JSON.stringify(parts);
const hash=(kind:string, key:string)=>kind+":"+createHash("sha256").update(key).digest("hex");
const unique=<T>(items:T[])=>[...new Set(items)];
const canonical=(s:string)=>s.trim().toUpperCase().replace(/\s+/g," ");
const suffix: Record<string,string> = {STREET:"ST",AVENUE:"AVE",ROAD:"RD",DRIVE:"DR",COURT:"CT",LANE:"LN",PLACE:"PL",BOULEVARD:"BLVD",WAY:"WAY",TERRACE:"TER",CIRCLE:"CIR",HIGHWAY:"HWY",PARKWAY:"PKWY",TRAIL:"TRL",COVE:"CV",LOOP:"LOOP",CRESCENT:"CRES",ALLEY:"ALY",SQUARE:"SQ",PLAZA:"PLZ",WALK:"WALK",POINT:"PT"};
const directions:Record<string,string>={NORTH:"N",SOUTH:"S",EAST:"E",WEST:"W",NORTHEAST:"NE",NORTHWEST:"NW",SOUTHEAST:"SE",SOUTHWEST:"SW"};
// Remove locality only if it agrees with the explicit city/state; preserve unit
// labels and leading zeros. ZIP is a compatibility veto, not a grouping key.
export function addressIdentity(p:Pick<Property,"address"|"city"|"state">): {addressKey:string;unit?:string;zip?:string}|null {
  let address=canonical(p.address).replace(/,\s*/g," ").replace(/\s+/g," ");
  const city=canonical(p.city),state=canonical(p.state);
  if(!city||!state)return null;
  let zip:string|undefined;
  const locality=address.match(/ ([A-Z]{2})(?: (\d{5})(?:-\d{4})?)?$/);
  if(locality && locality[1]===state){
    const prefix=address.slice(0,locality.index);
    if(prefix.endsWith(" "+city)){address=prefix.slice(0,-city.length-1);zip=locality[2];}
  }
  // Explicit apartment/unit/# (including comma before unit) are equivalent;
  // other building/floor descriptors are not treated as residential unit IDs.
  let unit:string|undefined;
  const match=/\s*(?:\bAPT\.?\s*|\bUNIT\s+|#\s*)([A-Z0-9][A-Z0-9-]{0,30})$/.exec(address);
  if(match){unit=match[1];address=address.slice(0,match.index).trim();}
  const street=/^(\d+[A-Z]?(?:-\d+)?(?: 1\/2)?) ([A-Z0-9][A-Z0-9 .'-]{0,160}?) ([A-Z]+)\.?(?: ([NSEW]{1,2}|NORTH|SOUTH|EAST|WEST|NORTHEAST|NORTHWEST|SOUTHEAST|SOUTHWEST)\.?)?$/.exec(address);
  if(!street || /\b(?:APT|UNIT|SUITE|STE|FLOOR|FL|LOT|REAR|FRONT|BASEMENT|ADU)\b/.test(street[2]))return null;
  const ending=Object.hasOwn(suffix,street[3])?suffix[street[3]]:Object.values(suffix).includes(street[3])?street[3]:null;
  if(!ending)return null;
  const name=street[2].replace(/^([A-Z]+)\.? /, (whole,d)=>directions[d]?directions[d]+" ":/^[NSEW]{1,2}$/.test(d)?d+" ":whole);
  const post=street[4]?(directions[street[4]]??street[4]):"";
  return {addressKey:tuple(street[1],name,ending,post,city,state),unit,zip};
}
function values(o:ExtractedObservation[],key:string):string[] {
  return unique(o.filter(x=>x.key===key && typeof x.value==="string").map(x=>String(x.value)));
}
function idPair(o:ExtractedObservation[],namespace:string,id:string):Identifier|null {
  const ns=values(o,namespace), ids=values(o,id);
  return ns.length===1&&ids.length===1?{namespace:ns[0],id:ids[0]}:null;
}
function transaction(statuses:readonly unknown[]):"sale"|"rent"|"unknown" {
  const kinds=unique(statuses.flatMap(s=>marketValue(s)==="sale-reported"?["sale" as const]:marketValue(s)==="rental-reported"?["rent" as const]:[]));
  return kinds.length===1?kinds[0]:"unknown";
}
function parcelConflict(parcels:Identifier[]) {
  return parcels.some(p=>parcels.some(q=>p.namespace===q.namespace && p.id!==q.id));
}
function locationConflict(records:RecordIdentity[]) {
  const points=records.flatMap(r=>r.coordinates?[r.coordinates]:[]);
  const radians=(v:number)=>v*Math.PI/180;
  return points.some(a=>points.some(b=>{
    const h=Math.sin(radians(b.latitude-a.latitude)/2)**2+Math.cos(radians(a.latitude))*Math.cos(radians(b.latitude))*Math.sin(radians(b.longitude-a.longitude)/2)**2;
    return 2*6371000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))))>500;
  }));
}
function eventKey(ref:EventRef) {return tuple(ref.kind,ref.identifier.namespace,ref.identifier.id);}
function resolveRecord(p:Property, extraction:ExtractionResult[]):RecordIdentity {
  const sourceRecordId=sourceIdentity(p.source);
  const address=addressIdentity(p);
  const diagnostics:string[]=[];
  const linked=extraction.filter(e=>e.observations.length&&e.observations.every(o=>sourceIdentity(o.source)===sourceRecordId && (!o.source.url||o.source.url===p.source.url)));
  const scopes=unique([...(p.identity?.propertyScope?[p.identity.propertyScope]:[]),...(p.dossier?.claims??[]).flatMap(c=>c.qualifier==="reported"&&["propertytype","propertyscope","hometype"].includes(c.key.toLowerCase().replace(/[^a-z]/g,""))&&sourceIdentity(c.source)===sourceRecordId&&c.source.url===p.source.url?[explicitPropertyScope(c.value)].filter((v):v is string=>!!v):[]),...linked.flatMap(e=>values(e.observations,"propertyScope"))].filter(s=>s!=="unknown"));
  const units=unique([...(address?.unit?[address.unit]:[]),...(p.identity?.unitId?[canonical(p.identity.unitId)]:[]),...linked.flatMap(e=>values(e.observations,"unitId").map(canonical))]);
  const parcels:Identifier[] = [...(p.identity?.parcel?[p.identity.parcel]:[]),...linked.flatMap(e=>{const pair=idPair(e.observations,"parcelNamespace","parcelId");return pair?[pair]:[];})];
  const events:EventRef[]=[];
  if(p.identity?.mls)events.push({kind:"mls",identifier:p.identity.mls,source:p.source,sourceRecordId,
    transaction:transaction((p.dossier?.claims??[]).filter(c=>isMarketStatusClaim(c)&&c.qualifier==="reported").map(c=>c.value)),effectiveDates:[]});
  const unresolvedEventEvidenceIds:string[]=[];
  for(const e of linked){
    const o=e.observations;
    const statuses=values(o,"listingStatus");
    const conflictingTransaction=statuses.some(s=>marketValue(s)==="sale-reported")&&statuses.some(s=>marketValue(s)==="rental-reported");
    const dates=values(o,"effectiveDate");
    const mls=idPair(o,"mlsNamespace","mlsId");
    const ids=values(o,"listingEventId");
    if(conflictingTransaction || ids.length>1 || values(o,"mlsNamespace").length>1 || values(o,"mlsId").length>1){
      unresolvedEventEvidenceIds.push(e.evidenceId);continue;
    }
    if(mls) events.push({kind:"mls",identifier:mls,source:o[0].source,sourceRecordId,evidenceId:e.evidenceId,explicitEventId:ids[0],transaction:transaction(statuses),effectiveDates:dates});
    if(ids.length===1)events.push({kind:"publisher-event",identifier:{namespace:p.source.publisher,id:ids[0]},source:o[0].source,sourceRecordId,evidenceId:e.evidenceId,transaction:transaction(statuses),effectiveDates:dates});
    if((values(o,"mlsNamespace").length||values(o,"mlsId").length)&&!mls)unresolvedEventEvidenceIds.push(e.evidenceId);
    if((values(o,"parcelNamespace").length||values(o,"parcelId").length)&&!idPair(o,"parcelNamespace","parcelId"))diagnostics.push("incomplete-or-conflicting-parcel");
  }
  // Existing explicit listing event claims remain publisher-scoped, never
  // cross-publisher aliases of the same bare ID.
  for(const [claimIndex,c] of (p.dossier?.claims??[]).entries()){
    if(!c.listingEventId || c.qualifier==="unverified")continue;
    events.push({kind:"publisher-event",identifier:{namespace:c.source.publisher,id:c.listingEventId},source:c.source,sourceRecordId,claimIndex,
      transactionConflict:isMarketStatusClaim(c)&&marketValue(c.value)==="both-reported",transaction:isMarketStatusClaim(c)?transaction([c.value]):"unknown",effectiveDates:c.effectiveDate?[c.effectiveDate]:[]});
  }
  if(unresolvedEventEvidenceIds.length)diagnostics.push("ambiguous-or-incomplete-listing-event");
  if(!address)diagnostics.push("unsupported-address-shape");
  if(scopes.length>1 || units.length>1 || (scopes.includes("single-home")&&units.length))diagnostics.push("conflicting-property-scope-or-unit");
  if(parcelConflict(parcels))diagnostics.push("conflicting-parcel");
  const nonHomeScope=scopes.some(s=>s!=="single-home"&&s!=="individual-unit")||
    dwellingContext(p.dossier?.claims??[]).scope==="proposed-or-land-only"||
    linked.some(e=>values(e.observations,"dwellingScope").some(s=>["land","proposed-construction","combined-buildings"].includes(s)));
  if(nonHomeScope)diagnostics.push("non-single-dwelling-or-scope-ambiguous");
  const scope=nonHomeScope||scopes.length>1||units.length>1||(scopes.includes("single-home")&&units.length)?"unknown":
    units.length===1?"individual-unit":scopes.includes("single-home")?"single-home":"unknown";
  if(scope==="unknown"){
    diagnostics.push("unit-or-single-home-scope-not-established");
    // An explicitly reported but unresolved type (e.g., condo without unit ID)
    // is not equivalent to missing scope for a possible duplicate display pair.
    if(scopes.length||p.identity?.propertyScope||(p.dossier?.claims??[]).some(c=>
      sourceIdentity(c.source)===sourceRecordId&&c.source.url===p.source.url&&reportedPropertyClassification(c)!==undefined))
      diagnostics.push("reported-property-type-scope-unresolved");
  }
  const blocked=diagnostics.some(d=>d!=="ambiguous-or-incomplete-listing-event");
  const scopeKey=address&&scope!=="unknown"&&!blocked?tuple(address.addressKey,scope,units[0]??null):null;
  return {sourceRecordId,addressKey:address?.addressKey??null,unit:units.length===1?units[0]:undefined,zip:address?.zip,scopeKey,scope,parcels,coordinates:p.dossier?.coordinates,events,evidenceIds:linked.map(e=>e.evidenceId),diagnostics:unique(diagnostics)};
}
function buckets<T>(items:T[],key:(v:T)=>string|null) {
  const map=new Map<string,T[]>();
  for(const item of items){const k=key(item);if(k!==null){const group=map.get(k)??[];group.push(item);map.set(k,group);}}
  return map;
}
export function resolvePropertyIdentity(properties:Property[], extraction:ExtractionResult[]) {
  const records=properties.map(p=>resolveRecord(p,extraction));
  const byScope=buckets(records,r=>r.scopeKey);
  const groups:{propertyId:string;status:"resolved-reported"|"unresolved";scope:RecordIdentity["scope"];sourceRecordIds:string[];diagnostics:string[]}[]=[];
  const groupByRecord=new Map<string,string>();
  const add=(members:RecordIdentity[],key:string,resolved:boolean,diagnostics:string[]=[])=>{
    const propertyId=hash(resolved?"property":"unresolved-source",key);
    const sourceRecordIds=members.map(r=>r.sourceRecordId).sort();
    groups.push({propertyId,status:resolved?"resolved-reported":"unresolved",scope:resolved?members[0].scope:"unknown",sourceRecordIds,diagnostics:unique([...members.flatMap(r=>r.diagnostics),...diagnostics])});
    for(const id of sourceRecordIds)groupByRecord.set(id,propertyId);
  };
  // A contradictory parcel inside a compatible-address bucket blocks the
  // entire bucket, preventing a missing identifier from bridging conflicts.
  for(const [key,members] of byScope){
    const conflicts=[...(unique(members.flatMap(r=>r.zip?[r.zip]:[])).length>1?["cross-source-postal-conflict"]:[]),...(parcelConflict(members.flatMap(r=>r.parcels))?["cross-source-parcel-conflict"]:[]),...(locationConflict(members)?["cross-source-location-conflict"]:[])];
    if(conflicts.length)for(const r of members)add([r],r.sourceRecordId,false,conflicts);
    else add(members,key,true);
  }
  for(const r of records)if(!groupByRecord.has(r.sourceRecordId))add([r],r.sourceRecordId,false);
  const possibleLinks=[...buckets(records,r=>r.addressKey).values()].flatMap(members=>
    members.flatMap((a,i)=>members.slice(i+1).flatMap(b=>{
      if(groupByRecord.get(a.sourceRecordId)===groupByRecord.get(b.sourceRecordId))return [];
      if(a.unit&&b.unit&&a.unit!==b.unit||a.zip&&b.zip&&a.zip!==b.zip||parcelConflict([...a.parcels,...b.parcels])||locationConflict([a,b]))return [];
      if(a.scope!=="unknown"&&b.scope!=="unknown"&&a.scope!==b.scope)return [];
      const unresolved=[a,b].some(r=>groups.find(g=>g.propertyId===groupByRecord.get(r.sourceRecordId))?.status==="unresolved");
      return unresolved?[{reason:"same-base-address-unresolved-scope-or-conflict",sourceRecordIds:[a.sourceRecordId,b.sourceRecordId].sort()}]:[];
    })));
  const listings:{listingEventId:string;propertyId:string;status:"resolved-reported"|"unresolved";references:EventRef[];diagnostics:string[]}[]=[];
  const listingConflicts:{kind:string;identifier:Identifier;sourceRecordIds:string[];reason:string}[]=[];
  for(const [key,refs] of buckets(records.flatMap(r=>r.events),eventKey)){
    const propertyIds=unique(refs.map(r=>groupByRecord.get(r.sourceRecordId)!));
    const transactions=unique(refs.map(r=>r.transaction).filter(t=>t!=="unknown"));
    const explicitEvents=unique(refs.flatMap(r=>r.explicitEventId?[r.explicitEventId]:[]));
    const transactionConflict=transactions.length>1||refs.some(r=>r.transactionConflict);
    const resolved=propertyIds.length===1&&!transactionConflict&&explicitEvents.length<=1&&groups.find(g=>g.propertyId===propertyIds[0])?.status==="resolved-reported";
    if(resolved)listings.push({listingEventId:hash("event",tuple(key,propertyIds[0])),propertyId:propertyIds[0],status:"resolved-reported",references:refs,diagnostics:[]});
    else {
      const reason=propertyIds.length>1?"incompatible-or-unresolved-property":transactionConflict?"conflicting-transaction":explicitEvents.length>1?"conflicting-explicit-event-identifiers":"unresolved-property";
      listingConflicts.push({kind:refs[0].kind,identifier:refs[0].identifier,sourceRecordIds:unique(refs.map(r=>r.sourceRecordId)).sort(),reason});
      for(const ref of refs)listings.push({listingEventId:hash("unresolved-event",tuple(key,ref.sourceRecordId,ref.evidenceId??null,ref.claimIndex??null)),propertyId:groupByRecord.get(ref.sourceRecordId)!,status:"unresolved",references:[ref],diagnostics:[reason]});
    }
  }
  const linkedEvidence=new Set(records.flatMap(r=>r.evidenceIds));
  return {version:"1",sourceRecordCount:records.length,resolvedGroupCount:groups.filter(g=>g.status==="resolved-reported").length,
    unresolvedRecordCount:groups.filter(g=>g.status==="unresolved").length,duplicateSourceRecordCount:groups.filter(g=>g.status==="resolved-reported").reduce((n,g)=>n+g.sourceRecordIds.length-1,0),uniqueHomeCount:null,rankingEffect:"none",
    groups:groups.sort((a,b)=>a.propertyId.localeCompare(b.propertyId)),listingEvents:listings.sort((a,b)=>a.listingEventId.localeCompare(b.listingEventId)),
    possibleLinks,listingConflicts,records:records.map(({sourceRecordId,scope,evidenceIds,diagnostics})=>({sourceRecordId,propertyId:groupByRecord.get(sourceRecordId),scope,evidenceIds,diagnostics})),
    unlinkedEvidenceIds:extraction.filter(e=>!linkedEvidence.has(e.evidenceId)).map(e=>e.evidenceId)};
}
