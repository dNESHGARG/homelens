import type { buildRankedSourcedProperties } from "./sourced-evidence.ts";
import { decisionIdentity } from "./decision-view.ts";
import { sourceIdentity } from "./workspace-state.ts";

type Snapshot = ReturnType<typeof buildRankedSourcedProperties>["structuredContent"];
type Claim = NonNullable<Snapshot["properties"][number]["dossier"]>["claims"][number];
const clean = (s:unknown) => String(s).replace(/[\r\n\t]+/g," ").trim();
const words = (s:string) => new Set(s.toLowerCase().match(/[a-z0-9]+/g)?.map(w=>w==="rear"?"back":w.length>4&&w.endsWith("s")?w.slice(0,-1):w)??[]);
const stop = new Set(["at","least","the","a","an","with","in","and","or","of","to","good","must","have","for","under","over","near"]);
// Lexical association is a navigation aid, not a semantic assessment. A
// positive, negative, historical or conflicting observation is never promoted.
function relatedIndices(target:string,claims:readonly Claim[]) {
  const tokens=[...words(target)].filter(w=>!stop.has(w));
  return claims.flatMap((claim,index)=>{
    const text=words(claim.label+" "+String(claim.originalValue??claim.value));
    return tokens.length && tokens.some(t=>text.has(t))?[index]:[];
  });
}

function buildModel(s:Snapshot) {
  const byId=new Map(s.properties.map(p=>[sourceIdentity(p.source),p]));
  const resultById=new Map(s.propertyResults.map(r=>[decisionIdentity(r),r]));
  const rows=s.decisionView.browse.flatMap(section=>section.ids.map(id=>{
    const r=resultById.get(id)!;
    const members=r.canonicalProperty.sourceRecordIds.map(key=>byId.get(key)!);
    const claims=members.flatMap(p=>p.dossier?.claims??[]);
    const representative=byId.get(r.canonicalProperty.representativeSourceId)!;
    return {id,section:section.id,address:r.decision.property.address,city:representative.city,state:representative.state,
      source:representative.source,marketStatus:r.opportunity.status,eligibility:r.eligibility,
      askingPrice:r.askingPrice,listingFacts:r.listingTotals,physicalFacts:r.dwelling.primary,dwelling:r.dwelling,
      observations:claims.map(c=>({observationId:c.observationId??null,label:c.label,value:c.originalValue??c.value,
        normalizedValue:c.value,units:c.originalUnits??c.units??null,qualifier:c.qualifier,source:c.source,sourceText:c.sourceText??null})),
      criteria:r.decision.criteria.map(c=>({id:c.criterion.id,label:c.criterion.userText,importance:c.criterion.importance,
        status:c.status,explanation:c.explanation,caveat:c.caveat??null,
        derivedObservationIds:(c.featureReports??[]).flatMap(r=>r.derivedFromObservationId?[r.derivedFromObservationId]:[]),
        relatedObservationIndices:relatedIndices(c.criterion.userText+" "+c.criterion.target,claims)})),
      sourceRecords:members.map(p=>({address:p.address,source:p.source}))};
  }));
  const geo=s.searchContext?.geography;
  const defaultDiscoveryRadius=geo?.anchor&&geo.radius===undefined&&geo.commute===undefined
    ?{distance:30,unit:"mi" as const,anchor:geo.anchor,origin:"default" as const}:null;
  const inventory=rows.map(p=>{
    const section=s.decisionView.browse.find(section=>section.id===p.section)!;
    const musts=p.criteria.filter(c=>c.importance==="must");
    const dimensions=(field:"bedrooms"|"bathrooms"|"squareFeet",combined:{value:number|null;evidence:unknown[]})=>{
      if(p.dwelling.scope==="proposed-or-land-only")return "—";
      const total=p.listingFacts[field];
      if(total!=null)return Number(total).toLocaleString("en-US")+(combined.value===total&&combined.evidence.length?" (combined)":"");
      // Explicit unresolved headline must not be replaced with a different dwelling scope.
      if(Object.hasOwn(p.listingFacts,field))return "—";
      const primary=p.physicalFacts[field];
      if(primary==null)return "—";
      const label=field==="bathrooms"&&p.dwelling.bathroomEquivalentDerived?" (equiv.)":
        field==="bathrooms"&&p.dwelling.fullBathrooms===primary?" (full; total unknown)":
        combined.evidence.length?" (main)":"";
      return Number(primary).toLocaleString("en-US")+label;
    };
    return {id:p.id,address:[p.address,p.city,p.state].filter(Boolean).join(", "),source:p.source,
      sourceRecordCount:p.sourceRecords.length,section:section.label,marketStatus:p.marketStatus,price:formatPrice(p.askingPrice),
      bedrooms:dimensions("bedrooms",p.dwelling.combinedBedrooms),bathrooms:dimensions("bathrooms",p.dwelling.combinedBathrooms),
      area:dimensions("squareFeet",p.dwelling.combinedArea),mustsSupported:musts.filter(c=>c.status==="verified").length,mustsTotal:musts.length};
  });
  const model={criteria:s.criteria,sections:s.decisionView.browse,properties:rows,context:s.searchContext??null,inventory,defaultDiscoveryRadius,
    metadataOnly:s.discoveryAudit.candidates.filter(c=>c.disposition==="omitted"),
    unaccounted:s.discoveryReceipt.unaccounted,retainedSourceRecords:s.properties.length,coverage:"unknown" as const};
  return model;
}

