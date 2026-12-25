import {createMountRecovery,workspaceIdFromToolInput} from "./mount-recovery.ts";
import {explorePrompts,propertyCardTone,verificationPrompt,type ExplorePrompt} from "./explore-prompts.ts";
import {selectGalleryCard,galleryCardDelta,galleryCardIndex,type CardViewState} from "./card-view-state.ts";
import {classifyWorkspaceRefresh} from "./workspace-refresh.ts";
import {selectAuthorizedPhoto} from "./property-photo.ts";
import {propertySourceLinks,additionalStatusSourceLinks} from "./property-source-links.ts";
import {parsePriceBounds,priceBounds,closestPriceThumb,movePriceThumb,priceTrackValue,persistPriceRange,samePriceBounds,type PriceThumb} from "./price-range.ts";
import {transactionKind,matchesTransaction,propertyNumbers} from "../../packages/application/src/presentation-inventory.ts";
import {renderPropertyMap,usgsTopo,type MapMarker} from "./property-map.ts";
import {consistentPoints,mapPointValid,MAP_BATCH_LIMIT,type MapLocation} from "../../packages/application/src/map-results.ts";
import {displayedFavoriteIds,persistFavorite,type FavoritePending,type FavoriteReceipt} from "./favorite-interaction.ts";
import { withHistoricalGalleryLast } from "./gallery-sections.ts";
import { renderPropertySchools } from "./property-schools.ts";
import type { SchoolResearchPlan } from "../../packages/application/src/nearby-schools.ts";
import type { SearchContext } from "../../packages/application/src/search-context.ts";
import { assessmentKey, criterionAssessmentKey, type QualitativeAssessment } from "../../packages/application/src/qualitative-assessment.ts";
import { attributedLocation, locationLookupUrl } from "./property-location.ts";
import { claimSemantic, MARKET_STATUS_RESEARCH_ID } from "../../packages/application/src/claim-semantics.ts";
import { App, applyDocumentTheme, applyHostStyleVariables, applyHostFonts } from "@modelcontextprotocol/ext-apps";
import { groupReportedCosts, groupReportedPrices, sameResearchIdentity, groupResearchChecks, relatedRecordClusters } from "./property-evidence.ts";
import { checklistGroups, checklistStatus } from "./criterion-checklist.ts";
import { dwellingDescription, type dwellingContext } from "../../packages/application/src/dwelling-context.ts";
import type { ResolvedAsk } from "../../packages/application/src/asking-price.ts";
import { buildBrowseSections, type SortMode, type PrimaryGroup, type buildDecisionView } from "../../packages/application/src/decision-view.ts";

declare const __HOMELENS_WIDGET_VERSION__:string;
// Developer-only local preview opt-in; exact debug reads remain server tools.
const developerDiagnosticsEnabled = new URLSearchParams(window.location.search).get("debug")==="1"||document.documentElement.dataset.previewDebug==="1";

type Importance = "must" | "prefer" | "open";
type Criterion = { id: string; title: string; target: string; importance: Importance; sourceSupport: "unknown" };
type SearchState = { transaction: "buy" | "rent" | "both"; city: string; criteria: Criterion[] };
type DecisionDetail = { caveat?:string; exactValueUnresolved?:boolean; criterion: { id: string; userText: string; target: string; importance: Importance; field: string }; status: "verified" | "contradicted" | "conflicting" | "unknown"; reportStatus?: "source-reported-support"|"source-reported-refutation"|"conflicting-reports"|"descriptive-report"; explanation: string; evidence: { source: { provider: string; reference: string; observedAt: string } }[]; nextAction?: string };
type PropertyDecisionOutput = { property: { address: string; provider: string; sourceId: string }; classification: "confirmed-property-fit" | "known-mismatch" | "needs-verification" | "excluded"; availability: "unknown"; criteria: DecisionDetail[]; dataWarnings: string[] };
type ComparisonOutput = {
  kind: "property-comparison";
  criteria: DecisionDetail["criterion"][];
  properties: PropertyDecisionOutput[];
  rows: { criterion: { id: string; userText: string; target: string; importance: Importance; field: string }; cells: {
    propertyKey: string; status: DecisionDetail["status"]; actual?: number; explanation: string;
    sourceReferences: { provider: string; reference: string; observedAt: string }[]; nextAction?: string
  }[] }[];
  summaries: { propertyKey: string; verifiedMusts: number; contradictedMusts: number;
    unknownMusts: number; conflictingMusts: number; excluded: boolean }[];
  disclosure: string;
};
type RankCriterion = DecisionDetail["criterion"] & { comparison: "at-least" | "at-most" | "requires-verification"; threshold?: number; weight?: number; dwellingScope?:"whole-property"|"main-residence" };
type RankProperty = { address: string; city: string; state: string; source: { url: string; publisher: string; recordId: string; observedAt: string }; bedrooms?: number; bathrooms?: number; squareFeet?: number; garageSpaces?: number; viewClaim?: string; dossier?: { summary?: string; claims: { key: string; label: string; value: string | number | boolean; originalValue?:string|number|boolean; originalUnits?:string; category: string; qualifier: string; sourceText?: string; assessment?: QualitativeAssessment; units?: string; effectiveDate?: string; listingEventId?: string; source: { url: string; publisher: string; recordId: string; observedAt: string } }[]; coordinates?: { latitude: number; longitude: number; source: { url: string; publisher: string; recordId: string; observedAt: string } } }; photo?: { url: string; sourceUrl: string; attribution: string; displayAuthorized: true } };
type RankingOutput = {
  kind: "ranked-sourced-properties";
  photoDelivery?:{allowedOrigins:string[]};
  mapLocations?:MapLocation[];
  criteria: RankCriterion[];
  properties: RankProperty[];
  reviewedAt: string;
  workspace?: { sessionId: string; revision: number; persistence: "process-local"|"local-disk"|"redis"; phase?: "collecting"|"ready"|"partial"; discoveryLimitation?: string };
  transactionIntent?: "buy" | "rent" | "both";
  sourceCorroboration?: {
    propertyAddress: string; propertySourceId: string; propertyPublisher: string;
    criterionId: string; reportedClaims: number; distinctPublishers: number;
    distinctUrls: number; level: "single-publisher" | "multiple-publishers";
    independentlyVerified: false; qualification: string
  }[];
  favorites?:{scope:"workspace-session";propertyIds:string[];disclosure:string};
  schoolResearch?:SchoolResearchPlan;
  investigationPlan?: {
    priority: number; propertyAddress: string; propertySourceId: string; propertyPublisher: string;
    criterionId: string; requirement: string; reason: string;
    task: string; automaticLookupPerformed: false
  }[];
  investigationAttempts?: {
    propertySourceId: string; propertyPublisher: string; criterionId: string;
    outcome: "not-found" | "source-inaccessible"; checkedAt: string
  }[];
  investigationLedger?: {
    propertyAddress: string; propertySourceId: string; propertyPublisher: string; criterionId: string;
    stillUnverified: true;
    evidenceCollected: {
      value: string | number | boolean; qualifier: string; sourceUrl: string;
      publisher: string; observedAt: string
    }[]
  }[];
  searchContext?: SearchContext;
  textPresentation?: {preferenceSummary?:{eligible:number;allPreferencesSupported:number;preferencesUnconfirmedOrNotMet:number};workspaceCapacity?:{limit:number;used:number;remaining:number};radiusScreenings?:{criterionId:string;radius:{anchor:string;distance:number;unit:string};within:number;outside:number;unknown:number;conflicting:number}[];inventoryCoverage?:{summary:string};properties?:{id:string;multiResidenceNotice?:string|null;researchFindings?:{criterionId:string;criterion:string;status:DecisionDetail["status"];text:string;qualifier:string;source:{publisher:string;url:string};kind:"radius"|"assessment"|"related"}[];budgetDifferences?:{criterionId:string;direction:"below"|"above"|"at";difference:number;currency:"USD";currencyAssumed:boolean}[];cityDistance?:{miles:number;from:string;to:string;reference:string}|null;schoolIndices?:number[];observations?:{label:string;value:string|number|boolean;qualifier:string;units:string|null;source:{publisher:string;url:string}}[]}[]};
  decisionSummary?: {revision:number;phase:string;text:string};
  marketStatusAudit?: {total:number;supported:number;counts:Record<string,number>;warnings:{propertyAddress:string;propertySourceId:string;propertyPublisher:string;code:string;status:string;eligibility:string;reason:string}[]};
  handoffWarnings?: {propertyAddress:string;propertyPublisher:string;propertySourceId:string;claimKey:string;code:string;observedValue:string|number|boolean;units:string|null;sourceText:string|null;source:{publisher:string;recordId:string;url:string;observedAt:string};reason:string}[];
  ingestionReceipt?:{receivedFacts:number;provenance:string};
  acquisitionReceipt?:{declaredRecords:number;declaredObservations:number;retained:number;missing:number;ambiguous:number;declaredOmissions:number};
  handoffQuality?:{addressOnlyEntries:string[];zeroObservationEntries:number};
  evidenceExtraction?:{observationCount:number;suppliedEntryCount:number;usableEntryCount:number;zeroObservationEntryCount:number;zeroObservationDiagnostics?:Record<string,number>};
  identityResolution?:{possibleLinks:{sourceRecordIds:string[]}[];groups:{sourceRecordIds:string[];status:string}[]};
  discoveryHandoff?: {counts:{reportedIdentities:number;retainedIdentities:number;missingManifest:number;missingPassTrace:number;traceOnly:number;rawSupplied:number;rawOmittedOnly:number;rawNotReported:number};unlinkedEvidence:{evidenceId:string;reason:string}[];records:{sourceRecordId:string;rawStatus:"supplied"|"omitted"|"not-reported";omittedEvidence:{reason:string}[]}[]};
  discoveryReceipt?: {
    traceReported: boolean; marketCoverage: "unknown"; recordedIdentities: number;
    fullRecords: number; metadataOnly: number; reportedPassIdentities: number | null;
    unaccounted: {publisher: string; recordId: string}[];
    unreportedPassKinds: string[];
    passes: {id: string; kind: string; sourceLabel: string; outcome: string;
      limitation?: string; query?:string; encountered: number; accounted: number}[];
  };
  discoveryAudit?: {
    status: "not-provided" | "caller-reported" | "incomplete";
    discovered: number | null; transmitted: number; retained: number; omitted: number | null;
    candidates: {address:string;identity:string;sourceRecordId?:string;disposition:string;reason:string|null;
      discoveredFields:string[];retainedFields:string[];missingFields:string[];sourceUrl?:string;observedAt?:string}[];
  };
  decisionView?: ReturnType<typeof buildDecisionView> & {counts:{discovered?: number | null; handedOff?: number; distinctSourceIdentities?: number; deduplicatedHomes?: number | null; resolvedProperties?:number; unresolvedIdentities?:number;duplicateSourceRecords?:number}};
  propertyResults?: RankingOutput["results"];
  results: {
    decision: PropertyDecisionOutput;
    eligibility: "eligible" | "needs-verification" | "known-mismatch" | "excluded";
    preferenceFit: { percent: number | null; supportedWeight: number; possibleWeight: number; unresolvedWeight: number };
    source: { url: string; publisher: string; observedAt: string };
    opportunity?: { status: string; actionable: boolean; statusRank: number; transactionKind?:"sale"|"rental"|"both"|"unknown"; diagnostic?:string; statusReports?:{key:string;value:string|number|boolean;qualifier:string;source:{publisher:string;recordId:string;url:string;observedAt:string}}[];
      ageDays: number | null; publisher: string | null;
      observedAt: string | null; sourceUrl: string | null;
      qualifier: "source-reported" };
    canonicalProperty?: {id:string;status:"resolved-reported"|"unresolved";sourceRecordIds:string[];representativeSourceId:string};
    reconciliationGuard?: {physicalFields:string[];priceBlocked:boolean};
    reasons: string[]; askingPrice?: ResolvedAsk; livingArea?: number | null; dwelling?: ReturnType<typeof dwellingContext>; listingTotals?: {bedrooms?:number|null;bathrooms?:number|null;squareFeet?:number|null};
  }[];
};
type SavedComparison = {kind:"saved-home-comparison";workspace:{sessionId:string;revision:number};runtimeReceipt:{version:string;buildCommit:string|null};comparison:{columns:string[];rows:{id:string;sourceUrl:string;cells:string[]}[];notes:string[]};markdown:string;metadataOnly:{address:string;reason?:string}[];unaccounted:unknown[]};
type WidgetBootstrap = {kind:"home-widget-bootstrap";workspace:NonNullable<RankingOutput["workspace"]>;propertyEntries:number;recommended:number};
type ToolResult = { _meta?:{homeLensWidgetData?:unknown}; structuredContent?: FavoriteReceipt | WidgetBootstrap | PropertyDecisionOutput | ComparisonOutput | RankingOutput | SavedComparison | {kind:"workspace-operation-error";message:string;code:string;currentRevision:number|null} };
const $ = <T extends HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error("HomeLens element missing: " + selector);
  return element;
};
const city = $<HTMLInputElement>("#city");
const container = $<HTMLDivElement>("#criteria");
const count = $<HTMLSpanElement>("#criteria-count");
const summary = $<HTMLDivElement>("#summary");
const status = $<HTMLDivElement>("#status");

const newForm = $<HTMLFormElement>("#new-criterion");
// Do not invent or silently carry a demo user’s priorities.
let search: SearchState = { transaction: "buy", city: "", criteria: [] };
let connected = false;
let assessedProperty: PropertyDecisionOutput | undefined;
let comparison: ComparisonOutput | undefined;
let ranking: RankingOutput | undefined;
let rankingBusy = false;
const galleryHeightObservers:ResizeObserver[]=[];
let syncPriceControls: (()=>void)|undefined;
type PropertyGroup = PrimaryGroup | "eligible" | "needs-verification" | "all" | "browse" | "favorites";
let mapWorkspaceId="";
let mapExpanded=true;
let mapEstimates=new Map<string,MapLocation>();
let activePropertyGroup: PropertyGroup = "browse";
let favoriteFeedback = "";
let pendingFavorite:FavoritePending|undefined;
let activeSort: SortMode = "best-match";
let activeWorkspaceIdentity = "";
let requirementsExpanded = false;
let researchExpanded = false;

function updateStatus(message: string, error = false): void {
  status.textContent = message;
  status.setAttribute("role", error ? "alert" : "status");
}
function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string): HTMLElementTagNameMap[K] {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}
function renderCriterion(criterion: Criterion): HTMLElement {
  const card = element("div", "criterion");
  const top = element("div", "criterion-top");
  const title = element("span", "criterion-title", criterion.title);
  top.append(title);
  const controls = element("div", "criterion-controls");
  const importance = element("select");
  importance.setAttribute("aria-label", criterion.title + " importance");
  for (const [value, label] of [["must","Must have"],["prefer","Prefer"],["open","Open"]]) {
    const option = element("option", "", label);
    option.value = value; if (value === criterion.importance) option.selected = true;
    importance.append(option);
  }
  importance.addEventListener("change", () => {
    criterion.importance = importance.value as Importance;
    renderSummary();
  });
  const remove = element("button", "", "×");
  remove.type = "button";
  remove.title = "Remove " + criterion.title;
  remove.setAttribute("aria-label", "Remove " + criterion.title);
  remove.addEventListener("click", () => {
    search.criteria = search.criteria.filter(item => item.id !== criterion.id);
    renderCriteria();
  });
  controls.append(importance, remove);
  top.append(controls);
  const targetWrap = element("div", "criterion-target");
  const target = element("input");
  target.type = "text"; target.maxLength = 100; target.value = criterion.target;
  target.setAttribute("aria-label", criterion.title + " target");
  target.addEventListener("input", () => { criterion.target = target.value; renderSummary(); });
  targetWrap.append(target);
  const meta = element("div", "criterion-meta", "Evidence will be assessed per home");
  card.append(top, targetWrap, meta);
  return card;
}
function renderCriteria(): void {
  container.replaceChildren(...search.criteria.map(renderCriterion));
  count.textContent = search.criteria.length + " items";
  renderSummary();
}
function renderSummary(): void {
  search.city = city.value.trim();
  const chips = [
    (search.transaction === "buy" ? "Buying" : search.transaction === "rent" ? "Renting" : "Buy or rent") + " · " + (search.city || (ranking ? "Multiple locations" : "Choose location")),
    search.criteria.filter(item => item.importance === "must").length + " must-haves",
    search.criteria.filter(item => item.importance === "prefer").length + " preferences"
  ];
  summary.replaceChildren(...chips.map(text => element("span", "", text)));
}
function selectMode(mode: "buy" | "rent" | "both"): void {
  search.transaction = mode;
  renderSummary();
}
/** Decision tools carry the active criteria; never display unrelated fixture defaults. */
function syncDecisionCriteria(items: DecisionDetail["criterion"][]): void {
  search.criteria = items.map(item => ({
    id: item.id,
    title: item.userText.trim() || item.field,
    target: item.target,
    importance: item.importance,
    sourceSupport: "unknown" as const
  }));
  renderCriteria();
}
function evidenceDetails(sources: { provider: string; reference: string; observedAt: string }[], explanation: string, nextAction?: string): HTMLElement {
  const details = element("details", "evidence-details");
  const trigger = element("summary", "", "Evidence & next steps");
  const info = element("div", "evidence-body");
  info.append(element("p", "", explanation));
  if (sources.length) {
    for (const source of sources) info.append(element("p", "helper",
      "Source-reported observation (not independently checked): " + source.provider + "/" +
      source.reference + " · " + source.observedAt));
  } else info.append(element("p", "helper", "No independently verified supporting evidence."));
  if (nextAction) info.append(element("p", "helper", "Next: " + nextAction));
  details.append(trigger, info);
  return details;
}
/** Re-evaluate the same caller-supplied observations. No new discovery or source rewriting. */
async function updateRankedCriteria(items: RankCriterion[]): Promise<void> {
  if (!ranking || rankingBusy || !connected) return;
  rankingBusy = true;
  syncFavoriteControls();
  const original = ranking;
  updateStatus("Updating the HomeLens workspace…");
  $<HTMLSpanElement>("#refresh-status").textContent="Saving filters…";
  try {
    const updates = items.filter(item => original.criteria.find(previous => previous.id === item.id)?.importance !== item.importance);
    const tool = original.workspace
      ? { name: "refine_home_workspace", arguments: {
          sessionId: original.workspace.sessionId,
          expectedRevision: original.workspace.revision,
          presentation:"widget",
          operations: updates.map(item => ({
            type: "set-importance", criterionId: item.id, importance: item.importance
          }))
        } }
      : { name: "rank_sourced_properties", arguments: {
          properties: original.properties, criteria: items, reviewedAt: original.reviewedAt,
          transactionIntent: original.transactionIntent ?? "buy"
        } };
    if (!updates.length && original.workspace) return;
    const output = await app.callServerTool(tool);
    if (output.isError) throw new Error("HomeLens could not update the workspace");
    const updated = (output as ToolResult).structuredContent;
    if (!updated || !("kind" in updated) || updated.kind !== "ranked-sourced-properties")
      throw new Error("Unexpected ranking result");
    if(original.workspace){
      classifyWorkspaceRefresh(original.workspace,ranking?.workspace,updated);
      if(!updated.workspace||updated.workspace.revision<=original.workspace.revision||
        updates.some(item=>updated.criteria.find(c=>c.id===item.id)?.importance!==item.importance))
        throw Error("Filter change not confirmed");
    }
    render(output as ToolResult);
    $<HTMLSpanElement>("#refresh-status").textContent="Filters saved.";
    updateStatus("Priorities updated. Source observations are unchanged.");
  } catch {
    updateStatus("Could not update the ranking. Prior results were preserved. Refresh the workspace if it is stale.", true);
    showTab("exact");
    if (original.workspace) $<HTMLSpanElement>("#refresh-status").textContent = "Filter save not confirmed. Refresh before retrying.";
  } finally {
    rankingBusy = false;
    syncFavoriteControls();
  }
}

