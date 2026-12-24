import {matchesTransaction,propertyNumbers} from "./presentation-inventory.ts";
import {decisionIdentity} from "./decision-view.ts";
import type { getHomeWorkspace } from "./home-workspace.ts";
import { sourceIdentity } from "./workspace-state.ts";
import { consistentPoints,mapPointValid } from "./map-results.ts";
import { dwellingDescription } from "./dwelling-context.ts";

type Snapshot=ReturnType<typeof getHomeWorkspace>["structuredContent"];
const concise=(value:unknown,max=220)=>String(value).replace(/[\r\n\t]+/g," ").trim().slice(0,max);
const statuses={verified:"supported",unknown:"unconfirmed",contradicted:"notMet",conflicting:"conflicting"} as const;
const labels:Record<string,string>={
  top:"Recommended properties",
  "recommended-details":"Eligible; preferences not established",
  "closer-look":"Needs verification — not recommendations",
  alternatives:"Worth considering — known trade-offs",
  "stretch-budget":"If you stretch your budget"
};

/** Presentation only: never reclassify inventory, infer facts or make network calls. */
export function buildCompactDiscoveryView(s:Snapshot){
  const properties=new Map(s.textPresentation.properties.map(p=>[p.id,p]));
  const inventory=new Map(s.textPresentation.inventory.map(p=>[p.id,p]));
  const records=new Map(s.properties.map(p=>[sourceIdentity(p.source),p]));
  const favorites=new Set(s.favorites.propertyIds);
  const visible=new Set(s.propertyResults.filter(r=>matchesTransaction(r,s.transactionIntent??"buy")).map(decisionIdentity));
  const browse=s.decisionView.browse.map(section=>({...section,ids:section.ids.filter(id=>visible.has(id))})).filter(section=>section.ids.length);
  const numbers=propertyNumbers(browse.flatMap(section=>section.ids));
  const sections=browse.map(section=>({
    id:section.id,label:section.id==="closer-look"&&section.ids.every(id=>{const r=inventory.get(id)!;return r.mustsSupported*2>r.mustsTotal;})?"Meet most requirements — verification needed":labels[section.id]??section.label,description:section.description,
    cards:section.ids.map(id=>{
      const p=properties.get(id)!, row=inventory.get(id)!;
      const criteria={supported:[] as string[],unconfirmed:[] as string[],notMet:[] as string[],conflicting:[] as string[]};
      for(const c of p.criteria)if(c.importance!=="open")criteria[statuses[c.status]].push(c.label);
      const members=p.sourceRecords.map(r=>records.get(sourceIdentity(r.source))).filter(r=>r!==undefined);
      const representative=records.get(sourceIdentity(p.source));
      // Only an exact representative or confirmed linked record can supply a photo.
      const authorized=(representative?.photo?.displayAuthorized===true?representative.photo:undefined)??(!p.possibleDuplicate?members.find(r=>r.photo?.displayAuthorized===true)?.photo:undefined);
      const points=members.flatMap(r=>{
        const point=r.dossier?.coordinates;
        return point&&sourceIdentity(point.source)===sourceIdentity(r.source)&&point.source.url===r.source.url&&mapPointValid(point)?
          [{latitude:point.latitude,longitude:point.longitude,kind:"listing-reported" as const,publisher:point.source.publisher,sourceUrl:point.source.url}]:[];
      });
      const point=consistentPoints(points);
      const map=point===null?null:point??{address:[p.address,p.city,p.state,"USA"].filter(Boolean).join(", "),kind:"saved-address" as const};
      const highlights=p.observations.filter(o=>o.qualifier==="reported"&&
        /garden|yard|patio|garage|parking|lot size|year built|description|view|outdoor/i.test(o.label)&&
        !/historical|status|price/i.test(o.label)).slice(0,3).map(o=>({label:o.label,value:concise(o.value),units:o.units,sourceUrl:o.source.url}));
      const schools=s.schoolResearch.comparison.find(r=>r.propertyId===id)?.groups.flatMap(g=>g.lines.filter(l=>l.sources.length).slice(0,2).map(l=>({level:g.level,text:concise(l.text,300),sources:l.sources})))??[];
      return {id,number:numbers.get(id)!,address:p.address,city:p.city,state:p.state,marketStatus:p.marketStatus,eligibility:p.eligibility,
        price:row.price,bedrooms:row.bedrooms,bathrooms:row.bathrooms,area:row.area,budgetDifferences:p.budgetDifferences,
        numericTradeoffs:s.decisionView.consumer.numericTradeoffs[id]??[],
        supportedMusts:row.mustsSupported,totalMusts:row.mustsTotal,criteria,
        dwellingScope:dwellingDescription(p.dwelling),multiResidenceNotice:p.multiResidenceNotice,possibleDuplicate:p.possibleDuplicate,
        source:{publisher:p.source.publisher,url:p.source.url},favorite:favorites.has(id),highlights,schools,
        ...(authorized?{photo:authorized}:{}),map:map?{...map,pinLabel:String(numbers.get(id))}:null};
    })
  }));
  const cards=sections.flatMap(section=>section.cards);
  const actionable=sections.filter(section=>["top","recommended-details","closer-look","alternatives","stretch-budget"].includes(section.id)).flatMap(section=>section.cards);
  const prompts=[
    ...(actionable.some(c=>c.schools.length===0)?[{kind:"schools",label:"Which of these homes are near good schools?"}]:[]),
    ...(actionable.length>1?[{kind:"compare",label:"Compare the most promising homes"}]:[]),
    ...(cards.some(c=>c.favorite)?[{kind:"favorites",label:"Compare my favorite homes"}]:[]),
    ...(actionable.some(c=>c.criteria.unconfirmed.length)?[{kind:"verify",label:"Investigate unconfirmed requirements"}]:[]),
    ...(s.criteria.some(c=>c.importance!=="open"&&/proximity|commute|distance/i.test(c.userText))?[{kind:"commute",label:"Compare locations and commutes"}]:[])
  ].slice(0,4);
  return {revision:s.workspace.revision,transaction:s.transactionIntent,criteria:s.criteria.filter(c=>c.importance!=="open").map(c=>({label:c.userText,importance:c.importance})),
    sections,propertyCount:cards.length,savedPropertyCount:s.textPresentation.inventory.length,recommended:s.decisionView.counts.recommended,preferenceSummary:s.textPresentation.preferenceSummary,workspaceCapacity:s.textPresentation.workspaceCapacity,
    map:{propertyCount:cards.length,unavailable:cards.filter(c=>!c.map).length},prompts,
    limitation:s.workspace.discoveryLimitation??null,coverage:"Search coverage may be incomplete."};
}
