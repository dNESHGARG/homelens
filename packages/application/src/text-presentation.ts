import { propertyRadius } from "./property-radius.ts";
import { assessmentKey, criterionAssessmentKey, assessmentEvidenceText } from "./qualitative-assessment.ts";
import { approximateCityDistance } from "../../data/src/place-reference.ts";
import { MAX_WORKSPACE_CANDIDATES, type buildRankedSourcedProperties } from "./sourced-evidence.ts";
import { decisionIdentity } from "./decision-view.ts";
import { inventoryCoverage } from "./inventory-coverage.ts";
import { claimSemantic, reportedPropertyClassification } from "./claim-semantics.ts";
import { proximityPreferenceAnchor } from "./search-context.ts";
import { sourceIdentity } from "./workspace-state.ts";
import { relatedObservationIndices, matchesNamedScope, schoolObservationIndices } from "./criterion-evidence.ts";
import { multiResidenceNotice } from "./dwelling-context.ts";
import { purchaseBudgetDifference, groupComparisonEvidence, evidenceGroupPreview } from "./comparison-insights.ts";

type Snapshot = ReturnType<typeof buildRankedSourcedProperties>["structuredContent"];
type Claim = NonNullable<Snapshot["properties"][number]["dossier"]>["claims"][number];
const clean = (s:unknown) => String(s).replace(/[\r\n\t]+/g," ").trim();