/** The active target, not a past sentence ("I prefer..."), names the control. */
function rankCriterionLabel(criterion: RankCriterion): string {
  const number = criterion.threshold?.toLocaleString("en-US");
  const compare = criterion.comparison === "at-most" ? "At most " : "At least ";
  if(number!==undefined&&criterion.field==="askingPrice")return "Purchase price "+compare.toLowerCase()+"$"+number;
  const numericLabels: Record<string,string> = {
    bedrooms: "bedrooms", bathrooms: "bathrooms", squareFeet: "sq ft living area",
    garageSpaces: "garage spaces", lotSize: "sq ft lot", yearBuilt: "year built"
  };
  if (number !== undefined && criterion.field in numericLabels) {
    return compare + number + " " + numericLabels[criterion.field] + (criterion.dwellingScope==="main-residence"&&["bedrooms","bathrooms","squareFeet"].includes(criterion.field)?" in main residence":"");
  }
  return criterion.target.trim() || criterion.userText.trim() || "Requirement";
}
/** Renders the editable criteria rail without participating in ranking logic. */
function renderRankedFilters(current: RankingOutput): HTMLDetailsElement {
  const criteriaPanel = element("div", "compact-evidence-list");
  for (const criterion of current.criteria) {
    const row = element("div", "compact-evidence-row");
    const top = element("div", "evidence-headline");
    const title = rankCriterionLabel(criterion);
    top.append(element("strong", "criterion-title", title));
    const selector = element("select");
    selector.setAttribute("aria-label", title + " importance");
    selector.dataset.rankedCriterion=criterion.id;
    selector.disabled=rankingBusy||!connected;
    for (const [value, label] of [["must", "Must have"], ["prefer", "Good to have"], ["open", "Not needed"]]) {
      const option = element("option", "", label); option.value = value;
      option.selected = criterion.importance === value; selector.append(option);
    }
    selector.addEventListener("change", () => {
      if (!ranking || rankingBusy) return;
      const modified = current.criteria.map(item => item.id === criterion.id
        ? {...item, importance: selector.value as Importance} : item);
      void updateRankedCriteria(modified);
    });
    top.append(selector);
    row.append(top);
    row.setAttribute("title", title);
    criteriaPanel.append(row);
  }
  // Progressive disclosure affects presentation, never evidence collection.
  // Expanding this view reveals cached workspace facts and does not block new
  // host-authorized source investigations or subsequent evidence attachments.
  const criteriaDisclosure = element("details", "on-demand-section criteria-disclosure");
  criteriaDisclosure.open = requirementsExpanded;
  criteriaDisclosure.addEventListener("toggle", () => {
    requirementsExpanded = criteriaDisclosure.open;
  });
  if (current.criteria.length <= 5) criteriaDisclosure.classList.add("criteria-compact");
  criteriaDisclosure.append(element("summary", "",
    "Edit filters (" + current.criteria.filter(c => c.importance !== "open").length + ")"));
  criteriaDisclosure.append(criteriaPanel);
  return criteriaDisclosure;
}

/** Two accessible range handles and exact dollar inputs; no tool calls on drag. */
function renderPurchasePriceRange(current:RankingOutput):HTMLElement {
  const panel=element("details","on-demand-section price-range-panel");
  const initial=priceBounds(current.criteria);
  const money=(value:number)=>"$"+value.toLocaleString("en-US",{maximumFractionDigits:2});
  const summary=initial.minimum!==null&&initial.maximum!==null?money(initial.minimum)+" – "+money(initial.maximum):
    initial.minimum!==null?"From "+money(initial.minimum):initial.maximum!==null?"Up to "+money(initial.maximum):"Any price";
  panel.append(element("summary","","Purchase price · "+summary));
  const values=(current.propertyResults??current.results).flatMap(r=>r.askingPrice?.currency==="USD"&&r.askingPrice.status==="resolved"&&r.askingPrice.amount!==null?[r.askingPrice.amount]:[]);
  const ceiling=Math.max(100000,Math.ceil(Math.max(initial.minimum??0,initial.maximum??0,...values)/100000)*100000);
  const body=element("div","price-range-body");
  const row=element("div","price-range-inputs");
  function control(title:string,value:number|null,fallback:number){
    const label=element("label","price-range-field",title);
    const input=element("input");input.type="text";input.inputMode="decimal";input.placeholder="No limit";input.value=value===null?"":String(value);
    label.append(input);row.append(label);
    const range=element("input");range.type="range";range.min="0";range.max=String(ceiling);range.step="0.01";range.value=String(value??fallback);range.setAttribute("aria-label",title+" slider");
    return {input,range};
  }
  const min=control("Minimum ($)",initial.minimum,0),max=control("Maximum ($)",initial.maximum,ceiling);
  // A shared visible track with two native, independently keyboard-accessible
  // ranges. Pointer capture on the shared control allows either coincident thumb
  // to move outwards, including on touch devices.
  const sliders=element("div","price-range-sliders");
  sliders.setAttribute("role","group");sliders.setAttribute("aria-label","Purchase price range");
  const track=element("div","price-range-track");
  const fill=element("div","price-range-fill");track.append(fill);
  sliders.append(track,min.range,max.range);
  const endpoints=element("div","price-range-endpoints");
  endpoints.append(element("span","","$0"));
  const upperLabel=element("span","","");endpoints.append(upperLabel);
  let pointerId:number|undefined,activeThumb:PriceThumb|undefined,downX=0,coincident=false;
  const targetFor=(thumb:PriceThumb)=>thumb==="minimum"?min:max;
  const setActive=(thumb:PriceThumb,value:number)=>{
    const target=targetFor(thumb);
    target.input.value=String(movePriceThumb(thumb,value,Number(min.range.value),Number(max.range.value),Number(max.range.max)));
    update();
  };
  const pointerPrice=(clientX:number)=>{
    const rect=track.getBoundingClientRect();
    return rect.width>0?priceTrackValue((clientX-rect.left)/rect.width,Number(max.range.max)):0;
  };
  sliders.addEventListener("pointerdown",event=>{
    if(rankingBusy||pointerId!==undefined||event.button!==0)return;
    event.preventDefault();
    pointerId=event.pointerId;downX=event.clientX;
    const value=pointerPrice(event.clientX),low=Number(min.range.value),high=Number(max.range.value);
    const rect=track.getBoundingClientRect(),ceiling=Number(max.range.max);
    const lowX=rect.left+low/ceiling*rect.width,highX=rect.left+high/ceiling*rect.width;
    coincident=Math.abs(lowX-highX)<1&&Math.abs(event.clientX-lowX)<=12;
    activeThumb=coincident?undefined:closestPriceThumb(value,low,high);
    sliders.setPointerCapture(event.pointerId);
    if(activeThumb){
      targetFor(activeThumb).range.focus({preventScroll:true});
      if(Math.abs(event.clientX-(activeThumb==="minimum"?lowX:highX))>12)setActive(activeThumb,value);
    }
  });
  sliders.addEventListener("pointermove",event=>{
    if(rankingBusy||event.pointerId!==pointerId)return;
    if(!activeThumb&&coincident&&Math.abs(event.clientX-downX)>2){
      activeThumb=event.clientX<downX?"minimum":"maximum";
      targetFor(activeThumb).range.focus({preventScroll:true});
    }
    if(activeThumb)setActive(activeThumb,pointerPrice(event.clientX));
  });
  const finishPointer=(event:PointerEvent)=>{
    if(event.pointerId!==pointerId)return;
    pointerId=undefined;activeThumb=undefined;coincident=false;
  };
  sliders.addEventListener("pointerup",finishPointer);sliders.addEventListener("pointercancel",finishPointer);
  sliders.addEventListener("lostpointercapture",finishPointer);
  for(const thumb of ["minimum","maximum"] as const){
    const input=targetFor(thumb).range;
    input.addEventListener("keydown",event=>{
      if(rankingBusy)return;
      const change=event.shiftKey?10000:1000;
      const delta=event.key==="ArrowLeft"||event.key==="ArrowDown"?-change:event.key==="ArrowRight"||event.key==="ArrowUp"?change:0;
      if(delta){event.preventDefault();setActive(thumb,Number(input.value)+delta);}
    });
  }
  const status=element("p","helper","Leave a value blank for no limit. Applies to saved homes only.");status.setAttribute("role","status");
  const apply=element("button","property-group-button","Apply price range");apply.type="button";
  let requestingSearch=false;
  const update=(resetStatus=true)=>{
    const bounds=parsePriceBounds(min.input.value,max.input.value);
    const high=Math.max(ceiling,bounds?.minimum??0,bounds?.maximum??0);
    min.range.max=max.range.max=String(high);
    if(bounds){
      min.range.value=String(bounds.minimum??0);max.range.value=String(bounds.maximum??high);
      min.range.setAttribute("aria-valuetext",bounds.minimum===null?"No minimum":money(bounds.minimum));
      max.range.setAttribute("aria-valuetext",bounds.maximum===null?"No maximum":money(bounds.maximum));
      min.range.setAttribute("aria-valuemax",max.range.value);max.range.setAttribute("aria-valuemin",min.range.value);
      fill.style.left=(Number(min.range.value)/high*100)+"%";
      fill.style.right=(100-Number(max.range.value)/high*100)+"%";
    }
    upperLabel.textContent=money(high);
    apply.disabled=!bounds||rankingBusy||!connected||!current.workspace||
      (bounds.minimum===initial.minimum&&bounds.maximum===initial.maximum);
    for(const control of [min.input,max.input,min.range,max.range])control.disabled=rankingBusy;
    more.disabled=requestingSearch||rankingBusy||!connected||!current.workspace||!bounds||!samePriceBounds(bounds,initial);
    if(resetStatus)status.textContent=bounds?"Leave a value blank for no limit. Applies to saved homes only.":"Enter valid dollar amounts with minimum no greater than maximum.";
  };
  min.input.addEventListener("input",()=>update());max.input.addEventListener("input",()=>update());
  min.range.addEventListener("input",()=>{min.input.value=String(Math.min(Number(min.range.value),Number(max.range.value)));update();});
  max.range.addEventListener("input",()=>{max.input.value=String(Math.max(Number(max.range.value),Number(min.range.value)));update();});
  apply.addEventListener("click",async()=>{
    const bounds=parsePriceBounds(min.input.value,max.input.value),workspace=ranking?.workspace;
    if(!bounds||!workspace||rankingBusy||!connected||workspace.sessionId!==current.workspace?.sessionId||ranking?.transactionIntent!=="buy")return;
    rankingBusy=true;apply.textContent="Applying price range…";apply.setAttribute("aria-busy","true");
    syncFavoriteControls();status.textContent="Saving range and re-ranking saved homes…";
    try{
      const outcome=await persistPriceRange(workspace.sessionId,workspace.revision,bounds,
        ()=>app.callServerTool({name:"refine_home_workspace",arguments:{sessionId:workspace.sessionId,expectedRevision:workspace.revision,presentation:"widget",operations:[{type:"set-purchase-price-range",...bounds}]}},{timeout:15000}),
        ()=>app.callServerTool({name:"get_home_workspace",arguments:{sessionId:workspace.sessionId,presentation:"widget"}},{timeout:15000}));
      if(ranking?.workspace?.sessionId!==workspace.sessionId)return;
      rankingBusy=false;
      const latest=(outcome.result as ToolResult|undefined)?.structuredContent;
      if(latest&&"kind" in latest&&latest.kind==="ranked-sourced-properties"&&latest.workspace&&latest.workspace.revision>=ranking.workspace.revision){
        try{render(outcome.result as ToolResult);}
        catch{status.textContent=outcome.saved?"Range saved, but display refresh failed. Refresh saved results.":"Display refresh failed. Refresh saved results.";return;}
      }
      const panel=document.querySelector<HTMLDetailsElement>(".price-range-panel");
      if(panel){
        panel.open=true;
        if(!outcome.saved){
          const inputs=panel.querySelectorAll<HTMLInputElement>(".price-range-inputs input");
          if(inputs[0]&&inputs[1]){
            inputs[0].value=bounds.minimum===null?"":String(bounds.minimum);
            inputs[1].value=bounds.maximum===null?"":String(bounds.maximum);
            inputs[0].dispatchEvent(new Event("input"));
          }
        }
        const feedback=panel.querySelector<HTMLElement>("[role=status]");
        if(feedback)feedback.textContent=outcome.message;
      }
    }finally{
      rankingBusy=false;apply.textContent="Apply price range";apply.removeAttribute("aria-busy");syncFavoriteControls();
    }
  });
  const more=element("button","secondary","Find more homes in saved range");more.type="button";
  more.addEventListener("click",async()=>{
    const workspace=ranking?.workspace;
    if(!connected||rankingBusy||!workspace||workspace.sessionId!==current.workspace?.sessionId)return;
    const bounds=parsePriceBounds(min.input.value,max.input.value);
    if(!bounds||bounds.minimum!==initial.minimum||bounds.maximum!==initial.maximum){status.textContent="Apply your price range first, then find additional homes.";return;}
    requestingSearch=true;more.disabled=true;more.textContent="Requesting additional homes…";more.setAttribute("aria-busy","true");
    status.textContent="Sending discovery request to ChatGPT…";
    try{
      const rangeText=(bounds.minimum===null?"no minimum":"minimum $"+bounds.minimum)+(bounds.maximum===null?", no maximum":", maximum $"+bounds.maximum);
      const sent=await app.sendMessage({role:"user",content:[{type:"text",text:"Find additional homes within my saved HomeLens purchase price range ("+rangeText+"), workspace "+workspace.sessionId+" revision "+workspace.revision+". Keep all existing properties, favorites, evidence and other criteria. Search only for additional candidates using normal bounded ChatGPT discovery; add them to this same workspace with refine_home_workspace ingest-discovery, never start a new workspace. Re-rank all saved properties under the active criteria. Do not open another widget."}]});
      if(sent.isError)throw new Error("Message not accepted");
      status.textContent="Search requested in chat. Refresh saved results when discovery finishes.";
    }catch{status.textContent="Could not request additional homes. Ask in chat to find more within the saved range.";}
    finally{requestingSearch=false;more.textContent="Find more homes in saved range";more.removeAttribute("aria-busy");update(false);}
  });
  body.append(row,sliders,endpoints,apply,more,status);panel.append(body);syncPriceControls=()=>{if(panel.isConnected)update(false);};update();return panel;
}

function visibleFavoriteIds():Set<string>{
  return new Set(displayedFavoriteIds(ranking?.favorites?.propertyIds??[],ranking?.workspace,pendingFavorite));
}
function updateHeart(heart:HTMLButtonElement,selected:boolean):void{
  heart.textContent=selected?"♥":"♡";
  heart.setAttribute("aria-label",(selected?"Remove from favorites: ":"Add to favorites: ")+(heart.dataset.favoriteAddress??""));
  heart.setAttribute("aria-pressed",String(selected));
  heart.disabled=rankingBusy||!connected;
  const saving=Boolean(pendingFavorite&&pendingFavorite.propertyId===heart.dataset.favoriteId);
  if(saving){heart.setAttribute("aria-busy","true");heart.title="Saving favorite…";}
  else{heart.removeAttribute("aria-busy");heart.title=selected?"Remove from favorites":"Add to favorites";}
}
/** Update only the hearts and count in the browse view. No gallery teardown,
 * scroll reset, ranking computation or provider call for optimistic feedback. */
function syncFavoriteControls():void{
  syncPriceControls?.();
  const refreshButton=document.querySelector<HTMLButtonElement>("#refresh-results");
  if(refreshButton)refreshButton.disabled=rankingBusy||!connected||!ranking?.workspace;
  document.querySelectorAll<HTMLSelectElement>("[data-ranked-criterion]").forEach(control=>control.disabled=rankingBusy||!connected);
  const ids=visibleFavoriteIds();
  document.querySelectorAll<HTMLButtonElement>(".property-favorite-button").forEach(heart=>updateHeart(heart,ids.has(heart.dataset.favoriteId??"")));
  const filter=document.querySelector<HTMLButtonElement>(".favorites-filter");
  const favoriteCount=(ranking?.propertyResults??ranking?.results??[]).filter(r=>matchesTransaction(r,ranking?.transactionIntent??"buy")&&ids.has(r.canonicalProperty?.id??JSON.stringify([r.decision.property.provider,r.decision.property.sourceId]))).length;
  if(filter)filter.textContent=activePropertyGroup==="favorites"?"Back to recommendations · "+favoriteCount+" saved":"♥ Favorites · "+favoriteCount;
  const status=document.querySelector<HTMLElement>(".favorite-status");
  if(status)status.textContent=favoriteFeedback;
  $<HTMLElement>("#results").dataset.workspaceRevision=String(ranking?.workspace?.revision??"");
}
async function saveFavorite(propertyId:string,favorite:boolean):Promise<void>{
  if(!ranking?.workspace||!ranking.favorites||!connected||rankingBusy)return;
  const workspace=ranking.workspace, saved=[...ranking.favorites.propertyIds];
  const pending:FavoritePending={workspace,propertyId,favorite};
  pendingFavorite=pending;
  rankingBusy=true;
  favoriteFeedback="Saving favorite…";
  const filteredAtStart=activePropertyGroup==="favorites";
  syncFavoriteControls();
  if(filteredAtStart){renderRanking();document.querySelector<HTMLButtonElement>(".favorites-filter")?.focus({preventScroll:true});}
  let confirmed=false;
  try{
    const outcome=await persistFavorite(pending,saved,
      ()=>app.callServerTool({name:"refine_home_workspace",arguments:{sessionId:workspace.sessionId,expectedRevision:workspace.revision,
        presentation:"favorite-receipt",operations:[{type:"set-favorite",propertyId,favorite}]}},{timeout:15000}),
      ()=>app.callServerTool({name:"get_home_workspace",arguments:{sessionId:workspace.sessionId,presentation:"widget"}},{timeout:15000}));
    if(ranking?.workspace?.sessionId!==workspace.sessionId)return;
    if(outcome.receipt&&ranking.workspace.revision===workspace.revision){
      ranking={...ranking,workspace:{...ranking.workspace,revision:outcome.receipt.workspace.revision},favorites:outcome.receipt.favorites};
      confirmed=true;
    }else if(outcome.result){
      const latest=(outcome.result as ToolResult).structuredContent;
      if(latest&&"kind" in latest&&latest.kind==="ranked-sourced-properties"&&latest.workspace&&latest.workspace.revision>=ranking.workspace.revision){
        // A recovery read can include other changes. Hydrate the complete
        // authoritative snapshot rather than patching only favorite membership.
        pendingFavorite=undefined;rankingBusy=false;
        render(outcome.result as ToolResult);
        confirmed=outcome.confirmed;
      }
    }else if(ranking.workspace.revision>workspace.revision){
      confirmed=ranking.favorites?.propertyIds.includes(propertyId)===favorite;
    }
    favoriteFeedback=confirmed?(favorite?"Added to favorites.":"Removed from favorites."):outcome.message;
  }catch{
    if(ranking?.workspace?.sessionId===workspace.sessionId)favoriteFeedback="Could not update favorites display. Refresh saved results.";
  }finally{
    const sameWorkspace=ranking?.workspace?.sessionId===workspace.sessionId;
    pendingFavorite=undefined;
    rankingBusy=false;
    if(sameWorkspace&&activePropertyGroup==="favorites"&&!confirmed)renderRanking();
    // On success the optimistic cards already reflect the receipt; on failure
    // the original acknowledged set is restored, without claiming a save.
    if(sameWorkspace)syncFavoriteControls();
    else if(ranking?.workspace)syncFavoriteControls();
  }
}

function galleryInset(scroller:HTMLElement):number {
  return Number.parseFloat(getComputedStyle(scroller).scrollPaddingLeft)||0;
}
function galleryScrollLeft(scroller:HTMLElement,card:HTMLElement):number {
  return scroller.scrollLeft+galleryCardDelta(card.getBoundingClientRect().left,scroller.getBoundingClientRect().left,galleryInset(scroller));
}

