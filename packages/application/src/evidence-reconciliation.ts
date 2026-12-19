import { assessmentKey, sameAssessmentRecord } from "./qualitative-assessment.ts";
import { validPropertyNumber } from "../../data/src/property-quality.ts";
import { bathroomBreakdown } from "./bathroom-counts.ts";
import { reportedPriceAmount, usAskingCurrency } from "./asking-price.ts";
import { claimSemantic, featureKey, isMarketStatusClaim, isUnknownMarketStatusKey, marketValue, reportedPatio, reportedFeatureKey, isViewClaim, viewAssertions, simpleFeatureCriterion, simpleViewCriterion } from "./claim-semantics.ts";
import type { SourcedRankingInput } from "./sourced-evidence.ts";
import type { ExtractionResult, ExtractedObservation } from "./evidence-extractor.ts";
import type { resolvePropertyIdentity } from "./property-identity.ts";
import { sourceIdentity } from "./workspace-state.ts";
type Identity = ReturnType<typeof resolvePropertyIdentity>;
type Property = SourcedRankingInput["properties"][number];
type Source = ExtractedObservation["source"];
type Value = string|number|boolean;
type Qualifier = "reported"|"historical"|"conflicting"|"unverified";
type Observation = {id:string;sourceRecordId:string;source:Source;key:string;value:Value;unit?:string;scope?:string;qualifier:Qualifier;
  listingEventId?:string;effectiveDate?:string;statusDiagnostic?:"unrecognized-key"|"explicit-conflict";locator:{kind:"structured-field";field:string}|{kind:"claim";index:number}|{kind:"raw";evidenceId:string;locator:ExtractedObservation["locator"]}};
type Resolution = {status:"consistent-reported"|"unknown"|"conflicting";value:Value|null;reason:string;observationIds:string[];supersededIds:string[]};
export type ThresholdReport = {value:number;source:Source};
export type ReconciliationGuard = {thresholdReports?:Record<string,ThresholdReport[]>;marketBlock:"conflicting"|"unknown"|null;physicalFields:string[];priceBlocked:boolean;priceBlockStatus:"unknown"|"conflicting"|null;reasons:string[]};
const uniq=<T>(a:T[])=>[...new Set(a)];
const tuple=(...a:unknown[])=>JSON.stringify(a);
const comparableDate=(o:Observation,reviewedAt:string)=>!!o.effectiveDate&&/^\d{4}-\d{2}-\d{2}$/.test(o.effectiveDate)&&
  Number.isFinite(Date.parse(o.effectiveDate))&&o.effectiveDate<=o.source.observedAt.slice(0,10)&&o.effectiveDate<=reviewedAt.slice(0,10);