function buildModel(s:Snapshot,discoveryLimitation?:string) {
  const byId=new Map(s.properties.map(p=>[sourceIdentity(p.source),p]));
  const resultById=new Map(s.propertyResults.map(r=>[decisionIdentity(r),r]));
  const geo=s.searchContext?.geography;
  const preferenceAnchor=geo!==null&&!geo?.anchor?proximityPreferenceAnchor(s.criteria):null;
  const anchor=geo?.anchor??preferenceAnchor;
  const rows=s.decisionView.browse.flatMap(section=>section.ids.map(id=>{
    const r=resultById.get(id)!;
    const members=r.canonicalProperty.sourceRecordIds.map(key=>byId.get(key)!);
    const claims=members.flatMap(p=>p.dossier?.claims??[]);
    const representative=byId.get(r.canonicalProperty.representativeSourceId)!;

    const location=[representative.city,representative.state].filter(Boolean).join(", ");
    // A compact, display-only projection of attributed findings. Prefer the
    // exact criterion-bound reports (including partial assessments) and use
    // related claims only as context, not as evidence of full satisfaction.
    const researchFindings=r.decision.criteria.filter(c=>c.criterion.importance!=="open"&&
      (c.criterion.field==="qualitative"||c.criterion.field==="viewDescription")).map(c=>{
      const bound=(c.featureReports??[]).filter(f=>f.sourceText).map(f=>({
        criterionId:c.criterion.id,criterion:c.criterion.userText,status:c.status,
        text:f.sourceText!,qualifier:f.qualifier,source:{publisher:f.source.provider,url:f.source.url},
        kind:f.derivation==="property-radius"?"radius" as const:"assessment" as const}));
      const linked=propertyRadius(c.criterion)?[]:claims.filter(o=>o.assessment&&assessmentKey(o.assessment)===criterionAssessmentKey(c.criterion)).flatMap(o=>{
        const detail=assessmentEvidenceText(o,claims);
        return detail?[{criterionId:c.criterion.id,criterion:c.criterion.userText,status:c.status,text:detail,
          qualifier:o.qualifier,source:{publisher:o.source.publisher,url:o.source.url},kind:"related" as const}]:[];
      });
      const related=(propertyRadius(c.criterion)?[]:relatedObservationIndices(c.criterion.userText+" "+c.criterion.target,claims))
        .map(i=>claims[i]!).filter(o=>!o.assessment).map(o=>({
          criterionId:c.criterion.id,criterion:c.criterion.userText,status:c.status,
          text:o.label+": "+clean(o.originalValue??o.value)+(o.originalUnits??o.units?" "+(o.originalUnits??o.units):""),
          qualifier:o.qualifier,source:{publisher:o.source.publisher,url:o.source.url},kind:"related" as const,contentKey:clean(o.originalValue??o.value)}));
      const seen=new Set<string>();
      return [...bound,...linked,...related].filter(o=>{const key=o.source.url+"|"+o.text;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,3);
    });
    // Include one finding for each criterion before adding additional details.
    const seenFindings=new Set<string>();
    const visibleFindings=[0,1,2].flatMap(i=>researchFindings.flatMap(group=>group[i]?[group[i]!]:[]))
      .filter(o=>{
        const value=("contentKey" in o?String(o.contentKey):o.text)
          .replace(/^Retained source-reported summary \(not a quotation\):\s*/i,"").trim().replace(/\s+/g," ").toLowerCase();
        const key=JSON.stringify([o.source.url,o.qualifier,value]);
        if(seenFindings.has(key))return false;seenFindings.add(key);return true;
      }).slice(0,9).map(o=>({criterionId:o.criterionId,criterion:o.criterion,status:o.status,text:short(o.text,300),qualifier:o.qualifier,source:o.source,kind:o.kind}));
    const cityDistance=anchor?approximateCityDistance(representative.city,representative.state,anchor,members):null;
    return {cityDistance,multiResidenceNotice:multiResidenceNotice(members.flatMap(p=>p.identity?.propertyScope?[p.identity.propertyScope]:[]),claims),researchFindings:visibleFindings,schoolIndices:schoolObservationIndices(claims),id,section:section.id,address:r.decision.property.address,city:representative.city,state:representative.state,
      possibleDuplicate:r.canonicalProperty.possibleDuplicate===true,supplementalEvidence:r.canonicalProperty.supplementalEvidence===true,source:representative.source,marketStatus:r.opportunity.status,eligibility:r.eligibility,
      reportedPropertyTypes:[...new Set((representative.dossier?.claims??[]).filter(c=>c.qualifier==="reported"||c.qualifier==="conflicting").flatMap(c=>{
        const type=reportedPropertyClassification(c);return type?[type+(c.qualifier==="conflicting"?" (conflicting)":"")]:[];
      }))],askingPrice:r.askingPrice,budgetDifferences:r.decision.criteria.flatMap(c=>{const difference=purchaseBudgetDifference(r.askingPrice,r.opportunity.status,c);return difference?[difference]:[];}),listingFacts:r.listingTotals,physicalFacts:r.dwelling.primary,dwelling:r.dwelling,
      observations:claims.map(c=>({observationId:c.observationId??null,label:c.label,value:c.originalValue??c.value,
        normalizedValue:c.value,semantic:claimSemantic(c),units:c.originalUnits??c.units??null,qualifier:c.qualifier,source:c.source,sourceText:c.sourceText??null,effectiveDate:c.effectiveDate??null,listingEventId:c.listingEventId??null})),
      criteria:r.decision.criteria.map(c=>({id:c.criterion.id,label:c.criterion.userText,importance:c.criterion.importance,
        status:c.status,partialEvidence:r.partialEvidence.find(l=>l.criterionId===c.criterion.id)??null,explanation:c.explanation,caveat:c.caveat??null,
        geographicDerivations:(c.featureReports??[]).filter(r=>r.derivation==="geographic-reference"||r.derivation==="property-radius").map(r=>({detail:r.sourceText,source:r.source,derivation:r.derivation})),
        derivedObservationIds:(c.featureReports??[]).flatMap(r=>r.derivedFromObservationId?[r.derivedFromObservationId]:[]),
        relatedObservationIndices:relatedObservationIndices(c.criterion.userText+" "+c.criterion.target,claims),
        locationContext:c.criterion.field==="qualitative"&&location&&
          [geo?.region,geo?.anchor,...(geo?.areas??[])].some(area=>matchesNamedScope(c.criterion.target,area))
          ?{label:"Reported location",value:location,source:representative.source}:null})),
      sourceRecords:members.map(p=>({address:p.address,source:p.source}))};
  }));
  const defaultDiscoveryRadius=anchor&&geo?.radius===undefined&&geo?.commute===undefined
    ?{distance:30,unit:"mi" as const,anchor,origin:"default" as const}:null;
  const comparisonColumns=s.criteria.filter(c=>c.importance!=="open"&&(c.field==="qualitative"||c.field==="viewDescription")).map(c=>({id:c.id,label:c.userText,importance:c.importance}));
  const budgetColumns=s.criteria.filter(c=>c.field==="askingPrice"&&c.comparison==="at-most"&&c.importance!=="open").map(c=>({id:c.id,label:c.userText}));
  const inventory=rows.map(p=>{
    const section=s.decisionView.browse.find(section=>section.id===p.section)!;
    const musts=p.criteria.filter(c=>c.importance==="must");
    const dimensions=(field:"bedrooms"|"bathrooms"|"squareFeet",combined:{value:number|null;evidence:unknown[]})=>{
      if(p.dwelling.scope==="proposed-or-land-only")return "—";
      const total=p.listingFacts[field];
      if(field==="bathrooms"&&p.dwelling.listingBathroomLayout&&total!=null)return p.dwelling.listingBathroomLayout.equivalent+" (equiv.; "+p.dwelling.listingBathroomLayout.headline+" reported)";
      if(total!=null)return Number(total).toLocaleString("en-US")+(combined.value===total&&combined.evidence.length?" (combined)":"");
      // Explicit unresolved headline must not be replaced with a different dwelling scope.
      if(Object.hasOwn(p.listingFacts,field)){
        // Keep a unitless explicitly reported area accessible without converting
        // it to sq ft or treating it as established numeric criterion evidence.
        if(field==="squareFeet"){
          const areas=p.observations.filter(o=>o.semantic==="listingArea"&&o.qualifier!=="historical"&&o.qualifier!=="unverified");
          const values=[...new Set(areas.map(o=>o.normalizedValue))];
          if(areas.length&&areas.every(o=>o.qualifier==="reported"&&o.units===null&&typeof o.normalizedValue==="number"&&o.normalizedValue>0)&&values.length===1)
            return Number(values[0]).toLocaleString("en-US")+" (unit unknown)";
        }
        return "—";
      }
      const primary=p.physicalFacts[field];
      if(primary==null)return "—";
      const label=field==="bathrooms"&&p.dwelling.bathroomEquivalentDerived?" (equiv.)":
        field==="bathrooms"&&p.dwelling.fullBathrooms===primary?" (full; total unknown)":
        combined.evidence.length?" (main)":"";
      return Number(primary).toLocaleString("en-US")+label;
    };
    return {cityDistance:p.cityDistance,schoolFacts:evidenceGroupPreview(groupComparisonEvidence(p.observations,p.schoolIndices,true))||"—",id:p.id,address:[p.address,p.city,p.state].filter(Boolean).join(", "),source:p.source,
      possibleDuplicate:p.possibleDuplicate,supplementalEvidence:p.supplementalEvidence,sourceRecordCount:p.sourceRecords.length,section:section.label,marketStatus:p.marketStatus,price:formatPrice(p.askingPrice),propertyType:p.reportedPropertyTypes.join("; ")||"—",
      bedrooms:dimensions("bedrooms",p.dwelling.combinedBedrooms),bathrooms:dimensions("bathrooms",p.dwelling.combinedBathrooms),
      area:dimensions("squareFeet",p.dwelling.combinedArea),budgetDifferences:p.budgetDifferences,criterionComparison:comparisonColumns.map(column=>{
        const criterion=p.criteria.find(c=>c.id===column.id)!;
        const evidence=criterion.relatedObservationIndices.map(i=>p.observations[i]!);
        const observation=evidence[0];
        const scopeComparison=/\b(schools?|gardens?|yards?|landscaping)\b/i.test(criterion.label);
        const evidenceGroups=groupComparisonEvidence(p.observations,criterion.relatedObservationIndices,/\bschools?\b/i.test(criterion.label));
        const groupedPreview=scopeComparison?evidenceGroupPreview(evidenceGroups):"";
        const radius=criterion.geographicDerivations.find(d=>d.derivation==="property-radius");
        const preview=radius?clean(radius.detail):criterion.locationContext?criterion.locationContext.label+": "+clean(criterion.locationContext.value):
          groupedPreview?groupedPreview:observation?clean(observation.label)+": "+clean(observation.value)+(observation.units?" "+clean(observation.units):"")+
            (observation.qualifier!=="reported"?" ("+observation.qualifier+")":""):"";
        return {criterionId:column.id,status:criterion.status,partialEvidence:criterion.partialEvidence,relatedObservationIndices:criterion.relatedObservationIndices,
          locationContext:criterion.locationContext,fullPreview:!!groupedPreview||!!radius,radiusDerived:!!radius,evidenceGroups,evidenceCount:evidence.length+(criterion.locationContext?1:0)+(radius?1:0),preview};
      }),mustsSupported:musts.filter(c=>c.status==="verified").length,mustsTotal:musts.length};
  });
  const radiusScreenings=s.criteria.flatMap(c=>{
    const radius=propertyRadius(c);
    if(!radius||c.importance==="open")return [];
    const statuses=rows.map(p=>p.criteria.find(d=>d.id===c.id)?.status);
    return [{criterionId:c.id,radius,scope:"canonical-property-entries" as const,
      within:statuses.filter(v=>v==="verified").length,outside:statuses.filter(v=>v==="contradicted").length,
      conflicting:statuses.filter(v=>v==="conflicting").length,unknown:statuses.filter(v=>v==="unknown"||v===undefined).length}];
  });
  const occupied=new Set([...s.properties.map(p=>sourceIdentity(p.source)),...s.discoveryAudit.candidates.map(c=>c.sourceRecordId)]).size;
  const workspaceCapacity={limit:MAX_WORKSPACE_CANDIDATES,used:occupied,remaining:Math.max(0,MAX_WORKSPACE_CANDIDATES-occupied)};
  const preferenceSummary={eligible:s.decisionView.counts.recommended,allPreferencesSupported:s.decisionView.consumer.sections.top.length,preferencesUnconfirmedOrNotMet:s.decisionView.consumer.sections["recommended-details"].length};
  const model={workspaceCapacity,preferenceSummary,criteria:s.criteria,radiusScreenings,discoveryLimitation:discoveryLimitation??null,sections:s.decisionView.browse,properties:rows,context:s.searchContext??null,inventory,comparisonColumns,budgetColumns,defaultDiscoveryRadius,preferenceAnchor,anchor,
    inventoryCoverage:inventoryCoverage(s.propertyResults,s.criteria),discoveryReceipt:s.discoveryReceipt,metadataOnly:s.discoveryAudit.candidates.filter(c=>c.disposition==="omitted"),
    unaccounted:s.discoveryReceipt.unaccounted,retainedSourceRecords:s.properties.length,coverage:"unknown" as const};
  return model;
}

type Ask=Snapshot["propertyResults"][number]["askingPrice"];
const formatPrice=(ask:Ask)=>ask.status==="resolved"&&ask.amount!==null
  ?new Intl.NumberFormat("en-US",{style:"currency",currency:ask.currency??"USD",minimumFractionDigits:0,maximumFractionDigits:2}).format(ask.amount)+(ask.currencyAssumed?" (USD assumed)":"")
  :ask.status==="conflicting"?"Conflicting":"—";
const usd=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",minimumFractionDigits:0,maximumFractionDigits:2}).format(n);
const budgetLabel=(b:ReturnType<typeof purchaseBudgetDifference>)=>!b?"—":(b.direction==="at"?"At maximum":usd(b.difference)+" "+b.direction+" maximum")+(b.currencyAssumed?" (USD assumed)":"");
const marketLabel=(status:string)=>(Object.assign(Object.create(null),{"sale-reported":"For sale","rental-reported":"For rent","pending":"Pending","sold":"Sold","off-market":"Off market","unknown":"Unclear","conflicting":"Conflicting","active-reported":"Active; type unclear"})[status]??status) as string;
const cell=(value:unknown)=>clean(value).replaceAll("|","\\|");
type Model = ReturnType<typeof buildModel>;
const criterionStatus=(status:string)=>status==="verified"?"Supported":status==="contradicted"?"Not met":status==="conflicting"?"Conflicting":"Not established";
const short=(s:string,max=120)=>s.length>max?s.slice(0,max-1)+"…":s;
function relatedSummary(c:Model["inventory"][number]["criterionComparison"][number]) {
  if(!c.evidenceCount)return criterionStatus(c.status);
  if(c.radiusDerived)return criterionStatus(c.status)+"; derived: "+c.preview;
  return criterionStatus(c.status)+(c.partialEvidence?"; "+(c.partialEvidence.strength==="specific"?"specific partial evidence":"related partial evidence"):"")+"; related: "+(c.fullPreview?c.preview:short(c.preview))+(!c.fullPreview&&c.evidenceCount>1?" (+"+(c.evidenceCount-1)+" observations)":"");
}
export function buildTextPresentation(s:Snapshot,discoveryLimitation?:string) {
  const model=buildModel(s,discoveryLimitation);
  const comparison=buildCompactComparison(model);
  return {...model,comparison,text:renderTextPresentation(model,comparison.markdown)};
}
/** One compact table, consumed verbatim by text and the explicit comparison view. */
function buildCompactComparison(model:Model) {
  const columns=["Address","Asking price","Beds","Baths","Living area (sq ft unless noted)","Market status","Decision group","Must-haves supported","Records","Reported property type",
    "Reported school information",...(model.anchor?["Approx. city distance to "+clean(model.anchor)+" (straight-line mi)"]:[]),...model.budgetColumns.map(c=>"Budget difference — "+clean(c.label)),...model.comparisonColumns.map(c=>clean(c.label)+(c.importance==="prefer"?" (preferred)":""))];
  const rows=model.inventory.map(p=>({id:p.id,sourceUrl:p.source.url,cells:
    [p.address,p.price,p.bedrooms,p.bathrooms,p.area,marketLabel(p.marketStatus),p.section,p.mustsSupported+"/"+p.mustsTotal,String(p.sourceRecordCount)+(p.supplementalEvidence?" (supplemental evidence; identity unresolved)":p.possibleDuplicate?" (possible duplicate; identity unresolved)":""),p.propertyType,p.schoolFacts,...(model.anchor?[p.cityDistance?(p.cityDistance.miles===0?"Same city reference point":p.cityDistance.miles+" mi"):"—"]:[]),...model.budgetColumns.map(c=>budgetLabel(p.budgetDifferences.find(b=>b.criterionId===c.id)??null)),...p.criterionComparison.map(relatedSummary)]}));
  const notes=[model.inventory.length+" property entries from "+model.retainedSourceRecords+" saved listing records, including the featured homes. Grouped source records may describe the same property; unresolved identities may still overlap. — means not established. Reported listing facts, not independently verified.",
    "Related evidence is not criterion support; school names, assignments, ratings and distances are separate source reports, not confirmed enrollment or necessarily linked to each other. City distances use US Census 2025 place internal points (USGS GNIS populated-place point for San Francisco), not addresses, road routes or commute times; unknown or ambiguous localities remain blank. Zero means the same reference point. Regional support may be derived from reported locality; it is not address verification. Explicit straight-line property radii use same-record saved listing coordinates and an unambiguous offline place reference, never city-to-city estimates or commute times. Shortened cells refer to full retained observations. Budget differences use the exact evaluated purchase maximum and reported USD asking price; not affordability or total costs."];
  const markdown=["All saved properties — compact comparison (debug)",...notes,
    "| "+columns.map(cell).join(" | ")+" |",
    "|"+columns.map(()=>" --- |").join(""),
    ...rows.map(row=>"| "+row.cells.map(cell).join(" | ")+" |")].join("\n");
  return {formatVersion:2 as const,columns,rows,notes,markdown};
}
function renderTextPresentation(model:Model,comparisonMarkdown:string):string {
  const lines=["HomeLens — saved home search",model.retainedSourceRecords+" listing records retained. Market coverage unknown.",model.inventoryCoverage.summary,
    "Listing observations are source-reported, not independently verified.","","Your requirements:",
    ...model.criteria.filter(c=>c.importance==="must").map(c=>"- "+clean(c.userText)),
    "Your preferences:",...model.criteria.filter(c=>c.importance==="prefer").map(c=>"- "+clean(c.userText))];
  for(const r of model.radiusScreenings)lines.push("Canonical property radius screen ("+r.radius.distance+" "+r.radius.unit+" to "+r.radius.anchor+"): "+r.within+" within, "+r.outside+" outside, "+r.unknown+" unknown, "+r.conflicting+" conflicting; saved property entries, not unique market homes. Approximate straight-line reference distance, not driving/commute.");
  if(model.discoveryLimitation) lines.push("","Discovery limitations: "+clean(model.discoveryLimitation));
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
  if(model.preferenceAnchor)lines.push("- Proximity reference from your preference: "+clean(model.preferenceAnchor)+" (not a measured search boundary).");
  if(model.defaultDiscoveryRadius) lines.push("- Discovery starting radius: 30 mi (HomeLens default, not a hard limit or verified distance).");
  if(!model.sections.some(s=>s.id==="top")) lines.push("","Top Recommendations",
    model.sections.some(s=>s.id==="recommended-details")?"No homes with every stated preference supported yet; eligible candidates meeting must-haves follow.":"No complete source-supported matches established yet.");
  // Curated leads get detail; every remaining property is represented in the
  // complete compact inventory below, not a long sequence of property cards.
  for(const section of model.sections){
    const primary=["top","recommended-details","closer-look","alternatives","stretch-budget","unverified"].includes(section.id);
    if(!primary)continue;
    lines.push("",section.label+" ("+section.ids.length+")",section.description);
    for(const id of section.ids.slice(0,5)){
      const p=model.properties.find(r=>r.id===id)!;
      lines.push("",clean(p.address)+", "+clean(p.city)+", "+clean(p.state)+" — "+formatPrice(p.askingPrice)+" · "+marketLabel(p.marketStatus));
      lines.push("Listing source: "+p.source.url);
      if(p.cityDistance)lines.push("Approximate city proximity: "+p.cityDistance.miles+" mi from "+p.cityDistance.from+" to "+p.cityDistance.to+" (straight-line city reference points, not commute; "+p.cityDistance.reference+").");
      for(const c of p.criteria.filter(c=>c.geographicDerivations.length))lines.push("- "+clean(c.label)+": "+clean(c.explanation),...c.geographicDerivations.map(d=>clean(d.detail)+" ("+d.source.url+")"));
      if(p.supplementalEvidence)lines.push("Same-address supplemental evidence grouped for comparison only; property identity unresolved. Fit uses the active listing record only. Supplemental source: "+p.sourceRecords.filter(r=>r.source.url!==p.source.url).map(r=>r.source.url).join("; "));
      else if(p.possibleDuplicate)lines.push("Possible duplicate listing records grouped for comparison only; property identity unresolved. Fit uses one source record, not combined evidence. Other listing source: "+p.sourceRecords.filter(r=>r.source.url!==p.source.url).map(r=>r.source.url).join("; "));
      for(const b of p.budgetDifferences)lines.push("Budget: "+budgetLabel(b)+" ("+usd(b.maximum)+" evaluated limit).");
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
      const comparisons=model.inventory.find(row=>row.id===p.id)!.criterionComparison;
      for(const c of comparisons.filter(c=>c.status!=="verified"&&c.evidenceCount>0))
        lines.push("- "+clean(model.comparisonColumns.find(col=>col.id===c.criterionId)!.label)+": "+relatedSummary(c));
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
  const refinementAnchor=geo?.anchor??model.preferenceAnchor;
  const suggestGeography=!!refinementAnchor&&geo?.radius===undefined&&geo?.commute===undefined&&!geo?.directions&&!geo?.areas?.length&&!questions.some(q=>q.kind==="geography");
  if(questions.length||suggestGeography){
    lines.push("","Refine your search",...questions.map(q=>"- "+clean(q.question)+(q.choices?" ("+q.choices.map(clean).join(" / ")+")":"")));
    if(suggestGeography)lines.push("- Around "+clean(refinementAnchor)+", would you prefer a radius (15 / 30 / 50 miles / custom / flexible), particular directions (north / south / east / west / custom areas), or a commute limit? These choices are optional.");
  }
  const cities=new Map<string,number>();
  for(const p of model.properties){
    const key=[p.city,p.state].filter(Boolean).join(", ")||"Location unknown";
    cities.set(key,(cities.get(key)??0)+1);
  }
  lines.push("",model.discoveryReceipt.traceReported?"Caller-reported retrieval passes: "+model.discoveryReceipt.passes.length+"; market coverage unknown.":"Retrieval trace not supplied; geographic coverage and retrieval completeness unknown.");
  if(model.discoveryReceipt.traceReported)for(const p of model.discoveryReceipt.passes)
    lines.push("- "+clean(p.sourceLabel)+" ("+p.kind+", "+p.outcome+"): "+p.encountered+" encountered, "+p.accounted+" accounted"+(p.query?" — "+clean(p.query):"")+(p.limitation?" — "+clean(p.limitation):""));
  lines.push("","Saved inventory by reported location (not search coverage): "+[...cities].sort((a,b)=>b[1]-a[1]).map(([city,n])=>clean(city)+": "+n).join("; ")+".");
  lines.push("",comparisonMarkdown);
  return lines.join("\n");
}