function renderRanking(): void {
  if (!ranking) return;
  for(const observer of galleryHeightObservers.splice(0))observer.disconnect();
  const results = $<HTMLDivElement>("#results");
  const currentSession=ranking.workspace?.sessionId;
  function makeVerificationAction(prompt:ExplorePrompt){
    const group=element("div","verification-controls");
    const button=element("button","secondary",prompt.label);
    button.type="button";button.disabled=!connected;
    const feedback=element("p","helper","");
    feedback.setAttribute("aria-live","polite");
    button.addEventListener("click",async()=>{
      const workspace=ranking?.workspace;
      if(!workspace||workspace.sessionId!==currentSession||!connected||rankingBusy)return;
      button.disabled=true;
      feedback.textContent="Sending request to chat…";
      try{
        const sent=await app.sendMessage({role:"user",content:[{type:"text",text:prompt.request+" Workspace "+workspace.sessionId+" revision "+workspace.revision+"."}]});
        if(sent.isError)throw new Error("Message not accepted");
        feedback.textContent="Request sent. Select HomeLens in chat and retry if needed. Refresh after verification.";
      }catch{
        feedback.textContent="Could not send the verification request. Please retry.";
      }finally{
        button.disabled=!connected||ranking?.workspace?.sessionId!==currentSession;
      }
    });
    group.append(button,feedback);return group;
  }
  const previousCards:CardViewState[]=[];
  if(currentSession&&results.dataset.workspaceSessionId===currentSession&&results.dataset.activePropertyGroup===activePropertyGroup){
    for(const scroller of Array.from(results.querySelectorAll<HTMLElement>(".property-carousel"))){
      const propertyId=scroller.dataset.activePropertyId;
      const card=Array.from(scroller.children).find(c=>(c as HTMLElement).dataset.propertyId===propertyId);
      if(!propertyId||!card)continue;
      previousCards.push({propertyId,gallery:scroller.getAttribute("aria-label")??"",
        detailsOpen:!!card.querySelector("details.evidence-details[open]:not([hidden])"),
        schoolsOpen:!!card.querySelector("details.card-school-details[open]"),
        mapOpen:!!card.querySelector('[data-map-property-id][aria-expanded="true"]')});
    }
  }
  const canonicalCards=ranking.propertyResults??ranking.results;
  const possibleLinks=ranking.identityResolution?.possibleLinks??[];
  const possibleRecordIds=new Set(possibleLinks.flatMap(link=>link.sourceRecordIds));
  const recordKey=(r:RankingOutput["results"][number])=>JSON.stringify([r.decision.property.provider,r.decision.property.sourceId]);
  
  const notice = element("p", "helper",
    "Property facts are caller-supplied, not independently checked. " +
    "Listing availability is only source-reported when attributed.");
  const criteriaDisclosure = renderRankedFilters(ranking);
  // Swipeable horizontal selection. A photo is only rendered if the explicit
  // handoff includes an authorized image URL. Never infer a photo from an address.
  const transactionCounts = {sale: 0, rental: 0, both: 0, unknown: 0};
  const classifyResult = transactionKind;
  for (const result of canonicalCards) transactionCounts[classifyResult(result)]++;
  // Display the saved conversational intent; opposite transactions remain archived.
  const intent = ranking.transactionIntent ?? "buy";
  const transactionVisible = canonicalCards.filter(result=>matchesTransaction(result,intent));
  const view = ranking.decisionView;
  const identity = (r:RankingOutput["results"][number]) =>
    r.canonicalProperty?.id??JSON.stringify([r.decision.property.provider,r.decision.property.sourceId]);
  const lookup = new Map(transactionVisible.map(r=>[identity(r),r]));
  const fromIds=(ids:readonly string[])=>ids.map(id=>lookup.get(id)).filter((r):r is RankingOutput["results"][number]=>!!r);
  if (view && !view.availableModes.includes(activeSort)) activeSort="best-match";
  const recommended = view ? fromIds(view.orders[activeSort] ?? view.groups.recommended) :
    transactionVisible.filter(r=>r.opportunity?.actionable && r.eligibility==="eligible");
  const groupLabels:Record<PrimaryGroup,string> = {
    recommended:"Matches", unverified:"Worth a look", excluded:"Excluded", "known-mismatch":"Falls short",sold:"Sold",
    "off-market":"Off market",pending:"Pending","unknown-status":"Availability unclear",
    "other-transaction":"Other transaction", "proposed-or-land-only":"Projects / land"
  };
  const sections: {id:PropertyGroup;label:string;items:RankingOutput["results"]}[] =
    view ? [
      {id:"recommended",label:groupLabels.recommended,items:recommended},
      ...(["unverified","known-mismatch","excluded","pending","unknown-status","other-transaction","proposed-or-land-only","sold","off-market"] as const)
        .map(id=>({id,label:groupLabels[id],items:fromIds(view.groups[id]??[])})),
      {id:"eligible",label:"All requirements supported",items:transactionVisible.filter(r=>r.eligibility==="eligible")},
      {id:"needs-verification",label:"Needs evidence",items:transactionVisible.filter(r=>r.eligibility==="needs-verification")},
      {id:"all",label:"All saved",items:transactionVisible}
    ] : [
      {id:"recommended",label:"Matches",items:recommended},
      {id:"eligible",label:"All requirements supported",items:transactionVisible.filter(r=>r.eligibility==="eligible")},
      {id:"needs-verification",label:"Needs evidence",items:transactionVisible.filter(r=>r.eligibility==="needs-verification")},
      {id:"known-mismatch",label:"Falls short",items:transactionVisible.filter(r=>r.eligibility==="known-mismatch"||r.eligibility==="excluded")},
      {id:"all",label:"All saved",items:transactionVisible}
    ];
  // Use the canonical browse projection, including the non-recommended
  // remainder. Reapply only the chosen recommendation sort; old payloads
  // without browse metadata use the same pure projection and safe fallback.
  const favoriteIds=visibleFavoriteIds();
  if(ranking.favorites)sections.push({id:"favorites",label:"Favorites",items:transactionVisible.filter(r=>favoriteIds.has(identity(r)))});
  const browsePlan=view?.browse??buildBrowseSections(view?.groups??{recommended:recommended.map(identity)},
    view?.consumer,canonicalCards.map(identity),recommended.map(identity));
  const numbers=propertyNumbers(browsePlan.flatMap(section=>section.ids).filter(id=>lookup.has(id)));
  const browseSections=browsePlan.map(section=>({...section,items:["top","recommended-details"].includes(section.id)?recommended.filter(r=>section.ids.includes(identity(r))):fromIds(section.ids)}))
    .filter(section=>section.items.length);
  if(activePropertyGroup!=="browse" && !sections.some(s=>s.id===activePropertyGroup&&(s.items.length||s.id==="favorites")))activePropertyGroup="browse";
  const availableSection=sections.find(section=>section.id===activePropertyGroup);
  const gallerySections=withHistoricalGalleryLast(activePropertyGroup==="browse"?browseSections:
    availableSection?[{...availableSection,description:""}]:[],r=>r.opportunity?.status);
  const visibleResults=gallerySections.flatMap(s=>s.items);
  const extraFilters=element("details","extra-filters");
  extraFilters.append(element("summary","","Homes & filters · "+transactionVisible.length+" shown"));
  const extraGroups=element("div","property-groups");
  const browseButton=element("button","property-group-button","Recommendations");
  browseButton.type="button";
  browseButton.setAttribute("aria-pressed",String(activePropertyGroup==="browse"));
  browseButton.addEventListener("click",()=>{activePropertyGroup="browse";renderRanking();});
  extraGroups.append(browseButton);
  for(const section of sections){
    if(!section.items.length||section.id==="favorites")continue;
    const tab=element("button","property-group-button",section.label+" · "+section.items.length);
    tab.type="button";
    tab.dataset.propertyGroup=section.id;
    tab.setAttribute("aria-pressed",String(section.id===activePropertyGroup));
    tab.addEventListener("click",()=>{activePropertyGroup=section.id;renderRanking();});
    extraGroups.append(tab);
  }
  extraFilters.append(extraGroups);
  extraFilters.open=false;

  // A compact, source-attributed decision brief. It never replaces the
  // complete cards/dossier or asserts that a listing is still available.
  const decisionBrief = element("section", "decision-brief");
  

  const sortControls=element("div","gallery-controls");
  const sortLabel=element("label","","Sort matches");
  const sortSelect=element("select","property-sort");
  sortSelect.id="property-sort";
  sortLabel.htmlFor=sortSelect.id;
  const sortLabels:Record<SortMode,string>={"best-match":"Best Match","best-value":"Best Value (asking price / sq ft)",
    "lowest-price":"Lowest Price","most-space":"Most Living Space"};
  for(const mode of view?.availableModes ?? ["best-match"] as const){
    const option=element("option","",sortLabels[mode]); option.value=mode; sortSelect.append(option);
  }
  sortSelect.value=activeSort;
  sortSelect.disabled=recommended.length===0;
  sortSelect.addEventListener("change",()=>{activeSort=sortSelect.value as SortMode;activePropertyGroup="browse";renderRanking();});
  sortControls.append(sortLabel,sortSelect);
  const heading = element("strong", "explorer-count", activePropertyGroup==="browse" ? (recommended.length ? recommended.length + (recommended.length===1?" eligible home":" eligible homes") : "No exact matches yet") : availableSection?.label ?? "Saved homes");
  const fmtAsk=(price:ResolvedAsk)=>new Intl.NumberFormat("en-US",{style:"currency",currency:price.currency!,maximumFractionDigits:0}).format(price.amount!);
  const decisionNote = element("p","consumer-result-note",
    transactionVisible.length+" saved "+(transactionVisible.length===1?"home":"homes")+" · "+
    recommended.length+" meeting must-haves · "+browsePlan.filter(section=>section.id==="top").reduce((n,section)=>n+section.ids.filter(id=>recommended.some(r=>identity(r)===id)).length,0)+" with all stated preferences supported.");
  const needsVerification=browsePlan.find(section=>section.id==="closer-look")?.ids.length??0;
  if(needsVerification)decisionNote.append(element("span","consumer-capacity-note"," · "+needsVerification+" need verification (not recommended)."));
  const capacity=ranking.textPresentation?.workspaceCapacity;
  if(capacity&&capacity.remaining===0)decisionNote.append(element("span","consumer-capacity-note"," · Workspace full ("+capacity.used+"/"+capacity.limit+" source identities); new records cannot be added."));
  decisionBrief.append(element("p","helper",view?.presentation?.headline ?? "Ranking is based on reported listing details."));
  const opportunityPolicy = element("p", "helper",view?.policy ??
    "Physical fit, preferences and source-reported opportunity determine order. Availability remains unconfirmed.");
  const list = element("div", "property-carousel");
  list.setAttribute("aria-label", "Ranked property cards; scroll horizontally to view more");
  list.setAttribute("tabindex", "0");
  let openPropertyMap=(_id:string,_locate=true)=>{};
  let closePropertyMapOnSwipe=(_id:string)=>{};
  const propertyPanels=new Map<string,{panel:HTMLElement;mapDock:HTMLElement;details:HTMLDetailsElement;button:HTMLButtonElement;setDetails:(open:boolean)=>void}>();
  const allowedPhoto=(photo:NonNullable<RankProperty["photo"]>)=>!ranking?.photoDelivery||ranking.photoDelivery.allowedOrigins.includes(new URL(photo.url).origin);
  const photoFor=(result:RankingOutput["results"][number])=>selectAuthorizedPhoto(
    ranking!.properties.filter(p=>p.photo&&allowedPhoto(p.photo)),recordKey(result),result.canonicalProperty)??selectAuthorizedPhoto(
    ranking!.properties,recordKey(result),result.canonicalProperty);

  for (const result of visibleResults) {
    const property = ranking.properties.find(item =>
      item.source.publisher === result.decision.property.provider &&
      item.source.recordId === result.decision.property.sourceId);
    const card = element("article", "property-card");
    card.dataset.propertyId=identity(result);
    const canonicalSection=browsePlan.find(section=>section.ids.includes(identity(result)));
    card.dataset.cardTone=propertyCardTone(canonicalSection?.id,result.opportunity?.status,recommended.some(r=>identity(r)===identity(result)));
    const media = element("div", "property-media");
    const photo=photoFor(result);
    const renderPhotoFallback=(reason:"blocked"|"failed")=>{
      media.replaceChildren();media.classList.add("property-media-compact");
      const placeholder=element("div","property-photo-placeholder");
      placeholder.append(element("p","helper",reason==="failed"?"Saved photo could not load here.":"Saved photo host is not enabled for this widget."));
      const openSource=element("a","","View listing photos");openSource.href=photo?.sourceUrl??result.source.url;
      openSource.target="_blank";openSource.rel="noopener noreferrer";placeholder.append(openSource);
      media.append(placeholder);
    };
    const blocked=photo&&!allowedPhoto(photo);
    if(photo&&!blocked){
      const img=element("img","property-photo");
      img.src=photo.url;img.alt="Property photograph supplied for "+result.decision.property.address;
      img.loading="lazy";img.referrerPolicy="no-referrer";
      img.addEventListener("error",()=>renderPhotoFallback("failed"),{once:true});
      const attribution=element("a","photo-attribution","Photo: "+photo.attribution);
      attribution.href=photo.sourceUrl;attribution.target="_blank";attribution.rel="noopener noreferrer";
      media.append(img,attribution);
    }else if(blocked)renderPhotoFallback("blocked");
    if(photo)card.append(media);
    const content = element("div", "property-card-content");
    const technical = element("div", "property-technical");

    const claims = property?.dossier?.claims ?? [];
    const { purchase: purchasePrices, rental: rentalPrices } = groupReportedPrices(claims);
    const prices = [...purchasePrices, ...rentalPrices];
    const propertyPresentation=ranking.textPresentation?.properties?.find(p=>p.id===identity(result));
    const highlights = claims.filter(claim => (["feature", "condition", "neighborhood"].includes(claim.category)||
      (claim.key==="sourceFact"&&!claimSemantic(claim)&&!/(?:school|rating|distance|miles|grade|price|rent|status|bedrooms?|bathrooms?|square feet|sqft|living area|property type|address)/i.test(claim.label))) &&
      !claim.assessment && claim.qualifier==="reported"&&!/school|rating/i.test(claim.label));
    const renderClaimValue = (claim: typeof claims[number]) => {
      const currency = claim.units?.trim().toUpperCase();
      if ((claim.category === "price" || claim.category === "rental") &&
          typeof claim.value === "number" && currency &&
          /^[A-Z]{3}$/.test(currency)) {
        try {
          return new Intl.NumberFormat("en-US", { style: "currency", currency,
            maximumFractionDigits: 0 }).format(claim.value);
        } catch { /* retain the attributed raw number on invalid currency codes */ }
      }
      if (typeof claim.value === "number") return claim.value.toLocaleString("en-US") +
        (claim.units ? " " + claim.units : "");
      return String(claim.value) + (claim.units ? " " + claim.units : "");
    };

    const head = element("div", "evidence-headline");
    const transactionKind = classifyResult(result);
    const transactionLabel = transactionKind === "sale" ? "Purchase candidate" :
      transactionKind === "rental" ? "Rental candidate" :
      transactionKind === "both" ? "Sale or rental candidate" : "Transaction type unconfirmed";
    const address = element("a", "property-address", result.decision.property.address);
    address.href = result.source.url; address.target = "_blank"; address.rel = "noopener noreferrer";
    const recommendedCard=recommended.some(r=>identity(r)===identity(result));
    const eligibility = result.eligibility === "eligible" ? (recommendedCard?"Meets requirements":"Requirements supported · not recommended") :
      result.eligibility === "needs-verification" ? "Needs a closer look" :
      result.eligibility === "known-mismatch" ? "Falls short" : "Excluded";
    const addressRow=element("div","favorite-address-row");
    const number= numbers.get(identity(result));
    if(number!==undefined)addressRow.append(element("span","property-number",String(number)));
    addressRow.append(address);
    if(ranking.favorites&&ranking.workspace){
      const id=identity(result),selected=favoriteIds.has(id);
      const heart=element("button","property-favorite-button",selected?"♥":"♡");heart.type="button";heart.dataset.favoriteId=id;
      heart.dataset.favoriteAddress=result.decision.property.address;
      updateHeart(heart,selected);
      heart.addEventListener("click",()=>void saveFavorite(id,heart.getAttribute("aria-pressed")!=="true"));addressRow.append(heart);
    }
    const locality=[property?.city,property?.state].filter(Boolean).join(", ");
    head.append(addressRow);
    if(locality&&!result.decision.property.address.toLowerCase().includes(locality.toLowerCase()))head.append(element("p","card-locality",locality));
    const statusRow=element("div","consumer-status-row");
    if(!recommendedCard||!result.decision.criteria.some(d=>d.criterion.importance==="must"))statusRow.append(element("span", "property-eligibility eligibility-" + (result.eligibility==="eligible"&&!recommendedCard?"needs-verification":result.eligibility), eligibility));
    if(result.canonicalProperty?.status==="unresolved" && possibleRecordIds.has(recordKey(result)))technical.append(element("span","helper","Possible duplicate · identity unresolved"));
    content.append(head);
    
    if (!result.opportunity) statusRow.append(element("p", "property-market", transactionLabel));
    else if(transactionKind==="unknown")technical.append(element("p","property-market",transactionLabel));
    if (result.dwelling?.scope==="proposed-or-land-only")
      content.append(element("p","property-warning","Source describes project or land only; not an existing-home recommendation."));
    const scopeDescription=result.dwelling&&dwellingDescription(result.dwelling);
    if(scopeDescription) technical.append(element("p","property-facts",scopeDescription));
    if(propertyPresentation?.multiResidenceNotice)content.append(element("p","property-warning consumer-scope-warning",propertyPresentation.multiResidenceNotice));
    const links=propertySourceLinks({...result.source,recordId:result.decision.property.sourceId},result.canonicalProperty?.sourceRecordIds,ranking.properties,ranking.results);
    if (result.opportunity) {
      const o = result.opportunity;
      const description = o.status === "active-reported" ? "Active · type unclear" :
        o.status === "sale-reported" ? "For sale" :
        o.status === "rental-reported" ? "For rent" :
        o.status === "both-reported" ? "For sale or rent" :
        o.status === "pending" ? "Pending" :
        o.status === "sold" ? "Sold" :
        o.status === "off-market" ? "Off market" :
        o.status === "conflicting" ? "Conflicting listing-status reports" :
        "Availability not established";
      statusRow.append(element("p","property-opportunity"+
        (o.status==="conflicting"?" opportunity-conflicting":
          o.status==="sold"||o.status==="off-market"||o.status==="pending"?" opportunity-stale":""),
        description));
      if (o.sourceUrl) {
        const ref = element("a", "", "Listing source");
        ref.href = o.sourceUrl; ref.target = "_blank";
        ref.rel = "noopener noreferrer";
        technical.append(ref);
      }
      if(o.status==="conflicting" || o.status==="unknown" || o.status==="active-reported"){
        const warning=ranking!.marketStatusAudit?.warnings.find(w=>w.propertySourceId===result.decision.property.sourceId && w.propertyPublisher===result.decision.property.provider);
        if(warning && o.status==="conflicting") technical.append(element("p","property-warning",warning.reason));
        if(o.status==="conflicting") {
          const evidence=element("details","evidence-body");
          evidence.append(element("summary","","Conflicting status observations"));
          for(const report of o.statusReports??[]){
            const row=element("p","helper",String(report.value)+" · "+report.qualifier+" · ");
            const link=element("a","",report.source.publisher);link.href=report.source.url;link.target="_blank";link.rel="noopener noreferrer";row.append(link);evidence.append(row);
          }
          technical.append(evidence);
        }
      }
    }
    const sourceFeedback=element("p","helper");sourceFeedback.hidden=true;sourceFeedback.setAttribute("role","status");
    const bindListingLink=(anchor:HTMLAnchorElement,url:string)=>{
      anchor.href=url;anchor.target="_blank";anchor.rel="noopener noreferrer";
      let nativeFallback=false;
      anchor.addEventListener("click",async event=>{
        if(!connected||nativeFallback||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();event.stopPropagation();
        try{const response=await app.openLink({url});if(response.isError)throw Error("Link unavailable");}
        catch{nativeFallback=true;sourceFeedback.hidden=false;sourceFeedback.textContent="Could not open the link through ChatGPT. Tap again to open directly.";}
      });
    };
    const statusLabels:Record<string,string>={"sale-reported":"For sale","rental-reported":"For rent","both-reported":"Sale or rent","active-reported":"Active · type unclear",pending:"Pending",sold:"Sold","off-market":"Off market",conflicting:"Conflicting",unknown:"Availability unclear"};
    const renderSourceLinks=(label:string,items:typeof links)=>{
      if(!items.length)return;
      const group=element("div","property-source-links");
      group.append(element("strong","",label));
      const grid=element("div","property-source-grid");
      for(const link of items){
        const anchor=element("a","property-source-link");
        const publisher=link.publishers.join(" / ");
        bindListingLink(anchor,link.url);
        anchor.setAttribute("aria-label","Open "+publisher+" · "+link.statuses.map(status=>statusLabels[status]??(label==="Additional status evidence"?status:"Availability unclear")).join(" · "));
        const title=element("strong","property-source-title",publisher);
        anchor.append(title,element("span","helper",link.statuses.map(status=>statusLabels[status]??(label==="Additional status evidence"?status:"Availability unclear")).join(" · ")));
        grid.append(anchor);
      }
      group.append(grid);
      (label==="Additional status evidence"?technical:content).append(group);
    };
    if(links.length>1)renderSourceLinks("Listing sources",links);
    const memberIds=new Set(result.canonicalProperty?.sourceRecordIds??[recordKey(result)]);
    const statusReports=ranking.results.filter(member=>memberIds.has(recordKey(member))).flatMap(member=>member.opportunity?.statusReports??[]);
    renderSourceLinks("Additional status evidence",additionalStatusSourceLinks(links,statusReports));
    content.append(sourceFeedback);
    const why=view?.presentation?.explanations.find(item=>item.id===identity(result));
    if(why && why.group!=="recommended" && why.reasons.length){
      const reasonPanel=element("details","evidence-body");
      reasonPanel.append(element("summary","","Why not recommended"));
      reasonPanel.open=false;
      for(const reason of why.reasons) reasonPanel.append(element("p","helper",reason.message));
      technical.append(reasonPanel);
    }
    // A property may genuinely be offered for both sale and rent. Display
    // both reported amounts, independently, instead of choosing one and
    // silently hiding the other. All other claims remain in the evidence dossier.
    const formatObservationDate = (iso: string): string =>
      new Date(iso).toLocaleDateString("en-US", {year:"numeric", month:"short", day:"numeric", timeZone:"UTC"})+" (UTC)";
    // Preserve every distinct observation and show the most recently OBSERVED
    // price first, not a claim that it is currently available or the latest listing.
    // Historical figures remain in the dossier and a compact earlier-prices summary.
    const renderPriceHistory = (claims: typeof prices, rental: boolean): void => {
      if (!claims.length) return;
      const sorted = [...claims].sort((a, b) =>
        b.source.observedAt.localeCompare(a.source.observedAt));
      const newest = sorted[0];
      const currency = newest.units?.trim().toUpperCase();
      const priceText = (claim: typeof prices[number]) => renderClaimValue(claim);
      const sameObservation = sorted.filter(claim =>
        claim.source.observedAt === newest.source.observedAt);
      const conflictingSnapshot = sameObservation.some(claim =>
        claim.value !== newest.value || claim.units !== newest.units);
      const divergentReports = sorted.some(claim =>
        claim.value !== newest.value || claim.units !== newest.units);
      const explicitHistorical = sorted.some(claim => claim.qualifier === "historical");
      if (conflictingSnapshot) {
        content.append(element("p", "property-price", rental ?
          "Conflicting reported monthly rents" : "Conflicting reported asking prices"));
        content.append(element("p", "property-warning",
          "Multiple amounts were observed on the same date. The current price is not established."));
      } else {
        content.append(element("p", "property-price",
          priceText(newest) + (rental ? " / month" : "")));
        technical.append(element("p", "helper",
          "Observed " + formatObservationDate(newest.source.observedAt) +
          " · " + newest.source.publisher + " · not confirmed current"));
      }
      if (sorted.length > 1) {
        technical.append(element("p", "helper",
          explicitHistorical ? "Includes an explicitly historical price observation." :
          divergentReports ? "Different amounts were reported at different observation times; price history not established." :
          "Multiple sources or observations report the same amount."));
      }
      if (sorted.length > 1 || conflictingSnapshot) {
        const others = element("details", "property-price-history");
        others.append(element("summary", "",
          conflictingSnapshot ? "Compare reported amounts" :
          (sorted.length - 1) + " additional " +
          (rental ? "rental" : "asking-price") + " observation" +
          (sorted.length > 2 ? "s" : "")));
        for (const earlier of conflictingSnapshot ? sorted : sorted.slice(1)) {
          others.append(element("p", "helper",
            priceText(earlier) + (rental ? " / month" : "") +
            " · " + formatObservationDate(earlier.source.observedAt) +
            " · " + earlier.source.publisher +
            " · " + earlier.label + " · " + earlier.qualifier));
        }
        technical.append(others);
      }
      if (typeof newest.value === "number" &&
          !currency && (newest.category === "price" || newest.category === "rental")) {
        content.append(element("p", "helper",
          "Currency not supplied by the source; no currency assumed."));
      }
      // A price-per-foot estimate is meaningful only if source-reported area is
      // not known to conflict. Do not make a confident ratio from disputed area.
      const disputedArea = result.decision.criteria.some(item =>
        item.criterion.field === "squareFeet" && item.status === "conflicting");
      if (!conflictingSnapshot && !disputedArea && typeof newest.value === "number" && newest.value >= 0 &&
          property?.squareFeet !== undefined && property.squareFeet > 0 &&
          currency && /^[A-Z]{3}$/.test(currency)) {
        const formatted = new Intl.NumberFormat("en-US", {
          style:"currency", currency, maximumFractionDigits:2
        }).format(newest.value / property.squareFeet);
        technical.append(element("p", "helper", rental ?
          "Reported monthly rent per sq ft: " + formatted +
          "/sq ft/month (required fees may be unreported)" :
          "Asking price per sq ft: " + formatted +
          "/sq ft (based on source-reported area)"));
      }
    };
    if(result.askingPrice){
      const ask=result.askingPrice;
      if(ask.status==="resolved"){
        content.append(element("p","property-price",fmtAsk(ask)));
        const line=element("p","helper",ask.reason+(ask.effectiveDate?" · effective "+ask.effectiveDate:"")+
          (ask.source?" · observed "+formatObservationDate(ask.source.observedAt):""));
        if(ask.source){const ref=element("a","","Selected price source");ref.href=ask.source.url;ref.target="_blank";ref.rel="noopener noreferrer";line.append(" · ",ref);}
        technical.append(line);
        if(result.livingArea!=null&&result.livingArea>0)
          technical.append(element("p","helper","Asking price per sq ft: "+new Intl.NumberFormat("en-US",{style:"currency",currency:ask.currency!,maximumFractionDigits:0}).format(ask.amount!/result.livingArea)));
      } else if(purchasePrices.length || transactionKind==="sale") content.append(element("p","property-warning",ask.amount!==null ? "Reported asking price: "+(ask.reportedDisplay??ask.amount.toLocaleString("en-US"))+" · currency code not supplied, not comparable" : "Asking price "+ask.status+": "+ask.reason));
      if(purchasePrices.length>1 || (purchasePrices.length&&ask.status!=="resolved")){
        const history=element("details","property-price-history");
        history.append(element("summary","","Reported asking-price history ("+purchasePrices.length+")"));
        for(const claim of purchasePrices){
          const row=element("p","helper",renderClaimValue(claim)+" · "+claim.qualifier+
            (claim.effectiveDate?" · effective "+claim.effectiveDate:" · effective date unreported")+
            " · observed "+formatObservationDate(claim.source.observedAt)+" · "+claim.source.publisher);
          const ref=element("a","","Source");ref.href=claim.source.url;ref.target="_blank";ref.rel="noopener noreferrer";row.append(" · ",ref);history.append(row);
        }
        technical.append(history);
      }
    } else renderPriceHistory(purchasePrices, false);
    renderPriceHistory(rentalPrices, true);
    const totals=result.listingTotals;
    if(totals&&result.dwelling?.scope!=="proposed-or-land-only"){
      const labels=[totals.bedrooms!=null?totals.bedrooms+" beds":null,totals.bathrooms!=null?totals.bathrooms+" baths":null,totals.squareFeet!=null?totals.squareFeet.toLocaleString("en-US")+" sq ft":null].filter(Boolean);
      if(labels.length&&!result.dwelling?.combinedBedrooms.value&&!result.dwelling?.combinedBathrooms.value&&!result.dwelling?.combinedArea.value)technical.append(element("p","property-facts","Listing-reported total: "+labels.join(" · ")));
    }
    // The canonical criterion decisions drive every row; presentation cannot
    // turn a source-reported feature into independently verified evidence.
    if (result.dwelling?.scope!=="proposed-or-land-only") {
      const facts=result.dwelling?.primary;
      if(facts){
        const labels=[facts.bedrooms!=null?facts.bedrooms+" beds":null,
          facts.bathrooms!=null?(result.dwelling?.bathroomEquivalentDerived?facts.bathrooms+" bath equivalents (reported full + half counts)":result.dwelling?.fullBathrooms===facts.bathrooms
            ? facts.bathrooms+" full baths"+(result.dwelling?.halfBathrooms!=null?" + "+result.dwelling.halfBathrooms+" half":" (total not established)")
            : facts.bathrooms+" baths"+(result.dwelling?.fullBathrooms!=null?" ("+result.dwelling.fullBathrooms+" full"+(result.dwelling.halfBathrooms!=null?", "+result.dwelling.halfBathrooms+" half":"")+")":"")):result.dwelling?.fullBathrooms!=null?result.dwelling.fullBathrooms+" full baths"+(result.dwelling.halfBathrooms!=null?", "+result.dwelling.halfBathrooms+" half":result.dwelling.partialBathrooms!=null?", "+result.dwelling.partialBathrooms+" partial (type unspecified)":"")+"; total unresolved":null,
          facts.squareFeet!=null?facts.squareFeet.toLocaleString("en-US")+" sq ft":null,
          facts.garageSpaces!=null?facts.garageSpaces+" garage spaces":null].filter(Boolean);
        if(labels.length)technical.append(element("p","property-facts",labels.join(" · ")));
        // Prefer the source headline for whole-property display, never substitute main-unit numbers.
        const displayBeds=totals&&Object.hasOwn(totals,"bedrooms")?totals.bedrooms:facts.bedrooms;
        const displayArea=totals&&Object.hasOwn(totals,"squareFeet")?totals.squareFeet:facts.squareFeet;
        const brief = [
          displayBeds != null ? displayBeds + " beds" : null,
          totals?.bathrooms != null ? (result.dwelling?.listingBathroomLayout ? result.dwelling.listingBathroomLayout.equivalent+" bath equivalents ("+result.dwelling.listingBathroomLayout.full+" full, "+result.dwelling.listingBathroomLayout.half+" half; "+totals.bathrooms+" reported)" : totals.bathrooms + " baths" + (result.dwelling?.fullBathrooms != null && result.dwelling.fullBathrooms !== totals.bathrooms ? " ("+result.dwelling.fullBathrooms+" full"+(result.dwelling.halfBathrooms!=null?", "+result.dwelling.halfBathrooms+" half":result.dwelling.partialBathrooms!=null?", "+result.dwelling.partialBathrooms+" partial":"")+")" : "")) : totals&&Object.hasOwn(totals,"bathrooms")?null:labels.find(label => label?.includes("bath")) ?? null,
          displayArea != null ? displayArea.toLocaleString("en-US") + " sq ft" : null,
          facts.garageSpaces != null ? facts.garageSpaces + " garage spaces" : null
        ].filter(Boolean);
        if(brief.length)content.append(element("p","property-facts consumer-facts",brief.join(" · ")));
        if(scopeDescription) content.append(element("p","property-warning consumer-scope-warning",scopeDescription));
        if(ranking.criteria.some(c=>c.dwellingScope==="main-residence")) content.append(element("p","property-warning","Matching uses main-residence counts where requested; headline totals may differ."));

      }
    }
    const checklist = element("div", "property-checklist");
    for (const group of checklistGroups(result.decision.criteria)) {
      checklist.append(element("h4", "property-checklist-heading", group.label));
      const items = element("ul", "property-checklist-items");
      for (const detail of group.items) {
        const presentation = checklistStatus(detail.status);
        const row = element("li", "property-checklist-row " + presentation.kind);
        const information = element("div", "property-checklist-information");
        information.append(element("span", "property-checklist-label",
          rankCriterionLabel(detail.criterion as RankCriterion)));
        information.append(element("span", "property-checklist-status", presentation.label));
        if (detail.reportStatus || detail.exactValueUnresolved) information.append(element("span", "property-checklist-note",
          detail.explanation));
        if(detail.caveat)information.append(element("span","property-checklist-note property-checklist-caveat",detail.caveat));
        row.append(information);
        items.append(row);
      }
      checklist.append(items);
    }
    if (checklist.childElementCount) technical.append(checklist);
    const required = result.decision.criteria.filter(detail => detail.criterion.importance === "must");
    const matched = required.filter(detail => detail.status === "verified").length;
    const fit = element("div", "consumer-fit");
    if(required.length) statusRow.append(element("span","consumer-fit-count"+(recommendedCard&&matched===required.length?" supported":""),matched+" of "+required.length+" must-haves supported"));
    const budget=propertyPresentation?.budgetDifferences;
    if(result.opportunity?.status==="sale-reported"&&budget?.length===1&&budget[0].direction==="below"){
      const b=budget[0];
      statusRow.append(element("span","consumer-budget-note",new Intl.NumberFormat("en-US",{style:"currency",currency:b.currency,maximumFractionDigits:2}).format(b.difference)+" below budget"+(b.currencyAssumed?" (USD assumed)":"")));
    }
    const preferenceChecks=result.decision.criteria.filter(d=>d.criterion.importance==="prefer");
    if(recommendedCard&&preferenceChecks.length)statusRow.append(element("span","consumer-fit-count",preferenceChecks.filter(d=>d.status==="verified").length+"/"+preferenceChecks.length+" preferences supported"));
    const quickChecks = element("div", "consumer-checks");
    // Group statuses into short dot-separated rows; preserve every active criterion
    // and its exact numeric shortfall in the overview, full detail in the disclosure.
    const grouped=new Map<string,string[]>();
    for(const detail of checklistGroups(result.decision.criteria).flatMap(group=>group.items)){
      const criterion=ranking.criteria.find(c=>c.id===detail.criterion.id);
      const presentation=checklistStatus(detail.status);
      const label=rankCriterionLabel(criterion??detail.criterion as RankCriterion);
      const shortfall=view?.consumer?.numericTradeoffs?.[identity(result)]?.find(t=>t.criterionId===detail.criterion.id);
      const text=label+
        (detail.status==="contradicted"&&shortfall&&criterion?.field!=="askingPrice"?" ("+shortfall.amount.toLocaleString("en-US")+" "+shortfall.direction+" target)":"");
      const group=grouped.get(presentation.kind)??[];group.push(text);grouped.set(presentation.kind,group);
    }
    for(const [kind,label] of [["supported","Supported"],["unknown","Unconfirmed"],["contradicted","Not met"],["conflicting","Conflicting"]]){
      const items=grouped.get(kind);if(!items?.length)continue;
      const row=element("div","consumer-check-summary");
      row.append(element("strong","consumer-check-summary-label "+kind,label),element("span","consumer-check-summary-items",items.join(" · ")));
      quickChecks.append(row);
    }
    const overage=view?.consumer?.budgetOverages[identity(result)];
    if(overage)fit.append(element("p","consumer-check unknown",new Intl.NumberFormat("en-US",{style:"currency",currency:overage.currency,maximumFractionDigits:0}).format(overage.amount)+" over budget"));
    if(quickChecks.childElementCount)fit.append(quickChecks);
    if(fit.childElementCount)content.append(fit);
    const researchFindings=propertyPresentation?.researchFindings??[];
    const seenPreview=new Set<string>();
    const previewText=(note:typeof researchFindings[number])=>{
      if(note.kind==="radius"){
        const match=/^Approx\. ([\d.]+ (?:mi|km)) from saved (?:listing coordinates|exact-address estimate) to (.+?) \(/.exec(note.text);
        if(match)return "Approx. "+match[1]+" to "+match[2]+(note.text.includes("exact-address estimate")?" (address estimate, straight-line)":" (straight-line)");
      }
      return note.text.replace(/^Retained source-reported summary \(not a quotation\):\s*/i,"");
    };
    const preview=researchFindings.filter(note=>{
      const key=previewText(note).toLowerCase().replace(/\s+/g," ").trim();
      if(seenPreview.has(key))return false;seenPreview.add(key);return true;
    }).slice(0,4);
    if(preview.length){
      const observations=element("section","card-feature-section research-preview");
      observations.append(element("h4","card-section-title","Research highlights"));
      const rows=element("ul","consumer-highlight-list");
      for(const note of preview){
        const value=previewText(note);
        const row=element("li","property-highlights",value.length>155?value.slice(0,154)+"…":value);
        const link=element("a","helper",note.source.publisher);link.href=note.source.url;link.target="_blank";link.rel="noopener noreferrer";
        row.append(" · ",link);rows.append(row);
      }
      observations.append(rows,element("p","helper","Reported findings; see Details & sources for evidence and qualifications."));
      content.append(observations);
      const full=element("section","card-feature-section");
      full.append(element("h4","card-section-title","Attributed research findings"));
      for(const note of researchFindings){
        const row=element("p","property-highlights",note.criterion+" · "+note.text+" · "+(note.kind==="related"?"Related report, not proof of fit":checklistStatus(note.status).label)+" · "+note.qualifier+" · ");
        const link=element("a","",note.source.publisher);link.href=note.source.url;link.target="_blank";link.rel="noopener noreferrer";row.append(link);full.append(row);
      }
      technical.append(full);
    }

    // Classify monetary observations once; boolean HOA/fee presence flags
    // remain available in the full source dossier, not in the cost total.
    const { recurring, upfront } = groupReportedCosts(claims);
    if (recurring.length || upfront.length) {
      const costSection = element("div", "property-recurring");
      costSection.append(element("strong", "", "Additional costs reported"));
      const renderCost = (claim: typeof claims[number]) => {
        const row = element("p", "helper", claim.label + ": " +
          renderClaimValue(claim) + " · " + claim.source.publisher);
        const source = element("a", "", "Source");
        source.href = claim.source.url;
        source.target = "_blank";
        source.rel = "noopener noreferrer";
        row.append(" · ", source);
        return row;
      };
      if (recurring.length) {
        costSection.append(element("p", "helper", "Recurring"));
        for (const claim of recurring.slice(0, 4)) costSection.append(renderCost(claim));
      }
      if (upfront.length) {
        costSection.append(element("p", "helper", "Upfront / one-time"));
        for (const claim of upfront.slice(0, 3)) costSection.append(renderCost(claim));
      }
      if (recurring.length > 4 || upfront.length > 3) {
        costSection.append(element("p", "helper",
          "Additional cost observations are preserved in Evidence & source."));
      }
      content.append(costSection);
    }
    if (transactionKind === "rental" || transactionKind === "both") {
      content.append(element("p", "helper",
        "Required monthly fees and upfront charges may be unreported; total cost not established."));
    }
    const corroborated = (ranking.sourceCorroboration ?? []).filter(item =>
      item.propertySourceId === result.decision.property.sourceId &&
      item.propertyPublisher === result.decision.property.provider);
    if (corroborated.length) {
      const corroboration = element("div", "property-corroboration");
      for (const entry of corroborated) {
        const criterion = ranking.criteria.find(c => c.id === entry.criterionId);
        const title = criterion?.userText ?? entry.criterionId;
        const textLabel = entry.distinctPublishers >= 2
          ? entry.distinctPublishers + " publishers supplied observations"
          : "One publisher supplied observations";
        const row = element("p", "helper", title + ": " + textLabel +
          " · not independently verified");
        const matchingClaims = claims.filter(claim =>
          claim.assessment ? !!criterion && assessmentKey(claim.assessment)===criterionAssessmentKey(criterion) : claim.key === entry.criterionId);
        const publisherUrls = new Map<string, string>();
        for (const claim of matchingClaims) {
          if (!publisherUrls.has(claim.source.publisher))
            publisherUrls.set(claim.source.publisher, claim.source.url);
        }
        if (publisherUrls.size) {
          const publishers = element("span", "", " · ");
          let index = 0;
          for (const [publisher, url] of publisherUrls) {
            if (index++ > 0) publishers.append(" / ");
            const sourceLink = element("a", "", publisher);
            sourceLink.href = url; sourceLink.target = "_blank";
            sourceLink.rel = "noopener noreferrer";
            publishers.append(sourceLink);
          }
          row.append(publishers);
        }
        corroboration.append(row);
      }
      technical.append(corroboration);
    }
    if (property?.dossier?.summary && highlights.length === 0) {
      const summarySection = element("p", "property-description");
      summarySection.append(element("strong", "", "Source description (unverified): "));
      const overview = property.dossier.summary;
      summarySection.append(document.createTextNode(
        overview.length > 180 ? overview.slice(0, 177) + "…" : overview
      ));
      technical.append(summarySection);
    }
    if (highlights.length && !preview.length) {
      const features=element("section","card-feature-section");
      features.append(element("h4","card-section-title","Listing highlights"));
      const featureList=element("ul","consumer-highlight-list");
      for(const fact of highlights.slice(0,2)){
        const line=typeof fact.value==="boolean" && fact.category==="feature"
          ? fact.label + (fact.value?" reported":" reported absent")
          : fact.label + ": " + renderClaimValue(fact);
        const short=line.length>155?line.slice(0,154).replace(/\s+\S*$/,"").trimEnd()+"…":line;
        featureList.append(element("li", "property-highlights",short));
      }
      features.append(featureList);content.append(features);
    }
    const accessibilityClaims=claims.filter(claim=>/accessib|wheelchair|step[ -]?free|zero[ -]?step|no[ -]?step|single[ -]?(level|story|storey)|one[ -]?(level|story|storey)|grab[ -]?bars?|roll[ -]?in shower|wide[ -]?(doorway|door|hallway)|\b(elevator|lift|ramp)s?\b/i.test(claim.label+" "+claim.key+" "+String(claim.value)));
    const canResearchAccess=!!ranking.workspace&&!!result.opportunity?.actionable;
    if(accessibilityClaims.length||canResearchAccess){
      const access=element("details","card-accessibility-section");
      access.append(element("summary","","Accessibility & access features"),element("p","helper","Listing-reported evidence only. Accessibility and suitability are not independently verified."));
      if(!accessibilityClaims.length)access.append(element("p","helper","No explicit accessibility features reported."));
      for(const claim of accessibilityClaims){
        const row=element("p","helper",claim.label+": "+renderClaimValue(claim)+" · "+claim.qualifier+" · ");
        const link=element("a","",claim.source.publisher);link.href=claim.source.url;link.target="_blank";link.rel="noopener noreferrer";
        row.append(link);access.append(row);
      }
      if(canResearchAccess){
        const button=element("button","secondary","Research accessibility");button.type="button";
        const feedback=element("p","helper");feedback.setAttribute("role","status");
        button.addEventListener("click",async()=>{
          if(!connected||rankingBusy){feedback.textContent="Finish the current action or reconnect before requesting research.";return;}
          button.disabled=true;
          try{
            const sent=await app.sendMessage({role:"user",content:[{type:"text",text:"Research accessibility features only for the saved HomeLens property "+result.decision.property.address+" (canonical property ID: "+identity(result)+"; workspace "+ranking?.workspace?.sessionId+"; revision "+ranking?.workspace?.revision+"; source: "+result.source.url+"). Check step-free entry, single-level layout, wheelchair access, door widths, accessible bathrooms, elevators or ramps and accessible parking where attributable evidence exists. Preserve existing criteria and other saved homes, attach sourced evidence to the same workspace, distinguish unreported features from explicit absence, and do not claim compliance or perform another property search."}]});
            if(sent.isError)throw new Error("Message not accepted");
            feedback.textContent="Research requested in chat. Refresh saved results after it completes.";
          }catch{feedback.textContent="Could not send the request. Ask in chat to research accessibility for this property.";button.disabled=false;}
        });
        access.append(button,feedback);
      }
      content.append(access);
    }
    const schools=renderPropertySchools(ranking.schoolResearch,identity(result));
    if(schools){
      if(ranking.workspace&&(ranking.schoolResearch?.individual??ranking.schoolResearch?.onDemand)?.some(t=>t.propertyId===identity(result))){
        schools.append(makeSchoolAction(identity(result)));
      }
      content.append(schools);
    }
    else {
      // Non-researchable/inactive cards may still carry raw school reports;
      // display them without associating separate names and ratings.
      const reported=propertyPresentation?.schoolIndices?.map(i=>propertyPresentation.observations?.[i]).filter(o=>o!==undefined)??[];
      if(reported.length){
        const section=element("details","card-school-section");
        section.append(element("summary","card-section-title","Reported school information"),element("p","helper","Separate source reports; assignment and rating associations are not established."));
        for(const o of reported){
          const row=element("p","helper",o.label+": "+String(o.value)+(o.units?" "+o.units:"")+" · "+o.qualifier);
          const link=element("a","",o.source.publisher);link.href=o.source.url;link.target="_blank";link.rel="noopener noreferrer";row.append(" · ",link);section.append(row);
        }
        content.append(section);
      }
    }
    const cityDistance=propertyPresentation?.cityDistance;
    if(cityDistance){
      const loc=element("section","card-location-section");
      loc.append(element("h4","card-section-title","Location"),element("p","card-school-meta",
        "Approx. "+cityDistance.miles+" mi from "+cityDistance.from+" to "+cityDistance.to+" · straight-line city reference points, not commute time."));
      content.append(loc);
    }

    const supplementary=Array.from(content.querySelectorAll(":scope > .card-accessibility-section, :scope > .card-school-section, :scope > .card-location-section"));
    const details = element("details", "evidence-details");
    details.append(element("summary", "", "Details & sources"));
    const body = element("div", "evidence-body");
    // Keep the complete requirement ledger expandable, including supported
    // observations previously summarized but not individually listed.
    body.append(...supplementary,technical, element("strong", "", "Requirement-by-requirement evidence"));
    for (const detail of result.decision.criteria.filter(item =>
      item.criterion.importance !== "open")) {
      const title = rankCriterionLabel(detail.criterion as RankCriterion);
      const label = detail.status === "verified" ? "Source-supported" :
        detail.status === "contradicted" ? "Contradicted" :
        detail.status === "conflicting" ? "Conflicting" : "Unknown";
      const kind = detail.status === "verified" ? "supported" :
        detail.status === "contradicted" ? "contradicted" :
        detail.status === "conflicting" ? "conflicting" : "unknown";
      body.append(element("span", "evidence-chip " + kind, label));
      body.append(element("p", "", title + ": " + label + ". " + detail.explanation));
      if (detail.nextAction) body.append(element("p", "helper", "Next: " + detail.nextAction));
    }
    if(result.canonicalProperty?.sourceRecordIds.length && result.canonicalProperty.sourceRecordIds.length>1){
      const memberList=element("div","dossier-claims");
      memberList.append(element("strong","","Source records for this property"),element("p","helper","Card uses one listing record; other listing events and claims are not merged into its price or fit."));
      for(const id of result.canonicalProperty.sourceRecordIds){
        const member=ranking.results.find(r=>JSON.stringify([r.decision.property.provider,r.decision.property.sourceId])===id);
        const original=ranking.properties.find(p=>JSON.stringify([p.source.publisher,p.source.recordId])===id);
        if(!member||!original)continue;
        const detail=element("details","discovery-audit-candidate");
        detail.append(element("summary","",original.source.publisher+" · "+(member.opportunity?.status??"unknown")+(id===result.canonicalProperty.representativeSourceId?" · card source":"")));
        const ref=element("a","","Open source record");ref.href=original.source.url;ref.target="_blank";ref.rel="noopener noreferrer";
        detail.append(ref,element("p","helper","Observed "+original.source.observedAt+" · "+original.address));
        for(const assessment of member.decision.criteria)detail.append(element("p","helper",assessment.criterion.userText+": "+assessment.status));
        for(const claim of original.dossier?.claims??[]){
          const row=element("p","",claim.label+": "+renderClaimValue(claim)+" · "+claim.qualifier+(claim.listingEventId?" · event "+claim.listingEventId:"")+(claim.effectiveDate?" · effective "+claim.effectiveDate:"")+(claim.sourceText?" · "+claim.sourceText:""));
          const link=element("a","","Source");link.href=claim.source.url;link.target="_blank";link.rel="noopener noreferrer";row.append(" · ",link);detail.append(row);
        }
        memberList.append(detail);
      }
      body.append(memberList);
    }
    if (property?.dossier?.summary) {
      body.append(element("p", "", "Full source description (not independently verified): " +
        property.dossier.summary));
    }
    // Retain all disclosed facts, not merely fields consumed by the ranking engine.
    if (claims.length) {
      const claimList = element("div", "dossier-claims");
      claimList.append(element("strong", "", "Other reported property information"));
      for (const claim of claims) {
        const row = element("p", "", (claim.assessment ? claim.assessment.userText + " (" + claim.assessment.polarity + ")" : claim.label) + ": " + renderClaimValue(claim) +
          " (" + claim.qualifier + ", " + claim.source.publisher + ", " + claim.source.observedAt + ")");
        const link = element("a", "", "Source");
        link.href = claim.source.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        row.append(" · ", link);
        if(claim.originalValue!==undefined && claim.originalValue!==claim.value)row.append(" · Received value: "+String(claim.originalValue));
        if (claim.sourceText && claim.sourceText!==claim.value) row.append(" · Source wording: "+claim.sourceText);
        claimList.append(row);
      }
      body.append(claimList);
    }
    if (property?.dossier?.coordinates) {
      const c = property.dossier.coordinates;
      body.append(element("p", "", "Reported coordinates: " + c.latitude + ", " + c.longitude));
      const positionSource = element("a", "", "Coordinate source");
      positionSource.href = c.source.url; positionSource.target = "_blank";
      positionSource.rel = "noopener noreferrer"; body.append(positionSource);
    }
    const source = element("a", "", "View " + result.source.publisher + " record");
    source.href = result.source.url; source.target = "_blank"; source.rel = "noopener noreferrer";
    body.append(source, element("p", "helper", "Observed " + result.source.observedAt +
      ". Source observations are not independently checked by HomeLens."));
    details.append(body);
    const cardActions=element("div","consumer-card-actions");

    if(links.length===1){
      const listing=element("a","consumer-listing-link","View listing & photos");
      listing.title=links[0].publishers.join(" / ");
      listing.setAttribute("aria-label","View listing and photos on "+listing.title);
      bindListingLink(listing,links[0].url);cardActions.append(listing);
    }
    if(property){const mapLink=element("button","secondary location-link","Show on map");mapLink.type="button";mapLink.dataset.mapPropertyId=identity(result);mapLink.setAttribute("aria-expanded","false");mapLink.setAttribute("aria-controls","home-property-map");mapLink.addEventListener("click",()=>openPropertyMap(identity(result)));cardActions.append(mapLink);}
    const priceNodes=Array.from(content.querySelectorAll(":scope > .property-price"));
    if(priceNodes.length){
      if(result.opportunity?.status==="sold" || result.opportunity?.status==="off-market")
        for(const price of priceNodes) price.append(element("span","consumer-price-note"," · reported previously"));
      content.prepend(...priceNodes);
    }
    const factsLine=content.querySelector(".consumer-facts");
    if(factsLine){head.after(factsLine);factsLine.after(statusRow);}else head.after(statusRow);
    const cardMapDock=element("div","map-card-dock");
    const panel=element("div","selected-property-panel");
    panel.dataset.ownerPropertyId=identity(result);
    panel.append(cardMapDock,details);
    const detailsButton=element("button","secondary property-details-toggle","Details & sources");detailsButton.type="button";
    detailsButton.setAttribute("aria-expanded","false");
    details.hidden=true;
    const setDetails=(open:boolean)=>{
      details.hidden=!open;details.open=open;
      detailsButton.setAttribute("aria-expanded",String(open));
      detailsButton.textContent=open?"Close details":"Details & sources";
    };
    detailsButton.addEventListener("click",()=>setDetails(details.hidden));
    details.addEventListener("toggle",()=>{if(!details.open)setDetails(false);});
    propertyPanels.set(identity(result),{panel,mapDock:cardMapDock,details,button:detailsButton,setDetails});
    const verification=verificationPrompt([result]);
    if(verification&&ranking.workspace)content.append(makeVerificationAction(verification));
    cardActions.append(detailsButton);content.append(cardActions,panel);
    card.append(content); list.append(card);
  }
  const cardById=new Map(Array.from(list.children).map(card=>[(card as HTMLElement).dataset.propertyId!,card as HTMLElement]));
  const galleryHost=element("div","consumer-section-list");
  const cardLocations=new Map<string,{card:HTMLElement;scroller:HTMLElement;section:HTMLElement;mapDock:HTMLElement}>();
  const galleryRefreshes:(()=>void)[]=[];
  const galleryRestores:(()=>void)[]=[];
  const renderGallery=(id:string,label:string,description:string,items:readonly RankingOutput["results"][number][])=>{
    const section=element("section","consumer-section");
    section.dataset.sectionId=id;
    const title=element("h3","consumer-section-title",label);
    const header=element("div","gallery-controls");
    title.append(element("span","section-count"," · "+items.length));
    header.append(title);
    const scroller=element("div","property-carousel");
    scroller.setAttribute("tabindex","0"); scroller.setAttribute("aria-label",label+" properties");
    const cards=items.flatMap(item=>{const card=cardById.get(identity(item));if(!card)return [];
      cardLocations.set(identity(item),{card,scroller,section,mapDock:propertyPanels.get(identity(item))!.mapDock});scroller.append(card);return [card];});
    const focus=(index:number)=>{const card=cards[index];if(card)scroller.scrollTo({
      left:galleryScrollLeft(scroller,card),behavior:"smooth"});};
    let activeId:string|undefined;
    let observedCard:HTMLElement|undefined;
    const syncHeight=()=>{
      if(!scroller.isConnected||!observedCard)return;
      const style=getComputedStyle(scroller);
      const gutter=(Number.parseFloat(style.paddingTop)||0)+(Number.parseFloat(style.paddingBottom)||0);
      const scrollbar=Math.max(0,scroller.offsetHeight-scroller.clientHeight);
      scroller.style.height=Math.ceil(observedCard.getBoundingClientRect().height+gutter+scrollbar)+"px";
    };
    const heightObserver=typeof ResizeObserver==="undefined"?null:new ResizeObserver(syncHeight);
    if(heightObserver)galleryHeightObservers.push(heightObserver);
    const watchHeight=(card:HTMLElement|undefined)=>{
      if(!card)return;
      heightObserver?.disconnect();observedCard=card;heightObserver?.observe(card);syncHeight();
    };
    const index=()=>galleryCardIndex(cards.map(card=>card.getBoundingClientRect().left),scroller.getBoundingClientRect().left,galleryInset(scroller));
    const showPanel=(i:number)=>{
      const id=cards[i]?.dataset.propertyId;if(!id||id===activeId)return;
      if(activeId){closePropertyMapOnSwipe(activeId);const previous=propertyPanels.get(activeId);if(previous)previous.setDetails(false);}
      activeId=id;scroller.dataset.activePropertyId=id;watchHeight(cards[i]);
      section.querySelectorAll<HTMLButtonElement>(".compact-property-row").forEach(row=>row.setAttribute("aria-pressed",String(row.dataset.propertyId===id)));
    };
    const initialIndex=selectGalleryCard(cards.map(card=>card.dataset.propertyId!),scroller.getAttribute("aria-label")??"",previousCards);
    showPanel(initialIndex);
    galleryRestores.push(()=>{
      const selected=cards[initialIndex];if(!selected)return;
      scroller.scrollLeft=galleryScrollLeft(scroller,selected);watchHeight(selected);
      const state=previousCards.find(p=>p.propertyId===selected.dataset.propertyId);
      if(!state)return;
      const panel=propertyPanels.get(state.propertyId);
      if(state.detailsOpen)panel?.setDetails(true);
      const schools=panel?.details.querySelector<HTMLDetailsElement>("details.card-school-details");
      if(schools&&state.detailsOpen&&state.schoolsOpen)schools.open=true;
    });
    if(cards.length>1){
      const actions=element("div","gallery-actions");
      const previous=element("button","gallery-arrow","‹");previous.type="button";previous.setAttribute("aria-label","Previous "+label+" property");
      const next=element("button","gallery-arrow","›");next.type="button";next.setAttribute("aria-label","Next "+label+" property");
      const position=element("span","gallery-position","1 of "+cards.length);position.setAttribute("aria-live","polite");
      const refresh=()=>{const i=index();showPanel(i); position.textContent=(i+1)+" of "+cards.length;previous.disabled=i===0;next.disabled=i===cards.length-1;};
      previous.addEventListener("click",()=>focus(Math.max(0,index()-1)));
      next.addEventListener("click",()=>focus(Math.min(cards.length-1,index()+1)));
      scroller.addEventListener("scroll",refresh,{passive:true});galleryRefreshes.push(refresh);
      actions.append(previous,position,next);header.append(actions);
    }
    section.append(header);
    if(description)section.append(element("p","consumer-section-description",description));
    if(items.length>1&&ranking?.workspace){const verification=verificationPrompt(items);if(verification)section.append(makeVerificationAction(verification));}
    section.append(scroller);
    // Compact scan-through navigation, not another detailed property card.
    // Keep canonical order and stable numbers; selecting a row reveals its
    // existing card with favorites, evidence and actions intact.
    if(cards.length>1){
      const indexList=element("div","compact-property-index");
      indexList.setAttribute("aria-label",label+" property list");
      items.forEach(item=>{
        const id=identity(item),cardIndex=cards.findIndex(card=>card.dataset.propertyId===id);
        if(cardIndex<0)return;
        const row=element("button","compact-property-row");row.type="button";row.dataset.propertyId=id;row.setAttribute("aria-pressed",String(id===activeId));
        const address=element("span","compact-property-address",String(numbers.get(id)??"")+" · "+item.decision.property.address);
        const facts=cards[cardIndex].querySelector(".consumer-facts")?.textContent;
        if(facts)address.append(element("small","compact-property-facts",facts));
        row.append(address,element("strong","compact-property-price",item.askingPrice?.status==="resolved"?fmtAsk(item.askingPrice):"Price unavailable"));
        row.addEventListener("click",()=>{focus(cardIndex);scroller.scrollIntoView({block:"nearest",inline:"nearest",behavior:"smooth"});});
        indexList.append(row);
      });
      section.append(indexList);
    }
    galleryHost.append(section);
  };
  for(const section of gallerySections)renderGallery(section.id,section.label,section.description,section.items);
  if(!visibleResults.length)galleryHost.append(element("p","helper",activePropertyGroup==="favorites"?"No favorites yet. Choose Recommendations and select a heart to save a home.":"No saved properties in this view."));
  const auditPanel = element("details", "discovery-audit");
  const audit = ranking.discoveryAudit;
  auditPanel.append(element("summary", "", "Source records found & saved · " +
    (audit && audit.discovered !== null
      ? audit.discovered + " reported · " + audit.retained + " fully evaluated · " + (ranking.discoveryReceipt ? ranking.discoveryReceipt.metadataOnly + " metadata only" : "metadata count unknown")
      : ranking.properties.length + " retained · discovery totals unknown") +
    (ranking.discoveryReceipt?.unaccounted.length ? " · handoff incomplete" : "")));
  // Keep complete discovery data available without overwhelming the search.
  // Users can expand the audit, while the headline always exposes coverage.
  auditPanel.open = false;
  const auditBody = element("div", "discovery-audit-body");
  if (!audit || audit.status === "not-provided") {
    auditBody.append(element("p", "helper",
      ranking.properties.length + " source records saved. Full market coverage wasn't provided."));
  } else {
    const stats = element("p", "helper", "ChatGPT-reported discovered: " + audit.discovered +
      " · Sent to HomeLens: " + audit.transmitted + " · Retained: " + audit.retained +
      " · Without full records: " + audit.omitted);
    auditBody.append(stats);
    if (audit.status === "incomplete") auditBody.append(element("p", "property-warning",
      "Incomplete inventory: some discovery history may be missing; counts cover recorded candidates only."));
    const auditIds=audit.candidates.flatMap(c=>c.sourceRecordId?[c.sourceRecordId]:[]);
    const clusters=relatedRecordClusters(auditIds,[...possibleLinks,...(ranking.identityResolution?.groups??[]).filter(g=>g.status==="resolved-reported")]);
    const relatedPanels=new Map<string,HTMLElement>();
    for (const candidate of audit.candidates) {
      const row = element("details", "discovery-audit-candidate");
      const missingCount = candidate.missingFields.length;
      const disposition = candidate.disposition==="omitted"?"Metadata only · not evaluated": "Full record";
      row.append(element("summary", "", candidate.address + " — " + disposition +
        (missingCount ? " · " + missingCount + " fields not transferred" : "")));
      const inner = element("div", "evidence-body");
      inner.append(element("p", "", "Discovery identity: " + candidate.identity));
      if (candidate.reason) inner.append(element("p", "", "Handoff reason: " + candidate.reason));
      const sourceHandoff = ranking.discoveryHandoff?.records.find(r=>r.sourceRecordId===candidate.sourceRecordId);
      if (sourceHandoff) {
        const omissionReasons = [...new Set(sourceHandoff.omittedEvidence.map(e=>e.reason))];
        inner.append(element("p", "", "Original source evidence: " +
          (sourceHandoff.rawStatus==="supplied"?"supplied":sourceHandoff.rawStatus==="omitted"?"omission recorded":"not reported") +
          (omissionReasons.length?" · "+omissionReasons.join(", "):"")));
      }
      const result = ranking.results.find(r =>
        candidate.sourceRecordId ? JSON.stringify([r.decision.property.provider,r.decision.property.sourceId])===candidate.sourceRecordId :
        r.decision.property.provider + ":" + r.decision.property.sourceId === candidate.identity);
      if (result) {
        inner.append(element("p", "", "Current fit: " + result.eligibility));
        if (result.opportunity) inner.append(element("p", "", "Market status (source-reported): " + result.opportunity.status));
        for (const detail of result.decision.criteria.filter(d =>
          d.criterion.importance === "must" && d.status !== "verified")) {
          inner.append(element("p", "", detail.criterion.userText + " — " + detail.status));
        }
      } else {
        inner.append(element("p", "", "Not yet evaluated against current requirements."));
      }
      const sourceUrl = candidate.sourceUrl ?? result?.source.url;
      if (sourceUrl && /^https:\/\//i.test(sourceUrl)) {
        const link = element("a", "", "Discovery source");
        link.href = sourceUrl; link.target = "_blank"; link.rel = "noopener noreferrer";
        inner.append(link);
      }
      if (candidate.observedAt) inner.append(element("p", "", "Observed: " + candidate.observedAt));
      inner.append(element("p", "", "Discovered fields: " +
        (candidate.discoveredFields.join(", ") || "Not reported")));
      inner.append(element("p", "", "Retained fields: " +
        (candidate.retainedFields.join(", ") || "None reported")));
      if (missingCount) inner.append(element("p", "property-warning",
        "Not transferred: " + candidate.missingFields.join(", ")));
      row.append(inner);
      const id=candidate.sourceRecordId,cluster=id?clusters.get(id):undefined;
      if(cluster&&cluster.length>1){
        const groupKey=cluster[0];let panel=relatedPanels.get(groupKey);
        if(!panel){
          panel=element("details","discovery-audit-candidate");
          panel.append(element("summary","",candidate.address+" · "+cluster.length+" source records"+(cluster.some(v=>possibleRecordIds.has(v))?" · possible duplicates":" · reported identity group")));
          relatedPanels.set(groupKey,panel);auditBody.append(panel);
        }
        row.querySelector("summary")!.textContent=(sourceHandoff?JSON.parse(sourceHandoff.sourceRecordId)[0]:candidate.identity)+" — "+disposition;
        panel.append(row);
      }else auditBody.append(row);
    }
    auditBody.append(element("p", "helper",
      "Discovery counts are caller-reported, not independently observed by HomeLens."));
  }
  const receipt = ranking.discoveryReceipt;
  if (receipt) {
    const coverage = element("div", "evidence-body");
    coverage.append(element("strong", "", "Search coverage"));
    coverage.append(element("p", "helper", "Overall market coverage is unknown."));
    if (receipt.traceReported) {
      coverage.append(element("p", "helper", receipt.reportedPassIdentities +
        " distinct source records reported across search passes; " + receipt.metadataOnly +
        " saved as metadata only. Different sources may describe the same home."));
      if (receipt.unaccounted.length) coverage.append(element("p", "property-warning",
        receipt.unaccounted.length + " reported source records not yet saved."));
      for (const pass of receipt.passes) {
        coverage.append(element("p", "helper", pass.kind + " · " + pass.sourceLabel +
          " · " + pass.outcome + " · " + pass.accounted + "/" + pass.encountered +
          " reported records saved" + (pass.limitation ? " · " + pass.limitation : "")));
        if(pass.query)coverage.append(element("p","helper","Query: "+pass.query));
      }
      if (receipt.unreportedPassKinds.length) coverage.append(element("p", "helper",
        "Unreported search passes: " + receipt.unreportedPassKinds.join(", ")));
    } else coverage.append(element("p", "helper", "Individual search passes were not reported."));
    const handoff = ranking.discoveryHandoff;
    if (handoff) {
      const c = handoff.counts;
      coverage.append(element("p", "helper", "Original source evidence: " + c.rawSupplied +
        " supplied · " + c.rawOmittedOnly + " omission recorded · " + c.rawNotReported + " not reported (of " + c.retainedIdentities + " retained source records)."));
      if (c.missingManifest || c.missingPassTrace || c.traceOnly || handoff.unlinkedEvidence.length)
        coverage.append(element("p", "property-warning", "Handoff gaps: " + c.missingManifest +
          " missing manifest entries · " + c.missingPassTrace + " without pass trace · " + c.traceOnly +
          " traced but not saved · " + handoff.unlinkedEvidence.length + " unlinked evidence entries."));
    }
    if(ranking.ingestionReceipt)coverage.append(element("p","helper","Lightweight facts normalized and retained: "+ranking.ingestionReceipt.receivedFacts+" · submitted facts only, not acquisition coverage."));
    const acquisition=ranking.acquisitionReceipt;
    if(acquisition)coverage.append(element("p",acquisition.missing||acquisition.ambiguous?"property-warning":"helper",
      acquisition.declaredObservations?("Acquired observations: "+acquisition.retained+"/"+acquisition.declaredObservations+
        " retained · "+acquisition.missing+" missing · "+acquisition.ambiguous+" ambiguous · "+acquisition.declaredOmissions+" declared omissions. Caller-reported."):
        "No acquired observations declared; acquisition completeness unknown."));
    if(ranking.handoffQuality?.addressOnlyEntries.length)coverage.append(element("p","property-warning",
      ranking.handoffQuality.addressOnlyEntries.length+" address-only excerpts; no substantive property facts in those excerpts."));
    const extraction=ranking.evidenceExtraction;
    if(extraction)coverage.append(element("p",extraction.zeroObservationEntryCount?"property-warning":"helper",
      "Evidence extraction: "+extraction.usableEntryCount+"/"+extraction.suppliedEntryCount+" supplied excerpts produced "+extraction.observationCount+" usable observations; "+extraction.zeroObservationEntryCount+" produced none."));
    if(extraction?.zeroObservationEntryCount&&extraction.zeroObservationDiagnostics)coverage.append(element("p","helper",
      "Zero-observation diagnostics (may overlap): "+Object.entries(extraction.zeroObservationDiagnostics).map(([k,v])=>k+" "+v).join(" · ")));
    auditBody.prepend(coverage);
  }
  auditPanel.append(auditBody);
  // The MCP research task stays internal. This panel reports evidence status,
  // not instructions or an unsubstantiated claim that research was performed.
  const investigation = element("details", "discovery-audit investigation-panel");
  const plan = ranking.investigationPlan ?? [];
  const ledger = ranking.investigationLedger ?? [];
  const attempts = ranking.investigationAttempts ?? [];
  const claimCount = ledger.reduce((sum, entry) =>
    sum + entry.evidenceCollected.length, 0);
  const unknownMust = canonicalCards.reduce((sum, result) =>
    sum + result.decision.criteria.filter(c =>
      c.criterion.importance === "must" &&
      (c.status === "unknown" || c.status === "conflicting")).length, 0);
  investigation.append(element("summary", "",
    "What still needs checking" + (unknownMust ? " · " + unknownMust : "")));
  const investigationBody = element("div", "discovery-audit-body");
  investigationBody.append(element("p", "helper",
    "A listing can mention a feature without independently establishing it."));
  const unresolved = canonicalCards.flatMap(result =>
    result.decision.criteria.filter(detail => detail.criterion.importance === "must" &&
      (detail.status === "unknown" || detail.status === "conflicting")).map(detail => ({
      propertyAddress: result.decision.property.address,
      propertySourceId: result.decision.property.sourceId,
      propertyPublisher: result.decision.property.provider,
      criterionId: detail.criterion.id,
      detail
    })));
  if (unresolved.length) {
    const groups=groupResearchChecks(unresolved);
    const keyFor=(g:typeof unresolved[number])=>JSON.stringify([g.propertyPublisher,g.propertySourceId]);
    const clusters=relatedRecordClusters(groups.map(g=>keyFor(g[0])),possibleLinks);
    const relatedPanels=new Map<string,HTMLElement>();
    for (const group of groups) {
      const propertyGroup = element("details", "discovery-audit-candidate");
      propertyGroup.append(element("summary", "", group[0].propertyAddress + " · " + group.length + (group.length===1?" check":" checks")));
      for (const gap of group) {
      const row = element("div", "investigation-task");
      row.append(element("strong", "", gap.detail.criterion.userText));
      row.append(element("p", "helper", gap.detail.explanation));
      const reports = ledger.find(entry => sameResearchIdentity(entry, gap))?.evidenceCollected ?? [];
      for (const report of reports) {
        const observation = element("p", "", String(report.value) + " · " + report.qualifier + " · ");
        const link = element("a", "", report.publisher);
        link.href = report.sourceUrl; link.target = "_blank"; link.rel = "noopener noreferrer";
        observation.append(link);
        row.append(observation);
      }
      const lastAttempt = attempts.filter(attempt => sameResearchIdentity(attempt, gap))
        .sort((a,b) => b.checkedAt.localeCompare(a.checkedAt))[0];
      if (lastAttempt) row.append(element("p", "helper",
        lastAttempt.outcome === "not-found" ? "Previous check: no corroborating evidence found" :
          "Previous check: source unavailable"));
      row.append(element("p", "helper",
        (plan.some(task => sameResearchIdentity(task, gap)) ? "Recommended next check: " : "Next: ") +
        (gap.detail.nextAction ?? "Seek attributable evidence")));
      propertyGroup.append(row);
      }
      const id=keyFor(group[0]),cluster=clusters.get(id);
      if(cluster&&cluster.length>1){
        let panel=relatedPanels.get(cluster[0]);
        if(!panel){panel=element("details","discovery-audit-candidate");
          panel.append(element("summary","",group[0].propertyAddress+" · "+cluster.length+" possibly related source records"));
          relatedPanels.set(cluster[0],panel);investigationBody.append(panel);}
        propertyGroup.querySelector("summary")!.textContent=group[0].propertyPublisher+" · "+group.length+(group.length===1?" check":" checks");
        panel.append(propertyGroup);
      }else investigationBody.append(propertyGroup);
    }
  } else {
    investigationBody.append(element("p", "helper", "No unresolved mandatory requirements in this comparison."));
  }
  const marketAudit=ranking.marketStatusAudit;
  if(marketAudit?.warnings.length){
    investigationBody.append(element("p","helper",marketAudit.warnings.length+" records have unresolved market status or transaction; "+(marketAudit.counts.missing??0)+" lack status claims."));
    for(const task of plan.filter(t=>t.criterionId===MARKET_STATUS_RESEARCH_ID)){
      const row=element("div","investigation-task");
      row.append(element("strong","",task.propertyAddress+" · Listing availability"),element("p","helper","Recommended next check: "+task.reason));
      investigationBody.append(row);
    }
  }
  if (claimCount || attempts.length) {
    const history = element("details", "discovery-audit-candidate");
    history.append(element("summary", "",
      "Sources and checks · " + claimCount + " source claims · " +
      attempts.length + " inconclusive checks"));
    const historyBody = element("div", "evidence-body");
    for (const entry of ledger.filter(e => e.evidenceCollected.length)) {
      for (const claim of entry.evidenceCollected) {
        const row = element("p", "helper",
          entry.propertyAddress + " · " + entry.criterionId + ": " +
          String(claim.value) + " (" + claim.publisher + ", reported) ");
        const link = element("a", "", "Source");
        link.href = claim.sourceUrl;
        link.rel = "noopener noreferrer";
        link.target = "_blank";
        row.append(link);
        historyBody.append(row);
      }
    }
    for (const attempt of attempts) {
      const property = ranking.properties.find(p =>
        p.source.recordId === attempt.propertySourceId &&
        p.source.publisher === attempt.propertyPublisher);
      historyBody.append(element("p", "helper",
        (property?.address ?? attempt.propertySourceId) + " · " +
        attempt.criterionId + ": " +
        (attempt.outcome === "not-found" ? "No corroborating evidence found" :
          "Source unavailable") + " (" + attempt.checkedAt + ")"));
    }
    history.append(historyBody);
    investigationBody.append(history);
  }
  investigation.append(investigationBody);
  const counts = element("p", "helper",
    ranking.results.length + " source records preserved in this workspace. " +
    transactionCounts.sale + " source-supported purchase · " +
    transactionCounts.rental + " rental · " + transactionCounts.both +
    " both · " + transactionCounts.unknown + " transaction type unconfirmed. " +
    visibleResults.length + " cards in the current filter. " +
    "All saved records remain accessible. Actual viewport exposure is not measured.");
  const orderExplainer = opportunityPolicy;
  const provenanceDisclosure = element("details", "on-demand-section provenance-disclosure");
  provenanceDisclosure.append(element("summary", "", "How reliable is this information?"));
  if(ranking.workspace?.discoveryLimitation)provenanceDisclosure.append(element("p","helper",ranking.workspace.discoveryLimitation));
  provenanceDisclosure.append(notice, counts, orderExplainer);
  if(ranking.propertyResults)provenanceDisclosure.append(element("p","helper",(view?.counts.resolvedProperties??0)+" resolved property groups · "+(view?.counts.unresolvedIdentities??0)+" unresolved identities · "+(view?.counts.duplicateSourceRecords??0)+" grouped duplicate source records."));
  if(view) provenanceDisclosure.append(element("p","helper",
    "Discovery count: "+(view.counts.discovered??"unknown")+" · full records handed off: "+
    (view.counts.handedOff??ranking.results.length)+" · evaluated: "+view.counts.evaluated+
    " · all requirements supported: "+view.counts.eligible+" · needs verification: "+view.counts.needsVerification+
    " · recommended candidates: "+view.counts.recommended+" · cards in current filter: "+visibleResults.length+
    " · cross-publisher unique-home count and actual viewport exposure: unknown."));
  // Research is important, but three full technical panels are not the
  // primary decision interface. Keep all data available on demand.
  const research = element("details", "research-hub");
  research.open = researchExpanded;
  research.addEventListener("toggle", () => { researchExpanded = research.open; });
  const researchSummary = element("summary", "research-hub-title");
  const researchHeading = element("div", "research-hub-heading");
  researchHeading.append(element("strong", "", "Developer diagnostics"),element("span","helper","Widget "+__HOMELENS_WIDGET_VERSION__));
  researchSummary.append(researchHeading);
  const researchStats = element("div", "research-hub-stats");
  researchStats.append(element("span", "research-stat",
    ranking.properties.length + " full records"));
  const homesWithOpenChecks = canonicalCards.filter(result =>
    result.decision.criteria.some(detail => detail.criterion.importance === "must" &&
      (detail.status === "unknown" || detail.status === "conflicting"))).length;
  if (homesWithOpenChecks) researchStats.append(
    element("span", "research-stat research-stat-warning",
      homesWithOpenChecks + " records with open checks"));
  if (!audit || audit.discovered === null) researchStats.append(
    element("span", "research-stat research-stat-muted", "Coverage unknown"));
  
  research.append(researchSummary);
  const researchContents = element("div", "research-hub-content");
  const researchIntro = element("p", "research-intro",
    unknownMust
      ? "See the unresolved requirements, available evidence and the next check for each home."
      : "Review the information and sources behind these homes.");
  researchContents.append(researchStats, researchIntro, decisionBrief, investigation, auditPanel, provenanceDisclosure);
  // Render the exact already-delivered structured payload only on request.
  // No additional network calls or exposure of server-only raw source excerpts.
  const payload=element("details","discovery-audit diagnostic-payload");
  payload.append(element("summary","","Response received by HomeLens widget"));
  const payloadText=element("pre","diagnostic-json");
  payload.append(element("p","helper","Exact structured tool response for this saved revision. Includes retained listing records, validation and ranking; original search context and server-only raw excerpts may not be included."),payloadText);
  const snapshot=ranking;
  const authorizedPhotoCount=ranking.properties.filter(p=>p.photo?.displayAuthorized===true).length;
  researchContents.append(element("p","helper","Authorized direct photo URLs received: "+authorizedPhotoCount+" of "+ranking.properties.length+" saved listing records. Listing-page links are not direct photo URLs; receipt does not establish host image loading."));
  payload.addEventListener("toggle",()=>{if(payload.open&&!payloadText.textContent)payloadText.textContent=JSON.stringify(snapshot,null,2);});
  researchContents.append(payload);
  const warnings=ranking.handoffWarnings??[];
  if(warnings.length){
    const details=element("details","discovery-audit");
    details.append(element("summary","","Incomplete source handoff · "+warnings.length+" warnings"));
    for(const warning of warnings){
      const row=element("div","evidence-body");
      row.append(element("strong","",warning.propertyAddress+" · "+warning.claimKey),
        element("p","helper",warning.reason),
        element("p","helper","Saved value: "+String(warning.observedValue)+" ("+typeof warning.observedValue+")"+(warning.units?" · "+warning.units:warning.code==="missing-currency"?" · currency missing":"")));
      row.append(element("p","helper",warning.sourceText?"Original wording: "+warning.sourceText:"Original source wording not supplied"));
      const source=element("a","",warning.source.publisher+" · "+warning.source.recordId+" · "+warning.source.observedAt+" · Source");
      source.href=warning.source.url;source.target="_blank";source.rel="noopener noreferrer";
      row.append(source); details.append(row);
    }
    researchContents.append(details);
  }
  research.append(researchContents);
  results.classList.remove("empty");
  results.classList.add("ranked-explorer");
  results.dataset.workspaceRevision=String(ranking.workspace?.revision??"");
  results.dataset.workspaceSessionId=currentSession??"";
  results.dataset.activePropertyGroup=activePropertyGroup;
  results.dataset.cardCount=String(visibleResults.length);
  const geography=element("details","location-panel");geography.id="home-property-map";
  const mapDock=element("div","map-dock");mapDock.append(geography);
  const currentMapWorkspace=ranking.workspace?.sessionId??"";
  if(mapWorkspaceId!==currentMapWorkspace){mapWorkspaceId=currentMapWorkspace;mapEstimates.clear();mapExpanded=true;}
  geography.open=mapExpanded;
  const mapSummary=element("summary","","Map · "+visibleResults.length+" visible properties");
  const mapHost=element("div","real-map-host");
  const mapFeedback=element("p","helper","Map positions use listing-reported or estimated address coordinates.");
  mapFeedback.setAttribute("role","status");
  const mapLocate=element("button","secondary","Locate saved homes (up to 10)");
  mapLocate.type="button";
  const external=element("button","secondary","Open selected address in Google Maps");external.type="button";external.hidden=true;
  const externalStatus=element("p","helper");externalStatus.hidden=true;
  const mapRecords=new Map<string,RankProperty>();
  const known=new Map<string,MapLocation>();
  const retryable=new Map<string,"failed"|"budget">();
  const mapKeys=new Map<string,string>();
  for(const r of visibleResults){
    const id=identity(r);
    const property=ranking.properties.find(p=>p.source.publisher===r.decision.property.provider&&p.source.recordId===r.decision.property.sourceId);
    if(!property)continue;
    mapRecords.set(id,property);
    const cacheKey=JSON.stringify([id,r.canonicalProperty?.sourceRecordIds,property.address,property.city,property.state]);
    mapKeys.set(id,cacheKey);
    const members=ranking.properties.filter(p=>r.canonicalProperty?.sourceRecordIds.includes(JSON.stringify([p.source.publisher,p.source.recordId]))||p===property);
    const points=members.flatMap(p=>{
      const point=attributedLocation(p.source,p.dossier?.coordinates);
      return point&&mapPointValid(point)?[{latitude:point.latitude,longitude:point.longitude,kind:"listing-reported" as const,publisher:point.source.publisher,sourceUrl:point.source.url}]:[];
    });
    const point=consistentPoints(points);
    if(point)known.set(id,{id,status:"located",point});
    else if(point===null)known.set(id,{id,status:"conflicting"});
    else {
      const prepared=ranking.mapLocations?.find(location=>location.id===id);
      if(prepared&&(prepared.status==="located"&&prepared.point&&mapPointValid(prepared.point)||prepared.status==="unavailable"||prepared.status==="conflicting")){
        known.set(id,prepared);if(prepared.status==="located")mapEstimates.set(cacheKey,prepared);
      }else{const cached=mapEstimates.get(cacheKey);if(cached)known.set(id,cached);
        else if(prepared?.status==="failed"||prepared?.status==="budget")retryable.set(id,prepared.status);
      }
    }
  }
  const mapSession=ranking.workspace;
  let selectedMapId:string|undefined,inlineMapId:string|undefined,loadingMap=false,overviewWasOpen=mapExpanded;
  function selectMap(id:string){
    selectedMapId=id;external.hidden=!mapRecords.has(id);externalStatus.hidden=true;
    cardLocations.forEach((location,key)=>location.card.classList.toggle("map-selected",key===id));
    const result=visibleResults.find(r=>identity(r)===id);
    const property=mapRecords.get(id);
    if(!result||!property)return;
    const preview=map.selectionHost;
    if(inlineMapId){preview.hidden=true;return;}
    const link=element("button","secondary","View property details");link.type="button";
    link.addEventListener("click",()=>{
      const location=cardLocations.get(id);if(!location)return;
      location.scroller.scrollTo({left:galleryScrollLeft(location.scroller,location.card),behavior:"auto"});
      location.card.scrollIntoView({block:"nearest",inline:"nearest"});
    });
    link.setAttribute("aria-label","View details for "+result.decision.property.address);
    preview.replaceChildren(link);
    preview.hidden=false;
  }
  const map=renderPropertyMap(mapHost,usgsTopo,selectMap);
  function drawMap(focus?:string){
    const markers:MapMarker[]=visibleResults.flatMap(r=>{
      const id=identity(r),location=known.get(id);
      if(inlineMapId&&id!==inlineMapId)return [];
      const facts=cardLocations.get(id)?.card.querySelector(".consumer-facts")?.textContent??undefined;
      const photo=photoFor(r);
      return location?.status==="located"&&location.point?[{...location.point,id,address:r.decision.property.address,label:r.askingPrice?.status==="resolved"?fmtAsk(r.askingPrice):"Price unavailable",pinLabel:String(numbers.get(id)??""),facts,photo:photo&&allowedPhoto(photo)?photo:undefined}]:[];
    });
    mapSummary.textContent=inlineMapId?"Location on map":"Property locations · "+markers.length+" of "+visibleResults.length+" mapped";
    map.update(markers,focus,Boolean(inlineMapId));
    const scope=inlineMapId?[inlineMapId]:[...mapRecords.keys()];
    const remaining=scope.filter(id=>!known.has(id)).length;
    mapLocate.hidden=!mapSession||!remaining;
    mapLocate.textContent=inlineMapId?"Locate this address":"Locate "+Math.min(MAP_BATCH_LIMIT,remaining)+" more saved homes";
    const failed=scope.filter(id=>!known.has(id)&&retryable.get(id)==="failed").length;
    const deferred=scope.filter(id=>!known.has(id)&&retryable.get(id)==="budget").length;
    if(!loadingMap)mapFeedback.textContent=[markers.length+" mapped",remaining-failed-deferred+" not checked",
      ...(failed?[failed+" lookup failed"]:[]),...(deferred?[deferred+" lookup deferred"]:[]),
      scope.filter(id=>known.has(id)&&known.get(id)?.status!=="located").length+" unavailable or conflicting"].join(" · ")+".";
  }
  async function locateMap(preferred?:string){
    if(loadingMap||!mapSession)return;
    const candidates=(inlineMapId?[inlineMapId]:[...mapRecords.keys()]).filter(id=>!known.has(id));
    const ids=[...(preferred&&candidates.includes(preferred)?[preferred]:[]),...candidates.filter(id=>id!==preferred)].slice(0,MAP_BATCH_LIMIT);
    if(!ids.length)return;
    loadingMap=true;mapLocate.disabled=true;mapFeedback.textContent="Locating saved addresses… No property search is performed.";
    try{
      const response=await app.callServerTool({name:"locate_saved_homes",arguments:{sessionId:mapSession.sessionId,expectedRevision:mapSession.revision,propertyIds:ids}},{timeout:30000});
      const data=response.structuredContent as {kind?:string;sessionId?:string;revision?:number;locations?:MapLocation[]}|undefined;
      if(!geography.isConnected||ranking?.workspace?.sessionId!==mapSession.sessionId||ranking?.workspace?.revision!==mapSession.revision)return;
      if(response.isError||data?.kind!=="saved-map-locations"||data.sessionId!==mapSession.sessionId||data.revision!==mapSession.revision||!Array.isArray(data.locations))throw Error("Map lookup unavailable");
      for(const entry of data.locations)if(ids.includes(entry.id)&&(!entry.point||mapPointValid(entry.point))){
        if(entry.status!=="failed"&&entry.status!=="budget"){
          retryable.delete(entry.id);known.set(entry.id,entry);
          const key=mapKeys.get(entry.id);if(key&&entry.status==="located")mapEstimates.set(key,entry);
        }else retryable.set(entry.id,entry.status);
      }
      loadingMap=false;drawMap(selectedMapId);
    }catch{mapFeedback.textContent="Address lookup unavailable in this host. Try again or open the selected address externally.";}
    finally{loadingMap=false;mapLocate.disabled=false;}
  }
  external.addEventListener("click",async()=>{
    const property=selectedMapId&&mapRecords.get(selectedMapId);if(!property)return;
    const url=locationLookupUrl(property.address,property.city,property.state);
    try{const result=await app.openLink({url});if(result.isError)throw Error("Link unavailable");}
    catch{externalStatus.hidden=false;externalStatus.textContent="Map link: "+url;}
  });
  mapLocate.addEventListener("click",()=>void locateMap(selectedMapId));
  const syncMapButtons=()=>{
    for(const [key,location] of cardLocations){
      const button=location.card.querySelector<HTMLButtonElement>("[data-map-property-id]");
      if(button){const open=inlineMapId===key;button.textContent=open?"Close map":"Show on map";button.setAttribute("aria-expanded",String(open));}
    }
  };
  function releaseInlineMap(openInventory:boolean){
    inlineMapId=undefined;syncMapButtons();
    mapDock.append(geography);
    geography.open=openInventory;mapExpanded=openInventory;
    if(openInventory){if(selectedMapId)selectMap(selectedMapId);map.show();drawMap(selectedMapId);map.resetView();}
    else {map.hide();selectedMapId=undefined;cardLocations.forEach(l=>l.card.classList.remove("map-selected"));external.hidden=true;map.selectionHost.hidden=true;drawMap();}
  }
  // Only the user's disclosure click changes the saved overview preference.
  // Native toggle events are asynchronous and can arrive from detached maps
  // during a host remount, refresh or move into/out of a property card.
  mapSummary.addEventListener("click",event=>{
    event.preventDefault();
    if(!geography.isConnected)return;
    if(inlineMapId){releaseInlineMap(overviewWasOpen);return;}
    mapExpanded=!geography.open;
    geography.open=mapExpanded;
    if(mapExpanded){map.show();drawMap(selectedMapId);}
    else map.hide();
  });
  geography.append(mapSummary,mapFeedback,mapLocate,external,externalStatus,mapHost);
  closePropertyMapOnSwipe=id=>{if(inlineMapId===id)releaseInlineMap(overviewWasOpen);};
  openPropertyMap=(id,locate=true)=>{
    if(inlineMapId===id){releaseInlineMap(overviewWasOpen);return;}
    const dock=cardLocations.get(id)?.mapDock;
    if(!dock)return;
    // Mount the exact selected map inside the owning full-width property card.
    if(!inlineMapId)overviewWasOpen=geography.open;
    inlineMapId=id;mapExpanded=overviewWasOpen;dock.append(geography);
    syncMapButtons();
    selectMap(id);geography.open=true;map.show();drawMap(id);
    if(locate&&!known.has(id))void locateMap(id);
  };
  drawMap();
  const contextPanel=element("section","consumer-context");
  const context=ranking.searchContext;
  if(context?.observations.length){
    const topics=new Map<string,SearchContext["observations"]>();
    for(const observation of context.observations){
      const group=topics.get(observation.topic)??[];
      group.push(observation);topics.set(observation.topic,group);
    }
    for(const [topic,observations] of topics){
      const group=element("section","context-topic");
      group.append(element("h3","consumer-section-title",topic));
      const entries=element("div","context-entries");
      for(const observation of observations){
        const entry=element("article","context-entry");
        const link=element("a","context-source",observation.source.publisher);
        link.href=observation.source.url;link.target="_blank";link.rel="noopener noreferrer";
        entry.append(element("strong","",observation.title),element("p","",observation.detail),link);
        entries.append(entry);
      }
      group.append(entries);contextPanel.append(group);
    }
  }
  if(context?.questions.length){
    const refine=element("section","context-topic");
    refine.append(element("h3","consumer-section-title","Refine your search"));
    for(const question of context.questions){
      const row=element("div","context-question");
      row.append(element("strong","",question.question));
      if(question.choices?.length){
        const choices=element("div","context-choices");
        const feedback=element("p","helper","");
        for(const choice of question.choices){
          const button=element("button","",choice);button.type="button";
          button.addEventListener("click",async()=>{
            const buttons=choices.querySelectorAll("button");buttons.forEach(b=>b.disabled=true);
            try{
              const sent=await app.sendMessage({role:"user",content:[{type:"text",text:"For my current HomeLens search, "+question.question+" My preference: "+choice+". Keep my other requirements unchanged."}]});
              if(sent.isError)throw new Error("Message not accepted");
              feedback.textContent="Sent to chat. Refresh saved results after the update.";
            }catch{
              feedback.textContent="Please reply in chat with: "+choice;
              buttons.forEach(b=>b.disabled=false);
            }
          });
          choices.append(button);
        }
        row.append(choices,feedback);
      }else row.append(element("p","helper","Reply in chat to refine this preference."));
      refine.append(row);
    }
    contextPanel.append(refine);
  }
  if(ranking.workspace){
    const refine=element("section","context-topic");
    refine.append(element("h3","consumer-section-title","Explore further"));
    const choices=element("div","context-choices");
    const feedback=element("p","helper");feedback.setAttribute("role","status");
    if(ranking.textPresentation?.radiusScreenings?.some(r=>r.unknown>0)){
      const button=element("button","","Check saved home distances");button.type="button";button.disabled=!connected;
      button.addEventListener("click",async()=>{
        const workspace=ranking?.workspace;if(!workspace||rankingBusy)return;
        button.disabled=true;rankingBusy=true;
        syncFavoriteControls();
        feedback.textContent="Checking up to ten saved addresses; no new listings.";
        try{
          const response=await app.callServerTool({name:"check_saved_home_distances",arguments:{sessionId:workspace.sessionId,expectedRevision:workspace.revision}},{timeout:30000});
          if(response.isError)throw Error("Distance check unavailable");
        }catch{feedback.textContent="Distance check not confirmed. Refreshing saved results before any retry.";}
        finally{
          rankingBusy=false;syncFavoriteControls();button.disabled=false;
          if(ranking?.workspace?.sessionId===workspace.sessionId)await refreshSavedResults();
        }
      });
      choices.append(button);
    }
    for(const {label,request} of explorePrompts(ranking.criteria,transactionVisible,context?.geography)){
      const button=element("button","",label);button.type="button";button.disabled=!connected;
      button.addEventListener("click",async()=>{
        const workspace=ranking?.workspace;if(!workspace||rankingBusy||!connected)return;
        button.disabled=true;
        // The canonical comparison is a read-only tool, not a host research prompt.
        if(label==="Compare saved homes"){
          rankingBusy=true;syncFavoriteControls();
          feedback.textContent="Loading saved comparison…";
          try{
            const result=await app.callServerTool({name:"get_home_comparison",arguments:{sessionId:workspace.sessionId,expectedRevision:workspace.revision}},{timeout:15000});
            const comparison=(result as ToolResult).structuredContent;
            if(result.isError||!comparison||!("kind" in comparison)||comparison.kind!=="saved-home-comparison"||
               comparison.workspace.sessionId!==workspace.sessionId||comparison.workspace.revision!==workspace.revision||
               ranking?.workspace?.sessionId!==workspace.sessionId||ranking.workspace.revision!==workspace.revision)
              throw Error("Saved comparison unavailable or outdated");
            feedback.textContent="";
            showSavedComparison(comparison);notifyLayout();
          }catch{
            feedback.textContent="Could not load the saved comparison. Refresh saved results and retry.";
          }finally{
            rankingBusy=false;syncFavoriteControls();button.disabled=!connected;
          }
          return;
        }
        try{
          const sent=await app.sendMessage({role:"user",content:[{type:"text",text:request+" Workspace "+workspace.sessionId+" revision "+workspace.revision+"."}]});
          if(sent.isError)throw Error("Message not accepted");
          feedback.textContent="Requested in chat.";
        }catch{feedback.textContent="Could not send request. Ask in chat instead.";}
        finally{button.disabled=false;}
      });
      choices.append(button);
    }
    refine.append(choices,feedback);contextPanel.append(refine);
  }
  function makeSchoolAction(propertyId?:string){
    const group=element("div","school-batch-controls");
    const retry=propertyId&&ranking?.schoolResearch?.individual?.find(t=>t.propertyId===propertyId)?.retryLevels?.length;
    const button=element("button","secondary",propertyId?(retry?"Retry nearby schools":"Explore nearby schools"):"Check schools for more saved homes");
    button.type="button";button.dataset.schoolAction=propertyId??"batch";
    const feedback=element("p","helper",propertyId?"":"Checks the next "+Math.min(ranking?.schoolResearch?.batchLimit??5,ranking?.schoolResearch?.onDemand?.length??0)+" eligible saved homes.");
    feedback.setAttribute("role","status");
    button.addEventListener("click",async()=>{
      if(rankingBusy||!ranking?.workspace)return;
      const workspace=ranking.workspace;
      rankingBusy=true;syncFavoriteControls();
      document.querySelectorAll<HTMLButtonElement>("[data-school-action]").forEach(b=>b.disabled=true);
      feedback.textContent="Checking nearby schools… No new property search.";
      if(propertyId){const schoolDetails=group.closest(".card-school-section")?.querySelector<HTMLDetailsElement>(".card-school-details");if(schoolDetails)schoolDetails.open=true;}
      try{
        if(!connected)throw new Error("Host not connected");
        const updated=await app.callServerTool({name:"check_nearby_schools",arguments:{sessionId:workspace.sessionId,expectedRevision:workspace.revision,presentation:"widget",...(propertyId?{propertyId}:{})}});
        const latest=(updated as ToolResult).structuredContent;
        if(updated.isError||!latest||!("kind" in latest)||latest.kind!=="ranked-sourced-properties"||
          latest.workspace?.sessionId!==workspace.sessionId||ranking?.workspace?.sessionId!==workspace.sessionId)throw new Error("Unexpected school response");
        if(latest.workspace.revision>workspace.revision){
          // renderRanking restores the actual selected property and its open
          // outer details and nested school disclosure across this revision.
          render(updated as ToolResult);
        }else feedback.textContent="No additional eligible school research needed.";
      }catch{
        feedback.textContent="Could not check schools. Refresh saved results and retry; no new property search is needed.";
      }finally{
        rankingBusy=false;syncFavoriteControls();
        document.querySelectorAll<HTMLButtonElement>("[data-school-action]").forEach(b=>b.disabled=false);
      }
    });
    group.append(button,feedback);
    return group;
  }
  const schoolPanel=element("section","school-batch-controls");
  const schoolResearch=ranking.schoolResearch;
  if(schoolResearch?.onDemand?.length&&ranking.workspace)schoolPanel.append(makeSchoolAction());
  const countNote=element("p","explorer-count-note",ranking.results.length+" listing records reviewed"+(ranking.discoveryReceipt?.metadataOnly?" · "+ranking.discoveryReceipt.metadataOnly+" additional leads not evaluated":"")+" · Search coverage may be incomplete.");
  if(ranking.textPresentation?.inventoryCoverage)researchContents.prepend(element("p","helper",ranking.textPresentation.inventoryCoverage.summary));
  // One saved workspace, two presentation densities. Keep the advanced
  // controls mounted so expanding never requires a refresh or another search.
  const criteriaSummary=element("section","inline-criteria-summary");
  criteriaSummary.setAttribute("aria-label","Active search criteria");
  for(const [importance,label] of [["must","Must-haves"],["prefer","Preferences"]] as const){
    const labels=ranking.criteria.filter(c=>c.importance===importance).map(rankCriterionLabel);
    if(!labels.length)continue;
    const line=element("p","criteria-summary-line");
    line.append(element("strong","",label+": "),document.createTextNode(labels.join(" · ")));
    criteriaSummary.append(line);
  }
  for(const screen of ranking.textPresentation?.radiusScreenings??[]){
    const line=element("p","criteria-summary-line");
    line.append(element("strong","","Radius screen: "),document.createTextNode(
      screen.within+" within · "+screen.outside+" outside · "+screen.unknown+" unknown"+(screen.conflicting?" · "+screen.conflicting+" conflicting":"")+
      " ("+screen.radius.distance+" "+screen.radius.unit+" to "+screen.radius.anchor+", approximate straight-line; saved entries)"));
    criteriaSummary.append(line);
  }
  criteriaSummary.hidden=!criteriaSummary.childElementCount;
  const filterBar=element("div","consumer-filter-bar expanded-only");
  filterBar.append(criteriaDisclosure,extraFilters);
  if(intent==="buy"&&ranking.workspace)filterBar.append(renderPurchasePriceRange(ranking));
  const refresh = $<HTMLDivElement>("#workspace-refresh");
  const controls=element("div","consumer-controls");
  controls.append(...(recommended.length?[sortControls]:[]),refresh);
  if(activePropertyGroup!=="browse"&&activePropertyGroup!=="favorites"){
    const back=element("button","property-group-button","Back to recommendations");back.type="button";
    back.addEventListener("click",()=>{activePropertyGroup="browse";renderRanking();});
    controls.append(back);
  }
  if(schoolPanel.childElementCount)extraFilters.append(schoolPanel);
  if(ranking.favorites){
    const fav=element("button","property-group-button favorites-filter",(activePropertyGroup==="favorites"?"Back to recommendations · "+transactionVisible.filter(r=>favoriteIds.has(identity(r))).length+" saved":"♥ Favorites · "+transactionVisible.filter(r=>favoriteIds.has(identity(r))).length));fav.type="button";
    fav.setAttribute("aria-pressed",String(activePropertyGroup==="favorites"));
    fav.title="Favorites are saved for this search session only.";
    fav.addEventListener("click",()=>{activePropertyGroup=activePropertyGroup==="favorites"?"browse":"favorites";renderRanking();});controls.append(fav);
    const status=element("p","favorite-status",favoriteFeedback);status.setAttribute("role","status");controls.append(status);
  }
  results.replaceChildren(heading, ...(activePropertyGroup==="browse"?[decisionNote]:[]), criteriaSummary, controls, filterBar, galleryHost, ...(visibleResults.length?[mapDock]:[]),
    ...(contextPanel.childElementCount?[contextPanel]:[]), countNote, ...(developerDiagnosticsEnabled?[research]:[]));
  syncFavoriteControls();
  if(geography.isConnected){geography.open=mapExpanded;if(mapExpanded){map.show();drawMap();}}
  galleryRestores.forEach(restore=>restore());
  galleryRefreshes.forEach(refresh=>refresh());
  const previousMap=previousCards.find(p=>p.mapOpen);
  if(previousMap&&cardLocations.get(previousMap.propertyId)?.scroller.dataset.activePropertyId===previousMap.propertyId)openPropertyMap(previousMap.propertyId,false);
}

function showTab(tab: string): void {
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
    button.setAttribute("aria-selected", String(button.dataset.tab === tab));
  });
  const results = $<HTMLDivElement>("#results");
  if (ranking) { renderRanking(); return; }
  results.classList.remove("ranked-explorer");
  results.classList.add("empty");
  if (comparison) {
    const toggle = element("button", "secondary comparison-edit-toggle", "Edit criteria");
    toggle.type = "button";
    toggle.setAttribute("aria-expanded", String(document.body.classList.contains("criteria-expanded")));
    toggle.addEventListener("click", () => {
      const expanded = document.body.classList.toggle("criteria-expanded");
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.textContent = expanded ? "Hide criteria" : "Edit criteria";
    });
    const table = element("div", "comparison-table");
    table.setAttribute("role", "table");
    table.style.setProperty("--property-count", String(comparison.properties.length));
    const items = comparison.properties.map((property, index) => ({
      property, key: property.property.provider + ":" + property.property.sourceId, index
    }));
    const header = element("div", "comparison-row comparison-header");
    header.setAttribute("role", "row");
    header.append(element("strong", "", "Requirement"));
    for (const item of items) {
      const head = element("div", "comparison-property");
      head.append(element("strong", "", item.property.property.address),
        element("small", "", "Property " + (item.index + 1) + " · " +
          item.property.classification.replaceAll("-", " ")));
      header.append(head);
    }
    table.append(header);
    for (const row of comparison.rows) {
      const line = element("div", "comparison-row");
      line.setAttribute("role", "row");
      line.append(element("strong", "comparison-label", row.criterion.userText +
        (row.criterion.importance === "must" ? " · Required" : " · Preferred")));
      for (const [index, cell] of row.cells.entries()) {
        const wrapper = element("div", "comparison-cell");
        wrapper.append(element("span", "comparison-cell-name", items[index].property.property.address));
        const statusLabel = cell.status === "verified" ? "Source-supported" :
          cell.status === "unknown" ? "Needs verification" : cell.status;
        wrapper.append(element("strong", "evidence-status evidence-" + cell.status, statusLabel));
        if (cell.actual !== undefined) wrapper.append(element("span", "actual", String(cell.actual)));
        wrapper.append(evidenceDetails(cell.sourceReferences, cell.explanation, cell.nextAction));
        line.append(wrapper);
      }
      table.append(line);
    }
    results.replaceChildren(
      toggle,
      element("strong", "", "Side-by-side · " + items.length + " supplied properties"),
      element("p", "helper", "Source-supported means reported by the supplied evidence, not independently verified. No market-wide winner is established."),
      table
    );
    return;
  }
  const group = assessedProperty?.classification === "confirmed-property-fit" ? "exact" :
    assessedProperty?.classification === "known-mismatch" ? "near" : "verify";
  document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
    const badge = button.querySelector(".tab-count");
    if (badge) badge.textContent = assessedProperty && button.dataset.tab === group ? "1" : "0";
  });
  if (assessedProperty && tab === group) {
    const heading = element("strong", "", assessedProperty.property.address);
    const label = element("p", "helper", "Attribute assessment: " +
      assessedProperty.classification.replaceAll("-", " ") +
      ". Source reports are not independently validated; listing availability is unknown.");
    const list = element("div", "compact-evidence-list");
    for (const item of assessedProperty.criteria) {
      const card = element("div", "compact-evidence-row");
      const headline = element("div", "evidence-headline");
      headline.append(element("strong", "", item.criterion.userText),
        element("span", "evidence-status evidence-" + item.status,
          item.status === "verified" ? "Source-supported" :
          item.status === "unknown" ? "Needs verification" : item.status));
      card.append(headline, evidenceDetails(item.evidence.map(e => e.source), item.explanation, item.nextAction));
      list.append(card);
    }
    const warnings = element("p", "helper", assessedProperty.dataWarnings.length
      ? "Data limitations: " + assessedProperty.dataWarnings.join("; ")
      : "Property record only; listing activity is not established.");
    results.replaceChildren(heading, label, list, warnings);
    return;
  }
  const headings: Record<string, string> = {
    exact: "No confirmed matches yet", near: "No near matches yet", verify: "Nothing to verify yet"
  };
  const descriptions: Record<string, string> = {
    exact: "No properties have been retrieved. Confirmed matches require evidence for every must-have.",
    near: "Homes with known trade-offs will appear here without changing your criteria.",
    verify: "Properties missing evidence about a must-have appear here."
  };
  results.replaceChildren(
    element("div", "empty-art", "⌂"),
    element("strong", "", headings[tab] || headings.exact),
    element("p", "", descriptions[tab] || descriptions.exact)
  );
}
// Host conversational mutations do not necessarily deliver a tool result to an
// already mounted iframe. Check only the small saved revision receipt when
// visible; fetch the full widget projection only after a newer revision.
let revisionCheckInFlight=false, widgetInView=false;
const revisionObserver= new IntersectionObserver(entries=>{
  widgetInView=entries.some(entry=>entry.isIntersecting);
  if(widgetInView)void checkSavedRevision();
});
async function checkSavedRevision():Promise<void>{
  const requested=ranking?.workspace;
  if(!requested||!connected||rankingBusy||revisionCheckInFlight||!widgetInView||document.visibilityState!=="visible")return;
  revisionCheckInFlight=true;
  try{
    const result=await app.callServerTool({name:"get_home_workspace_state",arguments:{sessionId:requested.sessionId}},{timeout:10000});
    const state=result.structuredContent as {kind?:string;workspace?:{sessionId:string;revision:number}}|undefined;
    if(!result.isError&&state?.kind==="home-workspace-state"&&state.workspace?.sessionId===requested.sessionId&&
       Number.isSafeInteger(state.workspace.revision)&&ranking?.workspace?.sessionId===requested.sessionId&&state.workspace.revision>ranking.workspace.revision)
      await refreshSavedResults();
  }catch{/* Keep current cards; manual Refresh remains available. */}
  finally{revisionCheckInFlight=false;}
}
let revisionInterval:number|undefined;
function startRevisionWatching(){
  if(revisionInterval!==undefined||document.visibilityState!=="visible")return;
  revisionObserver.observe(document.documentElement);
  revisionInterval=window.setInterval(()=>void checkSavedRevision(),15000);
}
function stopRevisionWatching(){
  if(revisionInterval!==undefined)window.clearInterval(revisionInterval);
  revisionInterval=undefined;
  revisionObserver.disconnect();
  widgetInView=false;
}
function resumeVisibleWorkspace(){
  if(document.visibilityState!=="visible")return;
  startRevisionWatching();
  if(!connected)return;
  // The host may restore a zero/stale iframe size even at the same revision.
  // Reannounce the existing layout before any network read.
  notifyLayout();
  if(pendingBootstrap&&!document.body.classList.contains("workspace-ready"))void loadSavedWidget();
  else void checkSavedRevision();
}
document.addEventListener("visibilitychange",()=>document.visibilityState==="visible"?resumeVisibleWorkspace():stopRevisionWatching());
window.addEventListener("focus",resumeVisibleWorkspace);
window.addEventListener("pageshow",resumeVisibleWorkspace);
window.addEventListener("pagehide",stopRevisionWatching);
startRevisionWatching();