type Ask=Snapshot["propertyResults"][number]["askingPrice"];
const formatPrice=(ask:Ask)=>ask.status==="resolved"&&ask.amount!==null
  ?new Intl.NumberFormat("en-US",{style:"currency",currency:ask.currency??"USD",minimumFractionDigits:0,maximumFractionDigits:2}).format(ask.amount)+(ask.currencyAssumed?" (USD assumed)":"")
  :ask.status==="conflicting"?"Conflicting":"—";
const marketLabel=(status:string)=>(Object.assign(Object.create(null),{"sale-reported":"For sale","rental-reported":"For rent","pending":"Pending","sold":"Sold","off-market":"Off market","unknown":"Unclear","conflicting":"Conflicting","active-reported":"Active; type unclear"})[status]??status) as string;
const cell=(value:unknown)=>clean(value).replaceAll("|","\\|");
type Model = ReturnType<typeof buildModel>;
export function buildTextPresentation(s:Snapshot) { const model=buildModel(s); return {...model,text:renderTextPresentation(model)}; }
function renderTextPresentation(model:Model):string {
  const lines=["HomeLens — saved home search",model.retainedSourceRecords+" listing records retained. Market coverage unknown.",
    "Listing observations are source-reported, not independently verified.","","Your requirements:",
    ...model.criteria.filter(c=>c.importance==="must").map(c=>"- "+clean(c.userText)),
    "Your preferences:",...model.criteria.filter(c=>c.importance==="prefer").map(c=>"- "+clean(c.userText))];
  const geo=model.context?.geography;
  if(geo){
    lines.push("","Geographic search preferences (discovery scope, not verified property fit)");
    if(geo.region)lines.push("- Region: "+clean(geo.region));
    if(geo.anchor)lines.push("- Center: "+clean(geo.anchor));
    if(geo.radius!==undefined)lines.push("- Radius: "+(geo.radius===null?"Flexible":geo.radius.distance+" "+geo.radius.unit));
    if(geo.directions!==undefined)lines.push("- Directions: "+(geo.directions.length?geo.directions.join(", "):"Flexible"));
    if(geo.areas?.length)lines.push("- Selected areas: "+geo.areas.map(clean).join(", "));
    if(geo.commute!==undefined)lines.push("- Commute: "+(geo.commute===null?"Flexible":geo.commute.minutes+" minutes to "+clean(geo.commute.destination)+(geo.commute.mode?" by "+geo.commute.mode:" (mode unspecified)")));
  }
  if(model.defaultDiscoveryRadius) lines.push("- Discovery starting radius: 30 mi (HomeLens default, not a hard limit or verified distance).");
  if(!model.sections.some(s=>s.id==="top")) lines.push("","Top Recommendations","No complete source-supported matches established yet.");
  // Curated leads get detail; every remaining property is represented in the
  // complete compact inventory below, not a long sequence of property cards.
  for(const section of model.sections){
    const primary=["top","closer-look","alternatives","stretch-budget","unverified"].includes(section.id);
    if(!primary)continue;
    lines.push("",section.label+" ("+section.ids.length+")",section.description);
    for(const id of section.ids.slice(0,5)){
      const p=model.properties.find(r=>r.id===id)!;
      lines.push("",clean(p.address)+", "+clean(p.city)+", "+clean(p.state)+" — "+formatPrice(p.askingPrice)+" · "+marketLabel(p.marketStatus));
      lines.push("Listing source: "+p.source.url);
      // Preserve all supplied facts in the model; render observations with simple
      // labels and compact source attribution (the primary listing link is above).
      const physical={...p.physicalFacts,...Object.fromEntries(Object.entries(p.listingFacts).filter(([,v])=>v!=null))};
      const numeric=Object.entries(physical).filter(([,v])=>v!=null).map(([k,v])=>k+": "+v);
      if(!p.observations.length&&numeric.length) lines.push("Reported dimensions: "+numeric.join(" · "));
      for(const o of p.observations) lines.push("- "+clean(o.label)+": "+clean(o.value)+(o.units?" "+clean(o.units):"")+
        (o.qualifier!=="reported"?" ("+o.qualifier+")":"")+(o.source.url!==p.source.url?" (source: "+o.source.url+")":""));
      const musts=p.criteria.filter(c=>c.importance==="must");
      lines.push("Source-supported must-haves: "+musts.filter(c=>c.status==="verified").length+"/"+musts.length+".");
      const unresolved=p.criteria.filter(c=>c.status!=="verified"&&c.importance!=="open");
      if(unresolved.length)lines.push("Still to check / trade-offs: "+unresolved.map(c=>clean(c.label)+" ("+(c.status==="contradicted"?"not met":c.status==="conflicting"?"conflicting reports":"not established")+(c.importance==="prefer"?"; preference":"")+")").join("; ")+".");
      for(const c of p.criteria.filter(c=>c.caveat&&c.status!=="verified")) lines.push("- "+clean(c.caveat));
    }
    if(section.ids.length>5) lines.push("Additional homes in this group are included in the full inventory below.");
  }
  if(model.metadataOnly.length) lines.push("","Other encountered leads (metadata only, not evaluated)",...model.metadataOnly.map(c=>"- "+clean(c.address)+" — "+(c.reason??"not fully acquired")));
  if(model.unaccounted.length) lines.push("Additional traced identities without saved records: "+model.unaccounted.length+".");
  if(model.context?.observations.length){
    // Group only supplied associations. Prior research remains visible after
    // narrowing or changing anchors; selected areas merely move to the top.
    const groups=new Map<string,{priority:number;rows:string[]}>();
    const key=(v:string|undefined)=>v?.trim().toLowerCase();
    for(const o of model.context.observations){
      const g=o.geography;
      const sameAnchor=!!geo?.anchor&&key(g?.anchor)===key(geo.anchor);
      const selectedArea=!!g?.area&&!!geo?.areas?.some(a=>key(a)===key(g.area));
      const selectedDirection=sameAnchor&&!!g?.direction&&!!geo?.directions?.includes(g.direction);
      const heading=g?.direction?g.direction[0].toUpperCase()+g.direction.slice(1)+" of "+clean(g.anchor):g?.area?clean(g.area):"General research";
      const group=groups.get(heading)??{priority:1,rows:[]};
      if(selectedArea||selectedDirection)group.priority=0;
      group.rows.push("- "+(g?.area&&g.direction?clean(g.area)+" — ":"")+clean(o.topic)+" — "+clean(o.title)+": "+clean(o.detail)+" ("+o.source.url+")");
      groups.set(heading,group);
    }
    lines.push("","Areas and related research");
    for(const [heading,group] of [...groups].sort((a,b)=>a[1].priority-b[1].priority))lines.push(heading,...group.rows);
  }
  const questions=model.context?.questions??[];
  const suggestGeography=!!geo?.anchor&&geo.radius===undefined&&geo.commute===undefined&&!geo.directions&&!geo.areas?.length&&!questions.some(q=>q.kind==="geography");
  if(questions.length||suggestGeography){
    lines.push("","Refine your search",...questions.map(q=>"- "+clean(q.question)+(q.choices?" ("+q.choices.map(clean).join(" / ")+")":"")));
    if(suggestGeography)lines.push("- Around "+clean(geo.anchor)+", would you prefer a radius (15 / 30 / 50 miles / custom / flexible), particular directions (north / south / east / west / custom areas), or a commute limit? These choices are optional.");
  }
  lines.push("","All saved properties — compact comparison (debug)",
    model.inventory.length+" property entries from "+model.retainedSourceRecords+" saved listing records, including the featured homes. Grouped source records may describe the same property; unresolved identities may still overlap. — means not established. Reported listing facts, not independently verified.",
    "| Address | Asking price | Beds | Baths | Sq ft | Market status | Decision group | Must-haves supported | Records |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for(const p of model.inventory) lines.push("| "+[p.address,p.price,p.bedrooms,p.bathrooms,p.area,marketLabel(p.marketStatus),p.section,p.mustsSupported+"/"+p.mustsTotal,p.sourceRecordCount].map(cell).join(" | ")+" |");
  return lines.join("\n");
}