const active=(v:unknown)=>v==="sale-reported"||v==="rental-reported"||v==="both-reported";
const terminal=(v:unknown)=>v==="sold"||v==="off-market";
const statusNorm=(o:Observation)=>o.statusDiagnostic==="unrecognized-key"?null:marketValue(o.value);
const live=(o:Observation)=>o.qualifier==="reported"||o.qualifier==="conflicting";
const base=(o:Observation[])=>({observationIds:o.map(v=>v.id),supersededIds:[] as string[]});
const unresolved=(obs:Observation[],reason:string,status:"unknown"|"conflicting"="unknown"):Resolution=>({...base(obs),status,value:null,reason});
function statusResolution(obs:Observation[],eventId:string|undefined,reviewedAt:string):Resolution {
  const current=obs.filter(live);
  if(!current.length)return unresolved(obs,"no-current-status-report");
  if(current.some(o=>o.qualifier==="conflicting"||o.statusDiagnostic==="explicit-conflict"))return unresolved(obs,"explicit-conflicting-status","conflicting");
  const norm=statusNorm;
  const recognized=current.filter(o=>norm(o)!==null&&norm(o)!=="unknown"&&norm(o)!=="active-reported");
  const distinct=uniq(recognized.map(norm));
  if(recognized.length!==current.length)return unresolved(obs,"unrecognized-or-transaction-unconfirmed-status",distinct.length>1?"conflicting":"unknown");
  if(distinct.length===1)return {...base(obs),status:"consistent-reported",value:distinct[0],reason:"consistent-current-reports"};
  // Only a shared resolved event with complete reported date precision can
  // supersede. A terminal-to-active transition is not inferred to be a relist.
  if(!eventId||!current.every(o=>comparableDate(o,reviewedAt)))return unresolved(obs,"conflicting-status-without-comparable-event-and-dates","conflicting");
  const dates=uniq(current.map(o=>o.effectiveDate!)).sort();
  const timeline=dates.map(d=>uniq(current.filter(o=>o.effectiveDate===d).map(norm)));
  if(timeline.some(s=>s.length!==1))return unresolved(obs,"conflicting-status-on-same-effective-date","conflicting");
  const allowed=(a:unknown,b:unknown)=>a===b||
    (active(a)&&(b==="pending"||b==="sold"||b==="off-market"))||
    (a==="pending"&&(b==="sold"||b==="off-market"));
  if(timeline.some((s,i)=>i>0&&!allowed(timeline[i-1][0],s[0]))||
    uniq(timeline.flat().filter(active)).length>1)return unresolved(obs,"inconsistent-event-timeline","conflicting");
  const latest=dates.at(-1)!;
  return {...base(obs),status:"consistent-reported",value:timeline.at(-1)![0],reason:"later-compatible-effective-date-same-event",
    supersededIds:current.filter(o=>o.effectiveDate!==latest).map(o=>o.id)};
}
function priceCandidates(obs:Observation[]) {
  const reports=obs.filter(live);
  return reports.filter(o=>!(o.qualifier==="reported"&&!o.unit&&reports.some(r=>r.qualifier==="reported"&&r.unit&&/^[A-Z]{3}$/.test(r.unit)&&r.value===o.value&&
    r.sourceRecordId===o.sourceRecordId&&r.source.publisher===o.source.publisher&&r.source.recordId===o.source.recordId&&r.source.url===o.source.url&&
    r.source.observedAt===o.source.observedAt&&r.effectiveDate===o.effectiveDate&&r.listingEventId===o.listingEventId)));
}
function priceResolution(obs:Observation[],eventId:string|undefined,reviewedAt:string):Resolution {
  const current=priceCandidates(obs);
  if(!current.length)return unresolved(obs,"no-current-price-report");
  if(current.some(o=>o.qualifier==="conflicting"))return unresolved(obs,"explicit-conflicting-price","conflicting");
  const currency=uniq(current.map(o=>o.unit??"unknown"));
  if(currency.length>1)return unresolved(obs,"different-or-missing-currencies",currency.filter(v=>v!=="unknown").length>1?"conflicting":"unknown");
  if(current.some(o=>typeof o.value!=="number"||o.value<=0||!Number.isFinite(o.value)||!o.unit||!/^[A-Z]{3}$/.test(o.unit)))
    return unresolved(obs,"amount-or-currency-not-comparable");
  if(current.some(o=>o.effectiveDate&&(!comparableDate(o,reviewedAt))))return unresolved(obs,"invalid-or-imprecise-price-effective-date");
  if(uniq(current.map(o=>o.value)).length===1)return {...base(obs),status:"consistent-reported",value:current[0].value,reason:"consistent-price-and-currency"};
  if(!eventId||!current.every(o=>comparableDate(o,reviewedAt)))return unresolved(obs,"different-amounts-without-comparable-event-and-dates","conflicting");
  const dates=uniq(current.map(o=>o.effectiveDate!)).sort();
  if(dates.some(d=>uniq(current.filter(o=>o.effectiveDate===d).map(o=>o.value)).length!==1))return unresolved(obs,"different-amounts-on-same-effective-date","conflicting");
  const latest=dates.at(-1)!;
  return {...base(obs),status:"consistent-reported",value:current.find(o=>o.effectiveDate===latest)!.value,reason:"later-effective-date-same-event-and-currency",supersededIds:current.filter(o=>o.effectiveDate!==latest).map(o=>o.id)};
}
const physicalKeys=new Set(["bedrooms","statedBathrooms","fullBathrooms","halfBathrooms","partialBathrooms","livingArea","garageSpaces","combinedBedrooms","combinedBathrooms","combinedArea"]);
const keyMap:Record<string,string>={bathrooms:"statedBathrooms",squareFeet:"livingArea"};
const fieldFor=(key:string)=>key==="livingArea"?"squareFeet":key==="statedBathrooms"||key==="fullBathrooms"||key==="halfBathrooms"||key==="partialBathrooms"?"bathrooms":key;
function observations(properties:Property[], extraction:ExtractionResult[],identity:Identity):Observation[]{
  const out:Observation[]=[];
  // An explicit MLS link and publisher event in the very same envelope can
  // establish an alias, but only when both event identities resolve uniquely.
  const eventRefs=identity.listingEvents.filter(e=>e.status==="resolved-reported");
  const rawCandidates=new Map<string,typeof eventRefs>();
  for(const event of eventRefs)for(const r of event.references){
    if(r.evidenceId){const list=rawCandidates.get(r.evidenceId)??[];if(!list.includes(event))list.push(event);rawCandidates.set(r.evidenceId,list);}
  }
  const aliases=new Map<string,Set<string>>();
  for(const list of rawCandidates.values()){
    const mls=list.filter(e=>e.references[0].kind==="mls");
    const local=list.filter(e=>e.references[0].kind==="publisher-event");
    if(mls.length===1&&local.length===1){const set=aliases.get(local[0].listingEventId)??new Set<string>();set.add(mls[0].listingEventId);aliases.set(local[0].listingEventId,set);}
  }
  const canonicalEvent=(id:string)=>aliases.get(id)?.size===1?[...aliases.get(id)!][0]:id;
  const selectedEvent=(list:typeof eventRefs)=>{const ids=uniq(list.map(e=>canonicalEvent(e.listingEventId)));return ids.length===1?ids[0]:undefined;};
  const extractionById=new Map(extraction.map(e=>[e.evidenceId,e]));
  for(const p of properties){
    const sourceRecordId=sourceIdentity(p.source);
    const record=identity.records.find(r=>r.sourceRecordId===sourceRecordId)!;
    const add=(o:Omit<Observation,"id"|"sourceRecordId">)=>out.push({...o,sourceRecordId,id:tuple(sourceRecordId,o.locator,o.key)});
    for(const field of ["bedrooms","bathrooms","squareFeet","garageSpaces"] as const){
      if(p[field]!==undefined)add({key:keyMap[field]??field,value:p[field]!,unit:field==="squareFeet"?"sqft":"count",scope:"primary-dwelling",qualifier:"reported",source:p.source,locator:{kind:"structured-field",field}});
    }
    if(p.viewClaim)for(const v of viewAssertions(p.viewClaim))add({key:"feature:view:"+v.key,value:v.value,qualifier:v.conflicting?"conflicting":"reported",scope:"primary-dwelling",source:p.source,locator:{kind:"structured-field",field:"viewClaim"}});
    (p.dossier?.claims??[]).forEach((claim,index)=>{
      if(claim.assessment){
        if(sameAssessmentRecord(claim.source,p.source)&&(claim.assessment.polarity!=="unknown"||claim.qualifier==="conflicting")){
          const observation={value:claim.assessment.polarity==="unknown"?"unknown":claim.assessment.polarity==="supports",
            qualifier:claim.qualifier,scope:"primary-dwelling",source:claim.source,locator:{kind:"claim" as const,index}};
          add({key:"feature:"+assessmentKey(claim.assessment),...observation});
          // Compare exact simple legacy assertions only for conflict detection.
          // Never translate a compound assessment into independent features.
          const feature=simpleFeatureCriterion({...claim.assessment,id:claim.assessment.criterionId}),view=simpleViewCriterion(claim.assessment);
          if(feature||view)add({key:"feature:"+(feature??"view:"+view),...observation});
        }
        return;
      }
      let key=claimSemantic(claim)??"";
      const sameRecord=sourceIdentity(claim.source)===sourceRecordId&&claim.source.url===p.source.url&&claim.source.observedAt===p.source.observedAt;
      if(sameRecord&&isViewClaim(claim))for(const v of viewAssertions(claim.value,claim.sourceText))add({key:"feature:view:"+v.key,value:v.value,qualifier:claim.qualifier==="reported"&&v.conflicting?"conflicting":claim.qualifier,scope:"primary-dwelling",source:claim.source,locator:{kind:"claim",index}});
      const feature=reportedFeatureKey(claim,sameRecord);
      if(isMarketStatusClaim(claim)||isUnknownMarketStatusKey(claim))key="listingStatus";
      else if(feature&&(typeof claim.value==="boolean"||feature==="patio"&&reportedPatio(claim.value)!==undefined))key="feature:"+feature;
      else if(claim.category==="physical"&&["fullbathrooms","halfbathrooms","partialbathrooms"].includes(claim.key.toLowerCase().replace(/[^a-z]/g,"")))key=({fullbathrooms:"fullBathrooms",halfbathrooms:"halfBathrooms",partialbathrooms:"partialBathrooms"} as Record<string,string>)[claim.key.toLowerCase().replace(/[^a-z]/g,"")];
      key=keyMap[key]??key;
      if(!physicalKeys.has(key)&&!key.startsWith("feature:")&&!["listingStatus","askingPrice","monthlyRent"].includes(key))return;
      const resolvedEventId=selectedEvent(eventRefs.filter(e=>e.references.some(r=>r.sourceRecordId===sourceRecordId&&r.claimIndex===index)));
      // A single record can explicitly identify its own publisher event even
      // when physical identity is unestablished. Never link it across records.
      const localEvent=claim.listingEventId&&identity.listingEvents.some(e=>e.status==="unresolved"&&e.diagnostics.length===1&&e.diagnostics[0]==="unresolved-property"&&
        e.references.some(r=>r.sourceRecordId===sourceRecordId&&r.claimIndex===index))?tuple("source-local-event",sourceRecordId,claim.source.publisher,claim.listingEventId):undefined;
      const eventId=resolvedEventId??localEvent;
      let unit=(key==="askingPrice"?usAskingCurrency(claim):claim.units)?.trim().toUpperCase();
      if(key==="livingArea"||key==="combinedArea")unit=unit&&/^(SQ FT|SQFT|FT2|FT²|SQUARE FEET)$/.test(unit)?"sqft":unit&&/^(SQ M|SQM|M2|M²|SQUARE METERS)$/.test(unit)?"sqm":unit;
      else if(physicalKeys.has(key))unit=unit===undefined||/^(COUNT|BEDS|BEDROOMS|BATHS|BATHROOMS|SPACES)$/.test(unit)?"count":unit;
      add({key,value:key==="askingPrice"||key==="monthlyRent"?reportedPriceAmount(claim.value,unit)??claim.value:key==="feature:patio"?reportedPatio(claim.value)??claim.value:claim.value,unit,scope:physicalKeys.has(key)||key.startsWith("feature:")?key.startsWith("combined")?"combined-buildings":"primary-dwelling":undefined,
        qualifier:claim.qualifier,source:claim.source,listingEventId:eventId,effectiveDate:claim.effectiveDate,statusDiagnostic:isUnknownMarketStatusKey(claim)?"unrecognized-key":claimSemantic(claim)==="statusConflict"?"explicit-conflict":undefined,locator:{kind:"claim",index}});
    });
    for(const evidenceId of record.evidenceIds){
      const e=extractionById.get(evidenceId);if(!e)continue;
      const values=(key:string)=>uniq(e.observations.filter(o=>o.key===key).map(o=>o.value));
      const dates=values("effectiveDate"),currencies=values("currency"),scopes=values("dwellingScope");
      const eventId=selectedEvent(rawCandidates.get(evidenceId)??[]);
      e.observations.forEach(o=>{
        let key=o.key;
        if(key==="patio")key="feature:patio";
        if(!physicalKeys.has(key)&&!key.startsWith("feature:")&&!["listingStatus","askingPrice","monthlyRent"].includes(key))return;
        add({key,value:o.value,unit:key==="askingPrice"||key==="monthlyRent"?currencies.length===1?String(currencies[0]):key==="askingPrice"&&!currencies.length?usAskingCurrency({value:o.value}):undefined:o.unit,
          scope:physicalKeys.has(key)||key.startsWith("feature:")?o.scope&&o.scope!=="unspecified"?o.scope:scopes.length===1?String(scopes[0]):"unspecified":undefined,
          qualifier:o.qualifier,source:o.source,listingEventId:eventId,effectiveDate:dates.length===1?String(dates[0]):undefined,locator:{kind:"raw",evidenceId,locator:o.locator}});
      });
    }
  }
  return out;
}
function physicalResolution(obs:Observation[]){
  const current=obs.filter(live);
  // Explicit combined/land facts are kept separate, not used against the main dwelling.
  const buckets=new Map<string,Observation[]>();
  for(const o of current){
    const key=tuple(o.key,o.scope??"unspecified",o.unit??"unknown");const list=buckets.get(key)??[];list.push(o);buckets.set(key,list);
  }
  const facts=[...buckets.values()].map(v=>({key:v[0].key,scope:v[0].scope??"unspecified",unit:v[0].unit??null,...(
    v.some(o=>o.qualifier==="conflicting")||uniq(v.map(o=>o.value)).length>1?unresolved(v,"different-source-reported-values","conflicting"):
      physicalKeys.has(v[0].key)&&v.some(o=>typeof o.value!=="number"||o.value<0||v[0].key==="livingArea"&&(!["sqft","sqm"].includes(o.unit??"")||o.value===0))?unresolved(v,"invalid-or-incomparable-physical-value"):
      {...base(v),status:"consistent-reported" as const,value:v[0].value,reason:"consistent-reported-value-within-unit-and-scope"})}));
  const primary=facts.filter(f=>!f.key.startsWith("combined")&&!["combined-buildings","land","proposed-construction"].includes(f.scope));
  const conflicts=uniq(primary.filter(f=>f.status==="conflicting").map(f=>fieldFor(f.key)));
  for(const key of uniq(primary.map(f=>f.key))){
    const reports=primary.filter(f=>f.key===key);
    // Unknown scope/units are not silently equated; incompatible values
    // conservatively veto fit but never create a combined numeric estimate.
    if(reports.length>1&&(uniq(reports.map(f=>f.unit)).length>1||uniq(reports.map(f=>f.value)).length>1))conflicts.push(fieldFor(key));
  }
  // Validate reported breakdown per exact source/time and compatible dwelling
  // scope. Never add full counts from one publisher to partial counts of another.
  const bathObs=current.filter(o=>["statedBathrooms","fullBathrooms","halfBathrooms","partialBathrooms"].includes(o.key)&&
    !["combined-buildings","land","proposed-construction"].includes(o.scope??"")&&o.unit==="count");
  const bySource=new Map<string,Observation[]>();
  for(const o of bathObs){const k=tuple(sourceIdentity(o.source),o.source.url,o.source.observedAt);const v=bySource.get(k)??[];v.push(o);bySource.set(k,v);}
  const bathroomBreakdowns=[...bySource.values()].map(v=>{
    const vals=(key:string)=>v.filter(o=>o.key===key).map(o=>o.value);
    return {source:v[0].source,observationIds:v.map(o=>o.id),...bathroomBreakdown(vals("fullBathrooms"),vals("halfBathrooms"),vals("partialBathrooms"),vals("statedBathrooms"))};
  });
  if(bathroomBreakdowns.some(b=>b.conflict))conflicts.push("bathrooms");
  return {facts,bathroomBreakdowns,conflictingFields:uniq(conflicts)};
}
export function reconcileEvidence(input:SourcedRankingInput, extraction:ExtractionResult[], identity:Identity){
  const ledger=observations(input.properties,extraction,identity);
  const guards=new Map<string,ReconciliationGuard>(identity.records.map(r=>[r.sourceRecordId,{marketBlock:null,physicalFields:[],priceBlocked:false,priceBlockStatus:null,reasons:[]}]));
  const mark=(ids:string[],reason:string,market?:"conflicting"|"unknown",physical:string[]=[],price:false|"unknown"|"conflicting"=false)=>{
    for(const id of ids){const g=guards.get(id);if(!g)continue;
      if(market&&(g.marketBlock!=="conflicting"||market==="conflicting"))g.marketBlock=market;
      g.physicalFields=uniq([...g.physicalFields,...physical]);if(price){g.priceBlocked=true;if(g.priceBlockStatus!=="conflicting")g.priceBlockStatus=price;}g.reasons=uniq([...g.reasons,reason]);}
  };
  const groups=identity.groups.map(group=>{
    const ids=group.sourceRecordIds,obs=ledger.filter(o=>ids.includes(o.sourceRecordId));
    const statuses=obs.filter(o=>o.key==="listingStatus");
    const eventIds=uniq(obs.flatMap(o=>o.listingEventId?[o.listingEventId]:[]));
    const events=eventIds.map(listingEventId=>{
      const scoped=obs.filter(o=>o.listingEventId===listingEventId);
      return {listingEventId,status:statusResolution(scoped.filter(o=>o.key==="listingStatus"),listingEventId,input.reviewedAt),
        askingPrice:priceResolution(scoped.filter(o=>o.key==="askingPrice"),listingEventId,input.reviewedAt),
        monthlyRent:priceResolution(scoped.filter(o=>o.key==="monthlyRent"),listingEventId,input.reviewedAt)};
    });
    const unassigned=statusResolution(statuses.filter(o=>!o.listingEventId),undefined,input.reviewedAt);
    // Dated terminal reports belonging to a distinct resolved event can be
    // historical relative to a later active event, never by observedAt alone.
    const activeEvents=events.filter(e=>e.status.status==="consistent-reported"&&active(e.status.value));
    const historicalEventIds=events.filter(e=>{
      if(!activeEvents.length||activeEvents.some(a=>a.listingEventId===e.listingEventId))return false;
      const reports=statuses.filter(o=>o.listingEventId===e.listingEventId&&o.qualifier!=="unverified");
      if(!reports.length||!reports.every(o=>comparableDate(o,input.reviewedAt))||
        !(e.status.status==="consistent-reported"&&terminal(e.status.value)||reports.every(o=>o.qualifier==="historical"&&terminal(statusNorm(o)))))return false;
      const latest=reports.map(o=>o.effectiveDate!).sort().at(-1)!;
      return activeEvents.every(a=>{
        const current=statuses.filter(o=>o.listingEventId===a.listingEventId&&live(o));
        return current.length&&current.every(o=>comparableDate(o,input.reviewedAt)&&o.effectiveDate!>latest);
      });
    }).map(e=>e.listingEventId);
    const relevant=statuses.filter(o=>!o.listingEventId||!historicalEventIds.includes(o.listingEventId));
    // Superseded dated observations retained, not considered current.
    const superseded=new Set(events.flatMap(e=>e.status.supersededIds));
    const statusCandidates=relevant.filter(o=>!superseded.has(o.id)&&o.qualifier!=="unverified");
    const knownCurrent=statusCandidates.filter(live);
    const normalized=uniq(knownCurrent.map(statusNorm).filter(v=>v!==null&&v!=="unknown"&&v!=="active-reported"));
    const activeReport=knownCurrent.some(o=>active(statusNorm(o)))||statuses.some(o=>live(o)&&active(statusNorm(o)));
    const ambiguousEvent=identity.listingConflicts.some(c=>c.reason!=="unresolved-property"&&c.sourceRecordIds.some(id=>ids.includes(id)))||
      group.diagnostics.includes("ambiguous-or-incomplete-listing-event");
    let marketBlock:"conflicting"|"unknown"|null=null;
    if(events.some(e=>!historicalEventIds.includes(e.listingEventId)&&e.status.status==="conflicting")||unassigned.status==="conflicting"||
      normalized.length>1||knownCurrent.some(o=>o.qualifier==="conflicting"||o.statusDiagnostic==="explicit-conflict")||
      (activeReport&&statusCandidates.some(o=>o.qualifier==="historical"&&terminal(statusNorm(o)))))marketBlock="conflicting";
    else if(activeReport&&(ambiguousEvent||knownCurrent.some(o=>statusNorm(o)===null||statusNorm(o)==="unknown"||statusNorm(o)==="active-reported")))marketBlock="unknown";
    // A dated terminal supersession must veto a stale active legacy record.
    if(!marketBlock&&activeReport&&normalized.length===1&&!active(normalized[0]))marketBlock="unknown";
    if(marketBlock)mark(ids,"property-market-"+marketBlock,marketBlock);
    const physical=physicalResolution(obs);
    if(physical.conflictingFields.length)mark(ids,"attributed-physical-conflict",undefined,physical.conflictingFields);
    const priceObs=obs.filter(o=>o.key==="askingPrice"&&(!o.listingEventId||!historicalEventIds.includes(o.listingEventId)));
    const unassignedPrice=priceResolution(priceObs.filter(o=>!o.listingEventId),undefined,input.reviewedAt);
    const remaining=events.filter(e=>!historicalEventIds.includes(e.listingEventId));
    const relevantPrices=remaining.filter(e=>priceObs.some(o=>o.listingEventId===e.listingEventId&&live(o))).map(e=>e.askingPrice);
    const allCurrent=priceCandidates(priceObs);
    const supersededPrices=new Set(relevantPrices.flatMap(e=>e.supersededIds));
    const livePrices=allCurrent.filter(o=>!supersededPrices.has(o.id));
    const priceBlocked=allCurrent.length>0&&(unassignedPrice.status==="conflicting"||relevantPrices.some(p=>p.status!=="consistent-reported")||
      (livePrices.length>1&&uniq(livePrices.map(o=>tuple(o.value,o.unit??null))).length>1));
    // Date supersession does not promote a new price onto an older source card.
    const staleIds=uniq(allCurrent.filter(o=>supersededPrices.has(o.id)&&!livePrices.some(v=>v.sourceRecordId===o.sourceRecordId)).map(o=>o.sourceRecordId));
    const priceConflict=unassignedPrice.status==="conflicting"||relevantPrices.some(p=>p.status==="conflicting")||
      uniq(livePrices.map(o=>o.value)).length>1||uniq(livePrices.flatMap(o=>o.unit?[o.unit]:[])).length>1;
    if(priceBlocked)mark(ids,"cross-source-price-conflict-or-incomparability",undefined,[],priceConflict?"conflicting":"unknown");
    if(staleIds.length)mark(staleIds,"superseded-price-report",undefined,[],"unknown");
    const missingStatusSourceRecordIds=ids.filter(id=>!statuses.some(o=>o.sourceRecordId===id&&live(o)));
    return {propertyId:group.propertyId,identityStatus:group.status,sourceRecordIds:ids,events,historicalEventIds,
      unassignedStatus:unassigned,unassignedPrice,marketBlock,missingStatusSourceRecordIds,physical,priceBlocked};
  });
  // Ambiguous identity may veto conflicting claims but never transfer positive
  // facts. Do not compare two distinct established units to each other.
  const recordToGroup=new Map(identity.groups.flatMap(g=>g.sourceRecordIds.map(id=>[id,g] as const)));
  for(const link of identity.possibleLinks){
    for(const a of link.sourceRecordIds)for(const b of link.sourceRecordIds){
      if(a>=b)continue;
      const ga=recordToGroup.get(a),gb=recordToGroup.get(b);
      if(!ga||!gb||ga.propertyId===gb.propertyId||(ga.status==="resolved-reported"&&gb.status==="resolved-reported"))continue;
      const relatedPhysical=physicalResolution(ledger.filter(o=>[a,b].includes(o.sourceRecordId)&&
        (physicalKeys.has(o.key)||o.key.startsWith("feature:"))));
      if(relatedPhysical.conflictingFields.length)mark([...ga.sourceRecordIds,...gb.sourceRecordIds],"possibly-related-identity-physical-conflict",undefined,relatedPhysical.conflictingFields);
      const aa=ledger.filter(o=>o.sourceRecordId===a&&o.key==="listingStatus"&&live(o));
      const bb=ledger.filter(o=>o.sourceRecordId===b&&o.key==="listingStatus"&&live(o));
      const knownA=aa.map(statusNorm),knownB=bb.map(statusNorm);
      if(knownA.some(active)&&knownB.some(v=>v!==null&&v!=="unknown"&&!active(v))||
        knownB.some(active)&&knownA.some(v=>v!==null&&v!=="unknown"&&!active(v))||
        knownA.some(active)&&knownB.some(active)&&uniq([...knownA,...knownB].filter(active)).length>1){
        mark([...ga.sourceRecordIds,...gb.sourceRecordIds],"possibly-related-identity-status-conflict","conflicting");
      }else if(knownA.some(active)&&knownB.some(v=>v===null||v==="unknown")||knownB.some(active)&&knownA.some(v=>v===null||v==="unknown")){
        mark([...ga.sourceRecordIds,...gb.sourceRecordIds],"possibly-related-identity-status-unresolved","unknown");
      }
    }
  }
  // Disagreement about an exact measurement need not imply disagreement
  // about a threshold. Retain every conflicting measurement for audit/value;
  // only comparable reported values may decide the criterion. No positive
  // facts are transferred to records lacking their own attributed report.
  for(const [id,guard] of guards){
    const group=recordToGroup.get(id)!;
    const related=new Set(group.sourceRecordIds);
    for(const link of identity.possibleLinks)if(link.sourceRecordIds.some(v=>group.sourceRecordIds.includes(v)))
      for(const member of link.sourceRecordIds)for(const v of recordToGroup.get(member)?.sourceRecordIds??[member])related.add(v);
    for(const field of guard.physicalFields){
      const key=keyMap[field]??field;
      if(!["bedrooms","bathrooms","squareFeet","garageSpaces"].includes(field))continue;
      const current=ledger.filter(o=>related.has(o.sourceRecordId)&&live(o)&&
        !["combined-buildings","land","proposed-construction"].includes(o.scope??""));
      // Bathroom breakdown disagreement is not merely an exact-total conflict.
      if(field==="bathrooms"&&current.some(o=>["fullBathrooms","halfBathrooms","partialBathrooms"].includes(o.key)))continue;
      const reports=current.filter(o=>o.key===key);
      if(!reports.some(o=>o.sourceRecordId===id&&o.locator.kind!=="raw")||reports.length<2||
        reports.some(o=>o.qualifier!=="reported"||typeof o.value!=="number"||!validPropertyNumber(field,o.value)||
          o.unit!==(field==="squareFeet"?"sqft":"count")||!["primary-dwelling","unspecified"].includes(o.scope??"unspecified")))continue;
      if(!guard.thresholdReports)guard.thresholdReports={};
      guard.thresholdReports[field]=reports.map(o=>({value:o.value as number,source:o.source}));
    }
  }
  return {version:"1",marketCoverage:"unknown",rankingEffect:"negative-guards-only",observations:ledger,groups,
    guards:Object.fromEntries(guards),uniqueHomeCount:null};
}