async function refreshSavedResults(): Promise<void> {
  if (!ranking?.workspace || !connected || rankingBusy) return;
  const requested = ranking.workspace;
  const feedback = $<HTMLSpanElement>("#refresh-status");
  rankingBusy = true;
  syncFavoriteControls();
  feedback.textContent = "Refreshing saved results…";
  try {
    const result = await app.callServerTool({
      name: "get_home_workspace", arguments: { sessionId:requested.sessionId, presentation:"widget" }
    },{timeout:15000});
    const latest = (result as ToolResult).structuredContent;
    if (result.isError || !latest || !("kind" in latest) || latest.kind!=="ranked-sourced-properties")
      throw Error("Unexpected workspace response");
    const outcome=classifyWorkspaceRefresh(requested,ranking?.workspace,latest);
    favoriteFeedback="";
    render(result as ToolResult);
    notifyLayout();
    feedback.textContent = outcome==="updated"?"Results updated.":"Results refreshed." + (developerDiagnosticsEnabled?" · Saved revision "+latest.workspace!.revision:"");
  } catch {
    feedback.textContent = "Could not reload saved results. Previous results are unchanged.";
  } finally {
    rankingBusy = false;
    syncFavoriteControls();
  }
}

function showSavedComparison(response:SavedComparison):void {
  document.body.classList.add("saved-comparison-mode");
  const panel=$<HTMLElement>("#saved-comparison");
  const heading=element("h2","","All saved homes");
  const revision=element("p","helper",developerDiagnosticsEnabled?"HomeLens "+response.runtimeReceipt.version+" · Saved revision "+response.workspace.revision:"");
  const notes=response.comparison.notes.map(note=>element("p","helper",note));
  const table=element("table","saved-inventory-table");
  const head=element("thead",""),header=element("tr","");
  for(const label of response.comparison.columns)header.append(element("th","",label));
  head.append(header);table.append(head);
  const body=element("tbody","");
  for(const row of response.comparison.rows){
    const tr=element("tr","");
    row.cells.forEach((value,index)=>{
      const td=element("td","",value);
      if(index===0&&row.sourceUrl.startsWith("https://")){
        const link=element("a","",value);link.href=row.sourceUrl;link.target="_blank";link.rel="noopener noreferrer";
        td.replaceChildren(link);
      }
      tr.append(td);
    });
    body.append(tr);
  }
  table.append(body);
  const scroll=element("div","saved-inventory-scroll");scroll.append(table);
  const exportDetails=element("details","");exportDetails.append(element("summary","","Exact Markdown comparison"));
  const markdown=element("textarea","saved-inventory-markdown");markdown.value=response.markdown;markdown.readOnly=true;markdown.rows=8;
  exportDetails.append(markdown);
  const returnControls:HTMLElement[]=[];
  if(ranking?.workspace?.sessionId===response.workspace.sessionId){
    const back=element("button","secondary","Back to saved homes");back.type="button";
    back.addEventListener("click",()=>{
      document.body.classList.remove("saved-comparison-mode");
      notifyLayout();
    });
    returnControls.push(back);
  }
  panel.replaceChildren(...returnControls,heading,...(developerDiagnosticsEnabled?[revision]:[]),...notes,scroll);
  if(response.metadataOnly.length){
    const leads=element("details","");leads.append(element("summary","","Metadata-only leads ("+response.metadataOnly.length+")"));
    for(const lead of response.metadataOnly)leads.append(element("p","helper",lead.address+" — "+(lead.reason??"not fully acquired")));
    panel.append(leads);
  }
  if(response.unaccounted.length)panel.append(element("p","helper",response.unaccounted.length+" additional traced identities without saved records."));
  panel.append(exportDetails);
}

