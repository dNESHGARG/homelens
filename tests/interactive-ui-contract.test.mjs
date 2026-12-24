import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const html = readFileSync(new URL("../clients/chatgpt/index.html", import.meta.url), "utf8");
const src = readFileSync(new URL("../clients/chatgpt/src.ts", import.meta.url), "utf8");
const css = readFileSync(new URL("../clients/chatgpt/styles.css", import.meta.url), "utf8");
test("enhanced HomeLens has editable criteria and evidence-aware result views", () => {
  for (const id of ["criteria", "criteria-count", "add", "new-criterion", "summary", "results", "status"]) assert.match(html, new RegExp('id="' + id + '"'));
  for (const tab of ["exact","near","verify"]) assert.match(html, new RegExp('data-tab="' + tab + '"'));
  assert.match(html, /Map appears with verified coordinates/);
});
test("widget does not fabricate listings or hide missing evidence", () => {
  assert.match(html, /No fabricated pins/);
  assert.match(html, /Unconfirmed criteria do not count as matches/);
  assert.match(src, /No properties have been retrieved/);
  assert.match(src, /app\.callServerTool/);
  assert.doesNotMatch(src, /preview_home_search/);
  assert.match(html, /Waiting for sourced results/);
});
test("user can adjust requirements and buy or rent without hardwired source", () => {
  assert.match(src, /renderCriterion/);
  assert.match(src, /importance\.addEventListener/);
  assert.match(src, /selectMode/);
  assert.doesNotMatch(src, /RENTCAST_API_KEY|api\.rentcast\.io/);
});