function render(result: ToolResult): void {
  const response = result.structuredContent;
  if (!response) return;
  if ("kind" in response && (response.kind==="home-widget-bootstrap"||response.kind==="favorite-mutation-receipt")) return;
  if ("kind" in response && response.kind==="workspace-operation-error") {
    document.body.classList.add("saved-comparison-mode");
    $<HTMLElement>("#saved-comparison").replaceChildren(element("h2","","Workspace unavailable or outdated"),element("p","",response.message),element("p","helper","No changes saved. "+(response.currentRevision===null?"Read or recover the workspace before retrying.":"Current saved revision: "+response.currentRevision)));
    return;
  }
  if ("kind" in response && response.kind==="saved-home-comparison") {
    showSavedComparison(response);
    return;
  }
  document.body.classList.remove("saved-comparison-mode");
  // Host-supplied data may arrive after the iframe mounts; avoid briefly
  // displaying the generic search preview as though it were the active workspace.
  document.body.classList.add("workspace-ready");
  $<HTMLDivElement>("#workspace-refresh").hidden = !("kind" in response && response.kind === "ranked-sourced-properties" && response.workspace);
  if ("kind" in response && response.kind === "ranked-sourced-properties") {
    // A new response is a new workspace (or new sourced result set); open on
    // best matches rather than inheriting a previously scrolled filter.
    const incomingIdentity = response.workspace?.sessionId ??
      response.reviewedAt + ":" + response.properties.map(p => p.source.publisher + ":" + p.source.recordId).join("|");
    if (incomingIdentity !== activeWorkspaceIdentity) {
      activePropertyGroup = "browse";
      favoriteFeedback="";
      activeSort="best-match";
      researchExpanded=false;
      requirementsExpanded=false;
      activeWorkspaceIdentity = incomingIdentity;
    }
    document.body.classList.add("consumer-ranking");
    ranking = response; comparison = undefined; assessedProperty = undefined;
    if(response.workspace) {
      $<HTMLSpanElement>("#refresh-status").textContent=developerDiagnosticsEnabled?"Saved revision "+response.workspace.revision:"";
    }
    // Hydrate the visible workspace from the same tool output as the ranking.
    // Property facts are never inferred, and no search/provider request is made.
    syncDecisionCriteria(response.criteria);
    selectMode(response.transactionIntent??"buy");
    const knownCities = [...new Set(response.properties.map(item => item.city.trim()).filter(Boolean))];
    city.value = knownCities.length === 1 ? knownCities[0] : "";
    renderSummary();
    document.body.classList.add("comparison-mode");
    document.body.classList.remove("criteria-expanded");
    $<HTMLSpanElement>("#data-indicator").textContent = "Listing details may change";
    showTab("exact");
    updateStatus("Ranked caller-supplied properties. Change priorities to recompute.");
    return;
  }
  document.body.classList.remove("consumer-ranking");
  $<HTMLElement>("#results").before($<HTMLElement>("#workspace-refresh"));
  ranking = undefined;
  if ("kind" in response && response.kind === "property-comparison") {
    comparison = response;
    assessedProperty = undefined;
    document.body.classList.add("comparison-mode");
    document.body.classList.remove("criteria-expanded");
    syncDecisionCriteria(response.criteria);
    $<HTMLSpanElement>("#data-indicator").textContent = "Comparison · supplied evidence";
    showTab("verify");
    updateStatus("Compared supplied properties. Active listing status is unknown; no overall winner inferred.");
    return;
  }
  if ("property" in response && Array.isArray(response.criteria)) {
    // Render explicitly handed-off evidence. This does not create a listing or map pin.
    assessedProperty = response;
    comparison = undefined;
    document.body.classList.remove("comparison-mode", "criteria-expanded");
    syncDecisionCriteria(response.criteria.map(item => item.criterion));
    $<HTMLSpanElement>("#data-indicator").textContent = "Supplied property evidence";
    const group = assessedProperty.classification === "confirmed-property-fit" ? "exact" :
      assessedProperty.classification === "known-mismatch" ? "near" : "verify";
    showTab(group);
    updateStatus("Property evidence assessed. Current sale/rent availability is still unknown.");
    return;
  }
  // No legacy criteria-only preview contract is accepted. A plain search
  // must arrive through sourced workspace tools, never an empty preview.
  throw new Error("Unsupported HomeLens widget response");
}
$<HTMLButtonElement>("#refresh-results").addEventListener("click", () => void refreshSavedResults());
document.querySelectorAll<HTMLButtonElement>("[data-tab]").forEach(button => {
  button.addEventListener("click", () => showTab(button.dataset.tab || "exact"));
});
city.addEventListener("input", renderSummary);
$<HTMLButtonElement>("#reset").addEventListener("click", () => { search.criteria = []; renderCriteria(); });
$<HTMLButtonElement>("#add").addEventListener("click", () => {
  newForm.hidden = false;
  $<HTMLInputElement>("#new-title").focus();
});
$<HTMLButtonElement>("#cancel").addEventListener("click", () => { newForm.hidden = true; newForm.reset(); });
newForm.addEventListener("submit", event => {
  event.preventDefault();
  const title = $<HTMLInputElement>("#new-title").value.trim();
  if (!title) return;
  const target = $<HTMLInputElement>("#new-target").value.trim();
  const importance = $<HTMLSelectElement>("#new-importance").value as Importance;
  search.criteria.push({ id: "custom-" + String(Date.now()) + "-" + String(search.criteria.length), title, target, importance, sourceSupport: "unknown" });
  newForm.reset(); newForm.hidden = true; renderCriteria();
});
const app = new App({ name: "HomeLens", version: __HOMELENS_WIDGET_VERSION__ }, { availableDisplayModes: ["inline", "fullscreen"] }, {webMcpBridge:false,autoResize:true});

/** Respect host-provided typography, colors, appearance, and display modes.
 * ChatGPT and Claude supply their own tokens; standalone uses HomeLens defaults.
 */
let localFullControls=false;
let acknowledgedDisplayMode:"inline"|"fullscreen"|"pip"="inline";
function applyWorkspaceDensity(context:ReturnType<typeof app.getHostContext>,mode=acknowledgedDisplayMode):void{
  acknowledgedDisplayMode=mode;
  const canExpand=Boolean(context?.availableDisplayModes?.includes("fullscreen"));
  const expanded=mode==="fullscreen"||(!canExpand&&localFullControls);
  document.documentElement.dataset.displayMode=mode;
  document.documentElement.dataset.workspaceDensity=expanded?"full":"compact";
  const button=$<HTMLButtonElement>("#expand-view");
  button.hidden=false;
  button.textContent=canExpand?(expanded?"Exit expanded view":"Expand view"):(expanded?"Compact view":"Full controls");
  button.setAttribute("aria-expanded",String(expanded));
}
function applyHostAppearance(context: ReturnType<typeof app.getHostContext>): void {
  if (!context) return;
  document.documentElement.dataset.host = "embedded";
  if (context.theme) {
    document.documentElement.dataset.theme = context.theme;
    applyDocumentTheme(context.theme);
  }
  if (context.styles?.variables) applyHostStyleVariables(context.styles.variables);
  if (context.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
  const inset = context.safeAreaInsets;
  if (inset) {
    const main = document.querySelector<HTMLElement>("main");
    if (main) {
      main.style.paddingTop = "max(12px, " + inset.top + "px)";
      main.style.paddingRight = "max(12px, " + inset.right + "px)";
      main.style.paddingBottom = "max(12px, " + inset.bottom + "px)";
      main.style.paddingLeft = "max(12px, " + inset.left + "px)";
    }
  }
  applyWorkspaceDensity(context,context.displayMode??acknowledgedDisplayMode);
}
app.onhostcontextchanged = context => {try{applyHostAppearance(context);}catch{/* retain usable default appearance */}};
$<HTMLButtonElement>("#expand-view").addEventListener("click", async () => {
  const context = app.getHostContext();
  const desired = acknowledgedDisplayMode === "fullscreen" ? "inline" : "fullscreen";
  if (!context?.availableDisplayModes?.includes("fullscreen")) {
    localFullControls=!localFullControls;
    applyWorkspaceDensity(context);
    return;
  }
  if (!context.availableDisplayModes.includes(desired)) return;
  const button=$<HTMLButtonElement>("#expand-view");
  button.disabled=true;
  try{
    const result=await app.requestDisplayMode({ mode: desired });
    applyWorkspaceDensity(app.getHostContext(),result.mode);
  }catch{
    // Fullscreen may be denied by the host; do not pretend it opened.
    button.title="Could not change display mode. Try again.";
  }finally{button.disabled=false;}
});

let pendingBootstrap:{workspace:{sessionId:string;revision:number}}|undefined;
let loadingSession:string|undefined;
const mountRecovery=createMountRecovery(id=>{
  if(document.body.classList.contains("workspace-ready")&&ranking?.workspace?.sessionId===id)return;
  pendingBootstrap??={workspace:{sessionId:id,revision:0}};
  if(pendingBootstrap.workspace.sessionId===id)void loadSavedWidget();
});
let loadSequence=0;
let loadingTimer:ReturnType<typeof setTimeout>|undefined;
// Explicitly notify the host after paint as a supplement to SDK auto-sizing.
// Prevent a loading-only iframe from being left at a stale/zero height.
function notifyLayout(){
  if(!connected||document.visibilityState!=="visible")return;
  requestAnimationFrame(()=>{
    if(document.visibilityState!=="visible"||window.innerWidth<=0)return;
    const root=document.documentElement,old=root.style.height;
    root.style.height="max-content";
    const height=Math.max(100,Math.ceil(root.getBoundingClientRect().height));
    root.style.height=old;
    void app.sendSizeChanged({width:Math.ceil(window.innerWidth),height}).catch(()=>{});
  });
}
function loadingStatus(message:string,retry=false):void{
  $<HTMLElement>("#workspace-loading-status").textContent=message;
  $<HTMLButtonElement>("#workspace-retry").hidden=!retry;
  notifyLayout();
}
function clearLoadingTimer(){if(loadingTimer!==undefined)clearTimeout(loadingTimer);loadingTimer=undefined;}
function startLoadingTimer(){
  clearLoadingTimer();
  loadingTimer=setTimeout(()=>loadingStatus("HomeLens did not receive saved workspace data. Reopen the saved workspace in ChatGPT or retry if available.",Boolean(connected&&pendingBootstrap)),15000);
}
async function loadSavedWidget():Promise<void>{
  const bootstrap=pendingBootstrap;
  if(!connected||!bootstrap||loadingSession===bootstrap.workspace.sessionId)return;
  const previousReady=ranking?.workspace?.sessionId===bootstrap.workspace.sessionId&&document.body.classList.contains("workspace-ready")?ranking:undefined;
  loadingSession=bootstrap.workspace.sessionId;
  const sequence=++loadSequence;
  loadingStatus("Loading saved HomeLens properties…");
  startLoadingTimer();
  try{
    const result=await app.callServerTool({name:"get_home_workspace",arguments:{sessionId:bootstrap.workspace.sessionId,presentation:"widget"}},{timeout:15000});
    if(sequence!==loadSequence)return;
    const data=(result as ToolResult).structuredContent;
    if(result.isError||!data||!("kind" in data)||data.kind!=="ranked-sourced-properties"||
       data.workspace?.sessionId!==bootstrap.workspace.sessionId||data.workspace.revision<Math.max(bootstrap.workspace.revision,pendingBootstrap?.workspace.sessionId===bootstrap.workspace.sessionId?pendingBootstrap.workspace.revision:0))
      throw new Error("Saved workspace data unavailable");
    render(result as ToolResult);
    clearLoadingTimer();
    pendingBootstrap=undefined;notifyLayout();
  }catch{
    if(sequence!==loadSequence)return;
    clearLoadingTimer();
    // A transient read error must not hide a previously rendered same-session snapshot.
    if(previousReady&&ranking===previousReady){
      $<HTMLSpanElement>("#refresh-status").textContent="Could not refresh. Previous results are unchanged.";
      notifyLayout();
    }else{
      document.body.classList.remove("workspace-ready","saved-comparison-mode");
      loadingStatus("Could not load the saved HomeLens workspace. Retry without searching again.",true);
    }
  }finally{if(loadingSession===bootstrap.workspace.sessionId)loadingSession=undefined;}
}
$<HTMLButtonElement>("#workspace-retry").addEventListener("click",()=>void loadSavedWidget());
// A missed result can occur even when the host delivers the full tool arguments.
// Register both handlers before connecting; only a valid workspace ID can recover.
app.ontoolinput=value=>{
  const id=workspaceIdFromToolInput(value.arguments);
  if(!id||document.body.classList.contains("workspace-ready")&&ranking?.workspace?.sessionId===id)return;
  if(pendingBootstrap?.workspace.sessionId!==id){
    ++loadSequence;loadingSession=undefined;
    pendingBootstrap={workspace:{sessionId:id,revision:0}};
  }
  mountRecovery.input(value.arguments);
};
app.ontoolresult = value => {
  const result=value as ToolResult, data=result.structuredContent;
  const receipt=value as {structuredContent?:{kind?:string;workspace?:{sessionId:string;revision:number}}};
  const update=receipt.structuredContent;
  if(update?.kind&&["home-workspace-state","home-workspace-summary","home-workspace-mutation-receipt","home-workspace-import-receipt","property-research-receipt","home-compact-receipt"].includes(update.kind)){
    if(!revisionCheckInFlight&&update.workspace&&ranking?.workspace?.sessionId===update.workspace.sessionId&&update.workspace.revision>ranking.workspace.revision)
      void refreshSavedResults();
    return;
  }
  if(data&&"kind" in data&&data.kind==="favorite-mutation-receipt")return;
  if(rankingBusy&&ranking?.workspace&&(!data||( "kind" in data&&data.kind==="workspace-operation-error")))return;
  if(data&&"kind" in data&&data.kind==="ranked-sourced-properties"&&data.workspace&&ranking?.workspace?.sessionId===data.workspace.sessionId&&data.workspace.revision<ranking.workspace.revision)return;
  if(data&&"kind" in data&&data.kind==="home-widget-bootstrap"){
    if(ranking?.workspace?.sessionId===data.workspace.sessionId&&ranking.workspace.revision>=data.workspace.revision&&document.body.classList.contains("workspace-ready")){
      // A restored host can replay the original bootstrap. Keep the current
      // snapshot instead of loading it again or replacing it with stale data.
      mountRecovery.result();
      if(pendingBootstrap?.workspace.sessionId===data.workspace.sessionId)pendingBootstrap=undefined;
      resumeVisibleWorkspace();
      return;
    }
    mountRecovery.result();
    pendingBootstrap=data;
    // New hosts can deliver the saved snapshot in the same tool result,
    // avoiding a second read during first paint. Older hosts may omit metadata.
    const initial=result._meta?.homeLensWidgetData as RankingOutput|undefined;
    if(initial?.kind==="ranked-sourced-properties"&&initial.workspace?.sessionId===data.workspace.sessionId&&initial.workspace.revision===data.workspace.revision&&
       !(ranking?.workspace?.sessionId===data.workspace.sessionId&&ranking.workspace.revision>data.workspace.revision)){
      try{
        ++loadSequence;
        render({structuredContent:initial});
        clearLoadingTimer();
        pendingBootstrap=undefined;notifyLayout();
        return;
      }catch{document.body.classList.remove("workspace-ready","saved-comparison-mode");/* Fall back to the existing revision-safe read. */}
    }
    if(connected)void loadSavedWidget();
    return;
  }
  mountRecovery.result();
  if(!data&&pendingBootstrap){if(connected)void loadSavedWidget();return;}
  ++loadSequence;
  pendingBootstrap=undefined;
  if(!data){
    clearLoadingTimer();
    if(ranking?.workspace&&document.body.classList.contains("workspace-ready")){resumeVisibleWorkspace();return;}
    loadingStatus("HomeLens did not receive structured results. Reopen the saved workspace in ChatGPT.");return;
  }
  try{render(result);clearLoadingTimer();notifyLayout();}
  catch{clearLoadingTimer();document.body.classList.remove("workspace-ready","saved-comparison-mode");loadingStatus("HomeLens could not display the results. Reopen the saved workspace in ChatGPT.");}
};
if(developerDiagnosticsEnabled)document.querySelector("#workspace-loading-help")?.append(" · Widget "+__HOMELENS_WIDGET_VERSION__);
startLoadingTimer();
renderCriteria();
app.connect(undefined,{timeout:10000}).then(() => {
  connected = true;
  try{applyHostAppearance(app.getHostContext());}catch{/* host styles must not block the saved results */}
  mountRecovery.connected();
  if(pendingBootstrap&&pendingBootstrap.workspace.revision>0)void loadSavedWidget();
  else if(ranking){try{renderRanking();}catch{/* prepared results stay available; explicit Refresh retries a saved read */}}
  notifyLayout();
  updateStatus("Connected. Source-backed HomeLens results appear when the search tool supplies property records.");
}).catch(() => {clearLoadingTimer();loadingStatus("ChatGPT widget connection unavailable. Reopen the saved HomeLens workspace in ChatGPT.");});