test("decision widgets derive criteria from tool results instead of fictional defaults", () => {
  assert.match(src, /let search: SearchState = \{ transaction: "buy", city: "", criteria: \[\] \}/);
  assert.match(src, /syncDecisionCriteria\(response\.criteria\)/);
  assert.match(src, /syncDecisionCriteria\(response\.criteria\.map\(item => item\.criterion\)\)/);
  assert.doesNotMatch(src, /Sunset water view|Bay sunset view|3–4/);
});
test("comparison is a compact, evidence-aware matrix rather than tall evidence cards", () => {
  assert.match(src, /comparison-table/);
  assert.match(src, /comparison\.properties\.length/);
  assert.match(src, /evidenceDetails\(cell\.sourceReferences/);
  assert.match(src, /details", "evidence-details"/);
  assert.match(src, /Source-supported means reported by the supplied evidence, not independently verified/);
  assert.match(css, /\.comparison-row/);
  assert.match(css, /\.compact-evidence-row/);
});

test("host-adaptive widget uses MCP host colors, typography and supported display modes", () => {
  assert.match(src, /applyHostStyleVariables\(context\.styles\.variables\)/);
  assert.match(src, /applyHostFonts\(context\.styles\.css\.fonts\)/);
  assert.match(src, /app\.getHostContext\(\)/);
  assert.match(src, /app\.requestDisplayMode/);
  assert.match(src, /context\.availableDisplayModes/);
  assert.match(html, /id="expand-view"/);
  assert.match(css, /\[data-host="embedded"\]/);
  assert.match(css, /var\(--color-text-primary/);
});
test("comparison prioritizes usable width and stacks both properties in narrow host frames", () => {
  assert.match(src, /comparison-mode/);
  assert.match(src, /criteria-expanded/);
  assert.match(src, /comparison-cell-name/);
  assert.match(css, /body\.comparison-mode \.shell/);
  assert.match(css, /body\.comparison-mode \.comparison-row\{min-width:0;grid-template-columns:1fr\}/);
  assert.match(css, /body\.comparison-mode \.shell > section\[aria-label="Search criteria"\]\{display:none\}/);
});

test("HL-028 makes editing optional and consolidates research behind a single disclosure",()=>{
  assert.match(src,/let requirementsExpanded = false/);
  assert.match(src,/criteriaDisclosure\.open = requirementsExpanded/);
  assert.match(src,/current\.criteria\.length <= 5/);
  assert.match(src,/results\.replaceChildren\(heading, \.\.\.\(activePropertyGroup==="browse"\?\[decisionNote\]:\[\]\), criteriaSummary, controls, filterBar, galleryHost, \.\.\.\(visibleResults\.length\?\[mapDock\]:\[\]\)/);
  assert.match(css,/\.criteria-disclosure\.criteria-compact \.compact-evidence-list\{/);
  assert.match(css,/overflow-x:auto/);
  assert.match(src,/const research = element\("details", "research-hub"\)/);
  assert.match(src,/researchContents\.append\(researchStats, researchIntro, decisionBrief, investigation, auditPanel, provenanceDisclosure\)/);
  assert.match(src,/research\.open = researchExpanded/);
  assert.match(src,/Source records found & saved/);
});

test("the widget loads an external stylesheet with a single canonical compact layout",()=>{
  assert.match(html,/href="\.\/styles\.css"/);
  assert.doesNotMatch(html,/<style>/);
  assert.match(css,/\/\* Workspace: one authoritative layout/);
  assert.doesNotMatch(css,/\/\* Precise, dense controls|\/\* HL-013 audit fix/);
  assert.equal((css.match(/\.criteria-disclosure\.criteria-compact \.compact-evidence-row\s*\{/g) ?? []).length,2);
  assert.match(css,/align-items:flex-start/);
  assert.match(css,/grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,150px\),1fr\)\)/);
  assert.match(src,/groupResearchChecks\(unresolved\)/);
  assert.match(src,/Developer diagnostics/);
  assert.match(src,/Source records found & saved/);
});
test("evidence and fees use tested pure classifiers rather than repeated regexes in card UI",()=>{
  assert.match(src,/import \{[^}]*\bgroupReportedCosts\b[^}]*\bgroupReportedPrices\b[^}]*\bsameResearchIdentity\b[^}]*\} from "\.\/property-evidence\.ts"/);
  assert.match(src,/groupReportedCosts\(claims\)/);
  assert.doesNotMatch(src,/hasPositiveFeatureReport\(/);
  assert.match(src,/sameResearchIdentity\(/);
  assert.doesNotMatch(src,/const monetaryClaims = claims\.filter/);
  assert.doesNotMatch(src,/const costAmount =/);
});


test("ranked cards render named read-only criterion checklist rows with text", () => {
  assert.match(src,/checklistGroups\(result\.decision\.criteria\)/);
  assert.match(src,/checklistStatus\(detail\.status\)/);
  assert.match(src,/rankCriterionLabel\(detail\.criterion as RankCriterion\)/);
  assert.match(src,/information\.append\(element\("span", "property-checklist-status", presentation\.label\)\)/);
  assert.doesNotMatch(src,/Listing reports a patio/);
  assert.match(src,/Details & sources/);
  assert.doesNotMatch(src,/supportedMust \+ " supported"/);
  for (const state of ["supported","unknown","conflicting","contradicted"])
    assert.ok(css.includes(".property-checklist-row."+state));
});

test("recommended cards and briefing use canonical decision projection with explicit filter and revision metadata",()=>{
  assert.match(src,/const recommended = view \? fromIds\(view\.orders\[activeSort\]/);
  assert.doesNotMatch(src,/const best = recommended\.slice\(0, 2\)/);
  assert.match(src,/view\?\.presentation\?\.headline/);
  assert.match(src,/activePropertyGroup = "browse"/);
  assert.match(src,/const browsePlan=view\?\.browse\?\?buildBrowseSections\(/);
  assert.match(src,/Why not recommended/);
  assert.match(src,/Incomplete source handoff/);
  assert.match(src,/card\.dataset\.propertyId=identity\(result\)/);
  assert.match(src,/results\.dataset\.cardCount=String\(visibleResults\.length\)/);
  assert.match(src,/results\.dataset\.workspaceRevision/);
  assert.match(src,/if\(result\.askingPrice\)/);
  assert.match(src,/results\.dataset\.workspaceRevision/);
  assert.match(src,/listing records reviewed.*additional leads not evaluated/);
  assert.match(src,/Metadata only · not evaluated/);
  assert.match(src,/Search coverage may be incomplete/);
});

test("explorer preserves all groups and evidence while minimizing technical surface",()=>{
  assert.match(src,/extraFilters\.append\(extraGroups\)/);
  assert.match(src,/researchExpanded=false/);
  assert.match(src,/attributedLocation\(p\.source,p\.dossier\?\.coordinates\)/);
  assert.match(src,/renderPropertyMap\(mapHost,usgsTopo/);
  assert.match(src,/openPropertyMap\(identity\(result\)\)/);
  assert.match(src,/app\.openLink\(\{url\}\)/);
  assert.match(src,/locationLookupUrl\(property\.address/);
  assert.match(src,/const photo=photoFor\(result\)/);
  assert.match(css,/#results\.ranked-explorer/);
});

test("live explorer hides empty geography and inactive sort, removes empty-state width constraints",()=>{
 assert.match(src,/\.\.\.\(visibleResults\.length\?\[mapDock\]:\[\]\)/);
 assert.match(src,/\.\.\.\(recommended\.length\?\[sortControls\]:\[\]\)/);
 assert.match(src,/results\.classList\.remove\("empty"\)/);
 assert.match(css,/#results\.ranked-explorer p\{max-width:none;text-align:left\}/);
});

test("consumer cards keep explanations out of the primary browse surface",()=>{
  assert.match(src,/technical\.append\(checklist\)/);
  assert.match(src,/technical\.append\(line\)/);
  assert.match(src,/body\.append\(\.\.\.supplementary,technical, element/);
  assert.match(src,/content\.prepend\(\.\.\.priceNodes\)/);
  assert.match(src,/panel\.append\(cardMapDock,details\)/);
  assert.match(src,/consumer-check-summary-label/);
  assert.match(src,/reasonPanel\.open=false/);
  assert.match(src,/extraFilters\.open=false/);
  assert.match(css,/consumer-ranking.*property-price/);
  assert.match(css,/consumer-ranking.*property-card\{flex:0 0 100%/);
});

test("consumer browse sections independently scroll while original inventory and payload stay inspectable",()=>{
  const projection=readFileSync(new URL("../packages/application/src/decision-view.ts",import.meta.url),"utf8");
  for(const label of ["Top Recommendations","Worth a Closer Look","Great Alternatives","If You Stretch Your Budget","Availability Unclear","Off Market","Excluded Properties"])assert.ok(projection.includes(label));
  assert.match(src,/for\(const section of gallerySections\)renderGallery/);
  assert.match(src,/const gallerySections=withHistoricalGalleryLast\(/);
  assert.match(src,/view\?\.consumer\?\.budgetOverages/);
  assert.match(src,/Response received by HomeLens widget/);
  assert.match(src,/payloadText\.textContent=JSON\.stringify\(snapshot,null,2\)/);
  assert.match(src,/Homes & filters/);
  assert.match(src,/researchExpanded = false/);
  assert.match(src,/filter\(section=>section.items.length\)/);
});

test("widget bootstrap has bounded loading, explicit same-session retry and a visible unavailable state",()=>{
  assert.match(html,/id="workspace-loading-status"/);
  assert.match(html,/id="workspace-retry"/);
  assert.match(src,/home-widget-bootstrap/);
  assert.match(src,/sessionId:bootstrap.workspace.sessionId,presentation:"widget"/);
  assert.match(src,/timeout:15000/);
  assert.match(src,/data.workspace.revision<Math.max\(bootstrap.workspace.revision/);
  assert.match(src,/Could not load the saved HomeLens workspace/);
  assert.match(src,/workspace-retry.*loadSavedWidget/);
  assert.doesNotMatch(css,/body:not\(.workspace-ready\)::before/);
});

test("selected property map and evidence stay inside their owning carousel card",()=>{
  assert.match(src,/panel\.append\(cardMapDock,details\)/);
  assert.match(src,/mapDock:propertyPanels\.get\(identity\(item\)\)!\.mapDock/);
  assert.match(src,/content\.append\(cardActions,panel\)/);
  assert.match(src,/section\.append\(scroller\)/);
  assert.doesNotMatch(src,/panelHost/);
  assert.match(src,/closePropertyMapOnSwipe\(activeId\)/);
  assert.match(css,/\.property-card\{flex:0 0 100%;width:100%;max-width:100%;box-sizing:border-box;scroll-snap-align:start;scroll-snap-stop:always\}/);
  assert.match(src,/if\(inlineMapId&&id!==inlineMapId\)return \[\]/);
  assert.match(src,/if\(inlineMapId\)\{preview.hidden=true;return;\}/);
  assert.match(src,/dock\.append\(geography\)/);
  assert.match(src,/if\(inlineMapId===id\)\{releaseInlineMap\(overviewWasOpen\);return;\}/);
  assert.match(src,/open\?"Close map":"Show on map"/);
  assert.match(src,/mapDock\.append\(geography\)/);
  assert.match(src,/renderPropertyMap\(mapHost,usgsTopo,selectMap\)/);
  assert.match(src,/preview\.replaceChildren\(link\)/);
  assert.match(src,/preview\.hidden=false/);
  assert.doesNotMatch(src,/geography\.scrollIntoView/);
});

test("control size families and visible centered disclosure controls",()=>{
  assert.match(css,/--control-height:44px/);
  assert.match(css,/--control-compact-height:36px/);
  assert.match(css,/button:not\(\[hidden\]\),\.consumer-card-actions a\{\s*display:inline-flex;align-items:center;justify-content:center/);
  assert.doesNotMatch(html,/data-mode=/);
  assert.match(css,/details>summary\{\s*display:flex;align-items:center;justify-content:flex-start/);
  assert.match(css,/\[hidden\]\{display:none!important\}/);
  assert.match(css,/details\[open\]>summary::before/);
});


test("transaction scope follows the saved conversational intent without permanent switch",()=>{
  assert.doesNotMatch(html,/data-mode=|transaction-status/);
  assert.doesNotMatch(src,/updateTransactionIntent|pendingTransaction/);
  assert.match(src,/selectMode\(response\.transactionIntent\?\?"buy"\)/);
  assert.match(src,/canonicalCards\.filter\(result=>matchesTransaction\(result,intent\)\)/);
  assert.match(src,/const lookup = new Map\(transactionVisible\.map/);
  assert.match(src,/items:transactionVisible\.filter\(r=>favoriteIds\.has/);
});

test("explicit property and batch school controls use the compact widget receipt and saved identity",()=>{
  assert.match(src,/schoolResearch\?\.individual\?\?ranking.schoolResearch\?\.onDemand\)\?\.some\(t=>t.propertyId===identity\(result\)\)/);
  assert.match(src,/Retry nearby schools/);
  assert.match(src,/schools.append\(makeSchoolAction\(identity\(result\)\)\)/);
  assert.match(src,/presentation:"widget",\.\.\.\(propertyId\?\{propertyId\}:\{\}\)/);
  assert.match(src,/extraFilters.append\(schoolPanel\)/);
  assert.match(src,/Research accessibility/);
  assert.match(src,/app\.sendMessage\(\{role:"user",content:\[\{type:"text",text:"Research accessibility features only/);
  assert.match(src,/do not claim compliance or perform another property search/);
});

 test("all card listing sources are visible and equally clickable, separate from status evidence",()=>{
  assert.match(src,/renderSourceLinks\("Listing sources",links\)/);
  assert.match(src,/renderSourceLinks\("Additional status evidence",additionalStatusSourceLinks\(links,statusReports\)\)/);
  assert.match(src,/for\(const link of items\)/);
  assert.match(src,/bindListingLink\(anchor,link.url\)/);
  assert.match(src,/if\(links.length===1\)\{/);
  assert.doesNotMatch(src,/marketStatusListingLink|Other listing sources/);
});


test("compact browse card combines status and fit, preserves scope and keeps actions together",()=>{
  assert.match(src,/const statusRow=element\("div","consumer-status-row"\)/);
  assert.match(src,/if\(!recommendedCard\|\|!result.decision.criteria.some/);
  assert.match(src,/statusRow.append\(element\("p","property-opportunity"/);
  assert.match(src,/statusRow.append\(element\("span","consumer-fit-count"/);
  assert.match(src,/result.opportunity\?\.status==="sale-reported"&&budget\?\.length===1/);
  assert.match(src,/consumer-scope-warning",scopeDescription/);
  assert.match(src,/factsLine.after\(statusRow\)/);
  assert.match(src,/cardActions.append\(detailsButton\);content.append\(cardActions,panel\)/);
  assert.match(css,/\.consumer-status-row\{display:flex;align-items:center;flex-wrap:wrap/);
  assert.match(css,/\.consumer-card-actions\{flex-wrap:wrap\}/);
});

test("compact card groups named checks and explicit numeric shortfalls",()=>{
  const rows=src.slice(src.indexOf('const quickChecks = element("div", "consumer-checks")'),src.indexOf('const overage=view?.consumer?.budgetOverages'));
  assert.ok(rows.includes("checklistGroups(result.decision.criteria)"));
  assert.ok(rows.includes("rankCriterionLabel(criterion??detail.criterion as RankCriterion)"));
  assert.ok(rows.includes("items.join(\" · \")"));
  assert.ok(rows.includes("shortfall.amount.toLocaleString"));
  assert.ok(rows.includes('["supported","Supported"]'));
  assert.ok(rows.includes('["unknown","Unconfirmed"]'));
  assert.ok(rows.includes('["contradicted","Not met"]'));
  assert.ok(rows.includes('["conflicting","Conflicting"]'));
  assert.doesNotMatch(src,/presentation\.icon|property-checklist-icon/);
});
test("same stable property numbers are used by the widget and mapped pins",()=>{
  assert.match(src,/const numbers=propertyNumbers\(browsePlan\.flatMap/);
  assert.match(src,/element\("span","property-number",String\(number\)\)/);
  assert.match(src,/pinLabel:String\(numbers\.get\(id\)/);
});

test("developer diagnostics are detached from the default consumer layout",()=>{
  assert.ok(src.includes('new URLSearchParams(window.location.search).get("debug")==="1"'));
  assert.ok(src.includes("...(developerDiagnosticsEnabled?[research]:[])"));
  assert.ok(src.includes('if(developerDiagnosticsEnabled)document.querySelector("#workspace-loading-help")'));
  assert.ok(src.includes('developerDiagnosticsEnabled?"Saved revision "+response.workspace.revision:""'));
  assert.ok(src.includes('const listing=element("a","consumer-listing-link","View listing & photos")'));
});

test("saved revision restores active card and nested school disclosure, without new map research",()=>{
  assert.match(src,/results\.dataset\.workspaceSessionId===currentSession/);
  assert.match(src,/scroller\.dataset\.activePropertyId/);
  assert.match(src,/schoolDetails\.open=true/);
  assert.match(src,/if\(state\.detailsOpen\)panel\?\.setDetails\(true\)/);
  assert.match(src,/if\(schools&&state\.detailsOpen&&state\.schoolsOpen\)schools\.open=true/);
  assert.match(src,/openPropertyMap\(previousMap\.propertyId,false\)/);
  assert.match(src,/if\(locate&&!known\.has\(id\)\)void locateMap\(id\)/);
});


test("inline results keep an active criteria summary and hide only advanced workspace controls",()=>{
  assert.match(html,/data-workspace-density="compact"/);
  assert.match(src,/ranking.criteria.filter\(c=>c.importance===importance\).map\(rankCriterionLabel\)/);
  assert.match(src,/labels.join\(" · "\)/);
  assert.match(src,/consumer-filter-bar expanded-only/);
  assert.match(css,/data-workspace-density="compact"[^\n]+expanded-only\{display:none\}/);
  assert.match(css,/\.inline-criteria-summary\{display:none\}/);
  assert.match(src,/controls.append\(fav\)/);
  assert.match(src,/applyWorkspaceDensity\(app.getHostContext\(\),result.mode\)/);
  assert.match(src,/localFullControls=!localFullControls/);
});

test("first paint consumes the same-revision prepared widget snapshot when delivered, with legacy fallback",()=>{
  assert.match(src,/result\._meta\?\.homeLensWidgetData/);
  assert.match(src,/initial\.workspace\.revision===data\.workspace\.revision/);
  assert.match(src,/render\(\{structuredContent:initial\}\)/);
  assert.match(src,/if\(connected\)void loadSavedWidget\(\)/);
  assert.match(src,/app\.ontoolinput=/);
  assert.match(src,/mountRecovery\.input\(value.arguments\)/);
  assert.match(src,/mountRecovery\.result\(\)/);
  assert.match(src,/app\.sendSizeChanged/);
  assert.match(src,/webMcpBridge:false,autoResize:true/);
});

test("canonical inline overview keeps one map after galleries, scan-through rows, evidence and refinement",()=>{
  assert.match(src,/element\("div","map-dock"\)/);
  assert.doesNotMatch(src,/element\("div","map-dock expanded-only"\)/);
  assert.match(src,/let mapExpanded=true/);
  assert.match(src,/mapEstimates.clear\(\);mapExpanded=true/);
  assert.match(src,/geography.open=mapExpanded;if\(mapExpanded\)\{map.show\(\);drawMap\(\);\}/);
  assert.match(src,/mapSummary.addEventListener\("click",event=>/);
  assert.doesNotMatch(src,/geography.addEventListener\("toggle"/);
  assert.match(src,/map.update\(markers,focus,Boolean\(inlineMapId\)\)/);
  assert.match(src,/galleryHost, \.\.\.\(visibleResults.length\?\[mapDock\]:\[\]\)/);
  assert.match(src,/compact-property-index/);
  assert.match(src,/row.addEventListener\("click",\(\)=>\{focus\(cardIndex\)/);
  assert.match(src,/Explore further/);
  assert.match(src,/explorePrompts\(ranking.criteria,transactionVisible,context\?\.geography\)/);
  assert.match(src,/card.dataset.cardTone=propertyCardTone/);
  assert.match(css,/data-card-tone="recommended"/);
  assert.match(css,/data-card-tone="alternative"/);
  assert.match(css,/data-card-tone="historical"/);
  assert.match(css,/compact-property-row\[aria-pressed="true"\]/);
  assert.match(src,/releaseInlineMap\(overviewWasOpen\)/);
  assert.match(src,/dock.append\(geography\)/);
  assert.doesNotMatch(src,/data.presentationContext==="after-summary"/);
  assert.doesNotMatch(css,/body.after-conversational-summary \.consumer-checks/);
  assert.doesNotMatch(css,/body.after-conversational-summary \.card-feature-section/);
  assert.doesNotMatch(src,/detail\.criterion\.importance==="prefer"\?" \(preferred\)"/);
  assert.match(css,/#summary span\{[^}]+line-height:1.5/);
});

test("gallery gutters align snap, arrow and map navigation and selected scan rows",()=>{
  assert.match(css,/--gallery-gutter:8px;gap:12px;padding:6px var\(--gallery-gutter\) 14px;scroll-padding-inline:var\(--gallery-gutter\)/);
  assert.match(css,/display:grid;margin:4px 8px 12px;padding:4px/);
  assert.match(src,/left:galleryScrollLeft\(scroller,card\)/);
  assert.match(src,/scroller.scrollLeft=galleryScrollLeft\(scroller,selected\)/);
  assert.match(src,/left:galleryScrollLeft\(location.scroller,location.card\)/);
  assert.match(src,/galleryCardIndex\(cards.map/);
});

test("compact cards bound research previews and resize to the active property",()=>{
  assert.match(src,/const preview=researchFindings.filter[\s\S]*?slice\(0,4\)/);
  assert.match(src,/Research highlights/);
  assert.match(src,/Attributed research findings[\s\S]*technical.append\(full\)/);
  assert.match(src,/multiResidenceNotice/);
  assert.match(src,/Workspace full/);
  assert.match(src,/new ResizeObserver\(syncHeight\)/);
  assert.match(src,/observer of galleryHeightObservers.splice\(0\)/);
});

test("decision section headings use semantic theme colors without replacing explicit labels",()=>{
  assert.match(src,/section\.dataset\.sectionId=id/);
  for(const id of ["top","recommended-details","closer-look","known-mismatch","historical-reference"])assert.ok(css.includes('[data-section-id="'+id+'"] .consumer-section-title'));
  assert.match(css,/consumer-section \.consumer-section-title\{font-size:20px/);
  assert.match(css,/max-width:480px\)\{\.consumer-section \.consumer-section-title\{font-size:18px/);
});
