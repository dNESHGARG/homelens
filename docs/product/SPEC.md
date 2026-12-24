# HomeLens — Product Specification

**Version:** 0.6 · **Updated:** 2026-12-17 · **Status:** target experience; partially implemented

## Assignment and product

**Original assignment:** Build a ChatGPT plugin to find US homes using any criteria specified by the user. Properties need not currently be for sale. Prioritize the experience inside ChatGPT.

**HomeLens:** an interactive, evidence-aware home finder inside ChatGPT. The user searches conversationally, inspects consistent results, changes which criteria matter, and sees explainable eligibility and personalized ranking. HomeLens synthesizes authorized property observations; it is not a proprietary nationwide listing database.

**Hypothesis:** source-aware normalization, deterministic hard filters, and immediate re-ranking can reduce incorrect property selections and user effort compared with ordinary ChatGPT. This has not yet been demonstrated in a controlled study.

## Primary user journey (release target)

1. User describes arbitrary US-home requirements in ChatGPT, including buying, renting, or off-market research.
2. ChatGPT discovers candidate homes through authorized host tools or an authorized HomeLens provider. Source information must be explicitly supplied to the MCP service; the service does not see ambient ChatGPT web results.
3. HomeLens validates normalized property facts, retains source identity and timestamps, and marks missing or contradictory evidence without inventing values.
4. HomeLens evaluates user criteria at three priority levels: **Must have**, **Good to have**, and **Not needed**.
5. Results show an eligibility category, explainable preference-fit measure, source attribution, unresolved requirements and actionable verification steps.
6. The user updates importance/weights (and eventually numerical targets) through a direct interface or conversational refinement. The same unmodified property observations are re-evaluated without unnecessary retrieval.
7. When new discovery or an explicit refresh is requested, source observations are retrieved anew and labeled with honest freshness and coverage information.

**Current implementation boundary:** MCP can rank caller-supplied observations; complete host discovery-to-ranking and seamless conversational/widget synchronization still require live validation. No claim of autonomous live scraping or verified current sale/rent status.

## Functional requirements

### Criteria
- Preserve original requirement text and stable IDs; do not silently relax or replace criteria.
- Numeric requirements may use at-least/at-most thresholds against sourced numeric fields.
- Named listing-reported views (specific bridges, skyline, common natural views) support independent simple view criteria with an on-site sightline confirmation note. Generic views do not establish particular landmarks.
- Qualitative and relational requirements (e.g., Bay Bridge visible from a west-facing patio; step-free entrance-to-primary-bedroom route) remain unverified unless evidence supports the *whole relationship*. A generic listing description must not be treated as physical verification.
- Must / Good to have / Not needed governs eligibility and scoring. User-provided preference weight is optional, finite, nonnegative, and independent of mandatory status.

### Evidence and availability
- Attributed listing descriptions referencing an ordinary amenity (e.g. a patio) support discovery fit in green with an on-site confirmation note; not independent verification. Clearly conditional, negated, nearby, alternative and compound claims remain unresolved or contradicted.
- Attribute observations include publisher, source-record identity and observation time. Source URLs are traceable pointers, not proof that the server fetched the page.
- Property/unit identities must not be conflated. Invalid identities are excluded; unknown or conflicting claims cannot become confirmed matches.
- Distinguish retrieval time, provider update time and separately verified status; never fabricate missing timestamps.
- Current for-sale/rental availability must be independently supported by appropriate source evidence. A historical sale or residential property record is not an active listing.
- Suppress unsupported match or market-coverage claims. Never seed production with benchmark fixture addresses, amounts or photos.

### Decision engine
- **Eligible:** every Must criterion source-supported and no known conflict.
- **Needs verification:** at least one Must unknown or conflicting, with no established hard mismatch.
- **Known mismatch:** at least one required attribute does not meet the threshold.
- **Excluded:** property identity/quality invalid.
- **Preference fit:** 100 × sum(weight of supported Good-to-have criteria) / sum(weight of all Good-to-have criteria), with separate unresolved weight. An absent preference denominator produces *no score*, not 100%. Scores represent declared preference support, not confidence or probability.
- Eligibility groups sort before optional preference fit: an ineligible property cannot win by accumulating bonus points. Reasons and next verification actions accompany each property. Rankings are deterministic for identical inputs.

### Presentation and interaction
- ChatGPT is the primary host. Prefer native cards/maps where they already provide useful browsing. The MCP widget should provide direct, linked priority/weight editing and consistent re-ranking, not an unrelated second search experience.
- Every property uses a consistent representation of identity, source, status, known facts, unknowns, eligibility and optional fit.
- Changing priorities uses the exact same source observations. Refresh and rediscovery are distinct actions; local re-ranking must not cause paid API calls.
- The user can understand why a home's ranking changed and which facts were not established.

### Cost handling
- US-only search scope (buy, rent and off-market); reject explicitly international requests. A missing asking-price currency defaults to USD for a US property, visibly labeled as an assumption, respecting explicit currency and contradictions. Original source values are immutable.
- For rental affordability, distinguish advertised rent, required monthly charges, optional charges, one-time fees, annual fees and missing mandatory costs. Annualized comparisons must be labeled and agree between cards/tables.
- Unknown mandatory fees prevent a guaranteed all-in-budget conclusion. Never interpret omission as zero.

## Architecture and extension points

- `plugins/homelens`: host instructions for discovery and evidence handoff.
- `apps/mcp-server`: thin validated MCP tool contracts and UI resources.
- `packages/domain`: criteria and claim/provenance semantics.
- `packages/data`: provider-neutral property records and sanitization.
- `packages/application`: evidence evaluation, sourcing orchestration and personalized ranking.
- `packages/providers`: optional licensed source adapters; no mandatory provider secret.
- `clients/chatgpt`: host-adaptive widget where direct interaction adds value.

Future extensions can consume the same contracts: more providers, commute analysis, lifestyle enrichment, financial analysis, private saved searches, user accounts and monitoring. Do not build speculative infrastructure solely to advertise extensibility.

## Evidence informing this version

Three user-run scenarios compared logged-in and signed-out ChatGPT: P01 (Oakland view + off-market), P02 (Sacramento primary-suite accessibility), and P04 (Chicago rental all-in fees). Both modes already produced substantial results with maps, photos, evidence caveats and useful comparisons. Observed gaps concerned factual/source consistency, exact relationships between requirements, and financial calculation definitions. These are exploratory observations, not proven HomeLens improvement. See [positioning](DIFFERENTIATION.md) and [benchmark](../../benchmarks/hl008/README.md).

## Definition of done for the interview

A user can enter a basic home-search request and receive an interactive, photograph-rich, map-based set of actual US properties, refine the search conversationally, investigate uncertain features, and understand the trade-offs without encountering technical implementation details. **HomeLens must outperform ordinary ChatGPT on decision usefulness, not merely render the same information in a different widget.**

Release-blocking P0 capabilities:
- Data first: real source-backed property discovery (including off-market candidates), property/unit identity reconciliation, complete attributed field retention and source freshness. No invented records or unsupported availability.
- Property photographs: actual property-specific images from sources with display permission; preserve provenance and use a clear fallback when no image is available. For the interview demonstrate legitimate photos on real results, not generated approximations.
- Interactive geographic map: attributable coordinates only; selecting a marker identifies its corresponding card and selecting a card highlights its marker; respect filtering; clearly distinguish homes without locations.
- Deeper verification: investigate material unresolved requirements with available authorized sources, show actual findings, conflicts and useful next actions; source mentions do not prove a complex physical relationship.
- Conversational continuity: preserve earlier criteria, source observations and user changes; distinguish local reranking from refreshed discovery. Explain trade-offs, not duplicate cards or generic caveats.
- Comparative acceptance: run paired ordinary ChatGPT and HomeLens searches with comparable source access, including an off-market/view task, accessibility task and rental-cost task. HomeLens must show a measurable decision-progress or correction/effort advantage without sacrificing hard-requirement fidelity or source precision, and offer working photos, map, refinement and evidence investigation. Record limitations rather than claiming superiority before evaluation.

Run TypeScript, unit tests, widget build and real-host smoke tests; no P0 is complete merely because a schema or placeholder exists.

## Property profiles, rental economics and public contacts (HL-012 contract)

- A natural-language request to find *homes* covers both active listings and off-market housing records by default, insofar as source coverage permits. Do not require users to mention off-market. Distinguish **for sale**, **for rent**, **off-market confirmed by dated evidence**, **historical listing**, and **current status unknown**. No current listing found does *not* prove off-market or not for sale. User transaction intent changes prioritization, not the existence of a property.
- Preserve the strengths of ordinary ChatGPT discovery: photos only with usage rights, attributed descriptions, prices where current and source-supported, geographic context/maps, property comparisons, and links. Do not invent photographs, coordinates, asking prices or agent contacts as placeholders.
- Property details should lead with relevant photos (where permitted), address, physical attributes, market status and match/verification state. Show each active criterion by name in a compact read-only checklist, separating must-haves and preferences. Use distinct color, icon and text for source-supported, to verify, conflicting and not met; omit open criteria from the checklist, but retain full explanations and provenance in expandable evidence. Listing-reported qualitative features remain unverified. Keep the conversational explanation brief rather than duplicating all cards and tables.
- **Rental profile**: advertised base rent, mandatory recurring charges (including parking), optional recurring charges, upfront/one-time fees and deposits, lease terms, pet policy, availability, and a date/source for each value. Monthly all-in rent may only be treated as a firm budget match when all required charges are reported; unknown required fees prevent a guaranteed under-budget claim.
- **Contact footer**: expose public business contact information for the **currently associated** rental leasing office/property manager or sales listing agent/broker, if supported by a source and date. Include name/role, business phone/email, listing/contact URL, and observation timestamp as available. Never infer a current agent from historical sales data. No private homeowner contact details, personal phone/email or speculative ownership lookup for off-market homes. Otherwise show "No verified current contact" and the original property source.
- Automatic **evidence gap resolution** in HL-012 should prioritize mandatory unknown facts on otherwise viable homes, use authorized public/provider sources under explicit call/token budgets, cache provenance and freshness, and recompute the canonical session. Source independence and current condition must be evaluated separately from historical listing claims.
- A search workspace is authoritative. Separate reads and state updates from rendering: focused cost/research/factual follow-ups should save new attributable evidence and answer only the new question, without recreating the search widget. Save numerical threshold and priority changes in the same workspace; allow restoring the original criteria without discarding any property evidence. Render a new comparison widget only when the user explicitly asks to open it; ordinary edits, restoration and inventory/exclusion questions should not create another widget. Earlier widgets can be refreshed in place. Earlier embedded messages are snapshots; a refresh control reads the latest saved revision in place, while direct widget edits update locally. Host-driven automatic replacement of earlier messages is not guaranteed. Do not produce separate local HTML in place of the app.


### Cumulative discovery inventory (HL-014 increment)
Keep each initial/append handoff bounded at 12 full records; retain up to 100 distinct source identities in the same revision-checked process-local workspace, including metadata-only candidates. Append rather than replace. A metadata candidate can be promoted with the same source identity/address; preserve prior metadata and attributed claims. Distinguish recorded omissions from physical mismatches and market status. Incomplete historical coverage stays explicit. Capacity and conflicting-identity errors are atomic, not silent truncation. This does not add provider calls, durable restart persistence, cross-publisher address deduplication or paginated output.


### HL-017 decision view and asking-price history
Default to relevant source-reported transaction opportunities without known hard mismatches; group all alternative records by one primary market/fit reason while preserving secondary evidence and physical filters. Canonical recommendation view drives the default gallery and host narrative; saved/evaluated/recommended counts differ from actual rendered and viewport-visible counts. Retain date-separated price claims, resolve comparable same-listing-event histories by effective date, surface conflicts, and use one resolved ask for value comparison and cards. Best Match respects stated hard fit/preference support and stable opportunity/identity ties; user-selected value per sq ft, lowest ask, most space sort within equal fit. Value is secondary and explicitly limited to asking-price comparisons. No inferred budget or independent verification.

### Discovery coverage (HL-016)
Run bounded broad retrieval (geography and supported numeric requirements, optional garage and unsupported qualitative criteria excluded from retrieval filtering), targeted qualitative lookup, and a complementary authorized source/query when available. These are discovery tactics, not changes to user requirements. Record actual pass identities and limitations independently of selected results. Reconcile reported pass identities with full records or metadata-only inventory; unresolved identities remain visible, not silently classified or omitted. Market coverage and relevant property recall remain unknown. Distinguish main-dwelling room counts from combined dwelling claims and deck from patio. Never silently recreate an expired workspace; explicitly offer user-approved partial recovery from attributable observations or a new search.

### HL-018 — One canonical data source
Every HomeLens recommendation, checklist, audit and comparison of a saved workspace must read one authoritative revision. Preserve source claims and source wording, distinguish reported support from independently verified features, and keep unresolved criteria visible. The host should not render the initial widget until known discovered identities have been reconciled, even when full records are transferred in batches. A partially transferred or unreported search requires an explicit limitation, not a market-coverage claim. Existing legacy clients can render a partial workspace with revision metadata. Host compliance and real visual QA are release gates.

HL-018 live audit follow-up: `begin_home_workspace` is the sole initial stateful HomeLens entrypoint. Do not render before complete-discovery. Missing currency does not erase a reported consistent numeric amount; explicitly show currency unknown and exclude it from price comparisons. Original claim and exact-source enrichment are retained. Explicit source-described project-only or land-only opportunities are kept in a separate group, not recommended as existing homes. Combined-property counts may be displayed as such but do not qualify main-residence requirements. Missing source wording and currency are handoff warnings; repair using existing attributable evidence or complete with an explicit limitation.

### HL-019 — One HomeLens plugin
One selectable identity, HomeLens. Bundle workflow skill and MCP manifest together; direct tunnel uses shared server-delivered search contract without separate skill installation. No changes to HL-018 data/store semantics. Graceful source-attributed fallback never claims saved state. Remove Enhanced preview branding. Validate one connection, staged tool route and canonical revision across ChatGPT and Codex before merge.

### HL-020 — Atomic search
An ordinary new search uses submit_discovered_homes once after authorized discovery. Explicit structured research may instead use submit_home_search. Retain full records and independent reported identity trace/manifest within capacity; any known missing evidence in the handoff yields partial, not fictitious completeness. Return the same saved canonical revision as organized plain text by default; widget metadata is opt-in through show_home_workspace (the structured compatibility entry retains its widget). No begin/finalize/show sequence required. Prose must distinguish recommended needs-verification candidates from eligible matches; no independent shortlist or duplicate table.

HL-020 acceptance follow-up: a zero-recommendation result with saved records opens a populated alternate filter (unresolved listing status first, then known mismatch/pending/all saved) without changing eligibility or recommendation counts. Each non-recommended property exposes canonical reason codes and explanations. User-facing decisionSummary.text is generated from the same revision and explains recommended vs alternative candidates; host must not compose an independent shortlist. Handoff warning detail preserves observed value, units, original wording and source identity/time without inventing missing facts.

### Market-status evidence gate (HL-020)
Physical/source-supported fit is distinct from actionable opportunity. Conflicting, missing or unrecognized status must not be recommended as an active sale/rental; retain such homes as saved alternatives and disclose the reason. Keep every separately attributed status observation, even contradictory observations from the same publisher. Report missing-status counts independently from discovery completeness and prioritize checking promising physically supported records with unresolved market status. Neither a crawl timestamp nor an asking price establishes current availability.

## Source-independent decision layer — owner-approved direction (2026-12-18, not implemented)
HomeLens must accept explicitly supplied, authorized raw evidence independently of where it is discovered; supported structured content and text/excerpts have a documented extraction contract. Preserve source-attributed original evidence (within rights), distinguish extraction from deterministic normalization and flag missing/unsupported/contradictory data. Keep old structured input functional. Represent source records, distinct properties/units and listing events separately; never blindly merge an address or infer current status. Evaluate reconciled homes, not duplicate listings; display source counts and resolved property counts separately, and qualify unresolved identities. Preserve full/half bathrooms, units, price currency, property scope, event IDs and effective dates if actually supplied; don't conflate crawl time with listing time. Text and widget use same revision and canonical rank; explicit alternatives may use labeled objectives. Unknown source coverage or missing raw payload remains disclosed. No added provider, database or paid model integration required. Deliver incrementally per [ingestion architecture](../architecture/INGESTION.md) and HL-021–026; host validation is a release gate.

### Property explorer UX (HL-025)
Owner provided Hiring Cafe as interaction inspiration: source-agnostic data synthesis with fast faceted filters, compact comparable cards, count/sort controls and source access. Follow the original [HomeLens property explorer brief](EXPLORER_UX.md), not a visual copy. Support narrow inline and expanded host, progressive evidence detail, distinct status/fit and source/home counts, rights-safe photo fallback and concise canonical narrative. No persistent saved-search claim beyond current process-local workspace. Canonical card/rank projection, source-member details and narrow-card/compact-photo fallback implemented in HL-025 candidate; full explorer polish and actual host lifecycle acceptance remain pending.

### Optional supplier selection (HL-027)
Ordinary searches rely on native ChatGPT discovery. HomeLens never invokes other real-estate apps (including through host instructions); the user independently invokes them. The optional supplier-selection skill imports permitted attributed results already produced in the same conversation. Native and imported evidence pass through the same canonical HomeLens filtering, deduplication, ranking and synthesis. Preserve listing links, source discrepancies, inventory, and favorites; do not replace a source's report with unsupported inference. No provider integration, paid API, install requirement or guaranteed access is claimed.

HL-025 live UI acceptance: show one research group per exact retained source/property identity (with individual criteria expandable), wrap requirements at narrow widths, show a single card per resolved property with a concise count-only summary, and use canonical resolved price/primary facts in cards and conversation. Explicit same-record numeric evidence preserves fractional baths and zero garage; no historical or uncertain cross-source promotion.

### Open-ended qualitative criteria (HL-027)
ChatGPT interprets arbitrary user criteria and attributed listing wording. The MCP contract carries an explicit supports/refutes/unknown assessment bound to the exact criterion ID, user text, target and source record, retaining original wording. HomeLens deterministically evaluates current assertions, checks conflicting claims and re-evaluates when the brief changes. No new feature-specific matcher is required. A reported feature is not independent inspection. Numeric thresholds and market status remain separate typed paths. Unbound amenity/view claims remain descriptive evidence only; there is no feature-specific compatibility matcher.

Purchase-price ceilings are typed numeric askingPrice criteria evaluated against the same resolved source-reported USD asking amount displayed on the card. A missing currency code on a supported US listing defaults to USD, visibly noted; conflicting or explicitly non-USD asks cannot establish USD budget fit. Preserve source evidence and recompute on threshold edits. A location/property type alone must not establish school quality or compound location-based amenities.

Numeric fit and layout caveats are independent. For ordinary whole-property minimum/maximum bedroom, bathroom and living-area criteria, explicit compatible combined totals support or refute the threshold; main-residence-only criteria require that narrower scope. Show a yellow caveat for combined units or reported bathroom breakdown without turning a known count into an unknown fit. Keep true conflicts, missing counts and source provenance explicit; never claim a reported total means full baths or infer allocation to a studio.

Keep source listing headline totals (listingBedrooms/listingBathrooms/listingArea) separately from explicit main-residence and combined-building counts; a visible listing total must not disappear because the property has an ADU or its allocation is unclear. Evaluate source-bound exact headline counts, including retained isolated raw headline observations with matching source identity and time, against whole-property criteria and display those facts. Do not infer main-residence counts from headline totals.

### Additive discovery and evidence acceptance (HL-027 / HL-028)

The plugin augments native ChatGPT discovery rather than replacing its useful research with an audit. Preserve the actual encountered source identities before selection, and separately count caller-declared acquired dossier observations with stable IDs (including repeated claim keys), linked retained observations, explicit omissions and missing/ambiguous observations. Report the actual query when available. These receipts are caller-reported; a complete receipt is not independent evidence of discovery coverage or recall. Address-only raw entries must not be reported as substantive property evidence; zero extraction does not invalidate attributable structured claims. Preserve partial evidence and its source even when a criterion is not satisfied. A whole-property reported bathroom total is distinct from explicitly requested main-residence counts. Keep subjective school quality separate from reported school facts; do not invent a threshold. Preserve query-specific context, questions and authorized visuals. Show concise property facts and trade-offs in consumer cards, diagnostics only on demand. Native visuals/context may complement the same saved candidates when authorized; never substitute invented imagery or coordinates. Validate separately on the actual host; use controlled same-input fixture replay for deterministic comparisons rather than requiring identical independent live searches.

### Complete consumer browse inventory

A nonempty saved canonical property inventory must never render an empty default browse view merely because no property qualifies for the four curated recommendation/alternative sections. Every canonical property identity appears exactly once in ordered browse sections. The curated sections retain their existing eligibility rules; all remaining homes appear under separately labeled non-recommended groups for insufficient evidence, uncertain availability, other trade-offs, pending, sold, off-market, other transactions, projects/land or exclusions. Older/unclassified records appear in a neutral saved-record section. Do not promote a property on the basis of display eligibility. Canonical conversational highlights follow this browse order, with explicit non-recommendation status. Developer diagnostics expose caller-reported acquisition and raw evidence quality without cluttering the buyer view.


### Dual discovery/research ingestion (HL-027 / HL-028)

Default home-search consumes native discovery as source-attributed listing facts, with actual optional excerpts, contextual findings and authorized visuals. The caller supplies the original label and scalar, not evidence categories, canonical IDs or criterion assessments. HomeLens assigns deterministic local observation identities, preserves submitted originals and normalizes narrowly defined physical/market/price fields; arbitrary facts remain attributable reported observations, visible in property details even where qualification is unknown. No synthetic acquisition manifest or completeness claims. An ingestion receipt counts retained submitted facts, not hidden upstream retrieval. Additional discovery uses ingest-discovery on the same revision-checked workspace. The opt-in home-research skill retains structured targeted evidence and acquisition reconciliation via existing tools. Both share canonical evaluation and presentation; default browsing must not require an exhaustive audit. Source attribution, rights and transport limits still apply. HomeLens cannot inspect hidden host retrieval payloads or guarantee host transmission.


### Text-first acceptance baseline

The authoritative presentation model retains every saved property and reported observation with its source, qualification, original values, criteria outcomes, recommendation section, contextual observations and refinement questions. Text-first output highlights relevant observations without asserting that an unresolved requirement is met; compact other-inventory listings remain retrievable. Related-observation associations may be lexical navigation hints only and must not establish semantic fit. Narrow objective single-family classification can establish a simple house-type criterion when source evidence is consistent; compound, subjective and unestablished geography remain unknown. The visual widget remains explicitly available but is not mounted by ordinary lightweight submission or refinement. The future widget may migrate to the same presentation projection after text quality passes acceptance. Preserve authorized preselection discovery metadata separately; no self-derived trace can prove discovery coverage. Use offline replay to measure preservation, then live host tests to assess orchestration.

### Geographic search strategy and neighborhood intelligence (text-first)

Broad searches should discover across plausible subregions before narrowing. Never block initial discovery on a geography questionnaire or turn a proximity preference into a hard radius. After initial results, offer optional user choices: radius (15/30/50 miles, custom or flexible), cardinal directions relative to a named anchor, custom cities/neighborhoods, or commute destination, duration and mode. Persist only actual user choices in optional searchContext.geography; undefined means undecided, null radius/commute and empty direction list mean flexible. Update the complete scope atomically on the existing revision, preserving untouched choices. Explicit hard eligibility constraints remain separate criteria; a discovery scope does not establish distance, commute time, property location or fit.

Preserve source-attributed neighborhood, school, transport and other research whether or not a related property passes. Optional area/anchor/direction tags group existing observations in the canonical text; prioritize explicitly selected directions/areas with matching anchors, without hiding other/previous research. Missing tags must not prevent acceptance of useful general research. No hardcoded city recommendations, distance or school inference. A named anchor with no other geographic choices or geography question gets an optional radius/direction/commute clarification in text. Additional discovery appends to the existing inventory rather than replacing it. The canonical scope and context are available to future UI work; property/neighborhood photos, verified coordinates and interactive maps are tracked separately (#38, #62).

#### Debug inventory and default proximity strategy

During text-first acceptance, every initial and refined search response includes the complete canonical compact comparison table, including already featured properties: address, asking price, reported bedroom/bathroom/area, source-reported market status, decision group, supported must-have count and number of source records. No top-N truncation or count-only replacement. Show missing or conflicting values explicitly; distinguish combined dwelling or full-only bath reports as appropriate; metadata-only leads remain separate. Distinguish saved listing-record count from canonical property-entry count; unresolved identities may overlap. Detailed evidence stays intact and retrievable.

Use 30 miles as the HomeLens default starting radius for an explicit named proximity anchor with no user radius or commute choice. Search plausible geographic directions and varied areas within the broader user-requested geography; honor explicit locations and limits, and never treat this default as a mandatory criterion, verified distance or guarantee of coverage. Show it separately from user-confirmed scope; explicit radius, flexible radius or commute choices supersede it. Host performs discovery; HomeLens does not geocode or generate travel times.

#### Requirement-specific evidence and comparison (HL-028 / #55)

Every retained observation remains available with original value, qualifier, source and explicit event date/ID when provided. Associate qualitative criteria with related retained observations using lexical navigation, including narrow yard/garden and rear/back terminology; directional mismatch does not establish the other side. Related evidence is not semantic verification and never contributes to the supported count on its own. Render a separately labeled related-evidence summary along with formal criterion status and dynamically add columns for the user's actual qualitative requirements and preferences to the complete debug inventory. Preserve full observations by canonical reference even if cells are shortened. Display source-reported location context for named search scope without inferring regional membership or distance. An explicit, consistent source-reported region/city/county/state/neighborhood classification can support an exact matching simple criterion; conflicting source classification blocks this interpretation. Subjective school quality, garden semantics and broader geography remain unresolved unless actual supporting assessment/evidence establishes them.

The default lightweight fact shape may optionally carry source-stated effectiveDate and explicit listingEventId. Preserve historical events and current status separately; do not infer current status from arbitrary mixed snippets. Transfer competing source snapshots before conversational presentation, not as unsaved prose. Prioritize active discovery across plausible geographic subregions; perform complementary discovery in underrepresented areas when useful, and preserve inactive/metadata-only results. Display actual caller-reported passes or explicitly disclose missing trace. Report inventory city distribution as retained records, never market coverage or operational radius proof.

#### Deterministic HomeLens output boundary

Keep ChatGPT native discovery as the default input, with the targeted research path optional. For a fixed saved workspace revision, HomeLens alone produces the criteria, canonical decision groups and complete compact comparison matrix. The default submission/read/refine remains text-first. The explicit read-only get_home_comparison operation requires the current session and revision; it returns the same rows, dynamic columns, exact Markdown and separate metadata-only candidates, with a compact app view as a host-supported fallback. An export must not trigger discovery or mutation; native host files are optional and must actually be created before claiming a download. Text and compact view share one matrix. Every workspace success includes runtime version, known configured build commit (or null), process instance ID and revision. Stale or missing workspaces produce explicit unsuccessful/no-save receipts; no automatic restart or retries. Process-local persistence and host display compliance remain limitations, not guarantees.

#### Native discovery debug archive (temporary text-first acceptance)
Each initial search and additional discovery turn records a separate caller-supplied public-facing ChatGPT research response or explicit missing/partial status, revised atomically with the property workspace. An already available native response is distinct from a native draft composed before HomeLens processing; neither is a verified raw tool transcript or independent source evidence. Preserve exact UTF-8 text, formatting, citation references, and caller-reported provenance, with byte count and SHA-256. Never extract or promote facts from that debug narrative, replace original source observations, or change recommendation decisions from it. Render the returned text verbatim after the organized result when host supports it; a revision-checked read-only get_home_discovery_debug returns the complete history. Never invent absent text, include private reasoning, unauthorized content or credentials, or claim visibility into subsequent host replies. Criteria-only refinements do not duplicate older responses. Capacity (128 KiB per response, 512 KiB total, 100 entries) is explicit; reject rather than silently truncate or evict within a saved workspace. Debug storage follows the existing process-local lifetime.

Debug acceptance (0.2.39, supersedes 0.2.38 gate): accept ordinary discovery without a separate narrative. Archive original accepted JSON argument values before validation transforms/defaults (not transport bytes or hidden search logs) for initial and refinement operations. Read via revision-checked get_home_input_debug with per-packet size/digest and lightweight fact lineage against the current canonical and full text model. Archive payload retention is process-local and bounded (2 MiB per packet, 4 MiB per workspace); capacity omissions are explicit, not a search failure. Optional authorized public narrative remains separate. Interpret a generic reported Price as asking price only in an explicitly and consistently source-reported sale context; otherwise retain it without asserting asking price. Never infer school rating or subjective fit from a school name. The host final reply is not automatically observable.

### Deterministic evidence synthesis audit (0.2.40)
Initial lightweight discovery accepts an optional actual discovery limitation and retains it in the original input archive and canonical text. Exact same-record listing bathroom layouts (full and half counts) resolve the generic headline into a bathroom equivalent for whole-property numeric evaluation; preserve the original reported total and display the derivation. Explicit primary-residence counts stay separate; generic partial bathroom counts are not assumed half. Conflicting exact layouts remain unresolved, not a supported match. Report numeric living area without supplied units as unit unknown in comparison, never assume square feet for fit. Include reported school rating evidence in school-related comparison cells alongside labels and qualifiers, without equating school proximity to enrollment or imposing a subjective school-quality threshold. The complete property comparison remains revision-stable and directly obtainable through get_home_comparison; host conversational rendering is not guaranteed.

### Saved workspace presentation routing (0.2.41)
Default and advanced initial discovery, read, refine, comparison/export and debug tools are text-only and have no app resource metadata. The saved workspace visual widget is opt-in via show_home_workspace, reusing the existing session/revision. A request for complete comparison or an export is not a request to open a widget. The stateless evidence comparison tools are distinct explicit workflows, not ordinary saved-search routes. Canonical Markdown output and exact comparison remain available; host-generated file creation and prior conversation cache behavior are host capabilities, not HomeLens guarantees.

### Comparable evidence and budget differences (0.2.42)

The text-first comparison matrix adds a budget-difference column for each explicit active purchase-price maximum. Use the canonical evaluated USD ask, exact criterion threshold, and source-reported for-sale status only; show below/at/above the evaluated maximum (including any USD assumption). Do not calculate from a foreign, conflicting, unknown, pending, sold, or off-market offer. No affordability implication. Recalculate on criterion refinement without acquiring new listings.

For school and garden/yard criteria, retain all related observations, including exact labels, values, qualifiers and source-snapshot grouping. Show rating, school name, assignment/nearby and distance reports separately rather than assigning a rating or distance to a school identity without evidence. Outdoor descriptions can be useful unlocalized leads, not proof of either garden; front-only and rear-only evidence must remain isolated. Neither evidence grouping nor descriptive relevance modifies supported counts or ranking. Keep full original input, complete saved inventory and canonical text/Markdown parity; no mandatory narrative, source provider or widget changes.

### Exact objective facts and partial-evidence ordering (0.2.43)

Recognize an explicit whole property-type field wrapper inside a generic property detail, e.g. "Single-family Property Type", or a standalone unambiguous type classification. Keep the original value/label and derived observation lineage unchanged. Only simple house criteria can use this same-record interpretation; conflicting, historical, incidental and compound claims do not establish fit. Do not change identity scope or infer a broader geographic region.

Distinguish specific partial garden evidence (explicit localized landscaping/garden description), related context (yard, unlocated planting, irrigation or reported school details), and missing positive evidence. Retain all observations, including nonpositive and historical ones; neither partial tier changes verification or eligibility. Block a boost for conflicting/negated reports. Among equally supported active unverified candidates only, prioritize count of specific partial mandatory criteria, then related ones, once per criterion; preserve the stable tie-break, market groups, confirmed recommendation policy and explicit price/space modes. School ratings remain descriptive, not an invented quality threshold or comparative school-quality rank. Show partial tier with canonical criterion detail and source observation references. Acceptance: 37/566 audit replay retains all facts, 36 explicit house criteria supported, five closer-look leads, zero complete matches.

### Possible duplicate listing presentation (HL-028)

Display an isolated pair of compatible exact-address cross-publisher active records once when one explicitly reports single-family scope, the other entirely lacks type/scope evidence, and their reported listing bed/bath/area, transaction and asking amount agree. Label identity unresolved, present both sources and retain every original fact and source decision. Do not upgrade scope, infer independent corroboration, combine facts for eligibility, or merge ambiguous units, ambiguous associations, mismatches or conflicts. A change in evidence may split the pair on the next revision. Comparison counts are display entries versus source records, not a verified unique-home count.

When structured geographic context is missing, derive a soft 30-mile discovery starting point only from one unambiguous named proximity preference in the supplied brief. Label the reference as derived, not a searched area or measured distance, and offer optional radius/direction/custom/commute refinements. Explicit saved geography (including flexible or cleared scope) overrides the fallback. No changes to criteria, ranking, retained observations or claimed search coverage.

### Inclusive house types and supplemental evidence (HL-028)

A generic house criterion accepts source-reported single-family and multi-family houses (including duplex, triplex and fourplex); do not impose a single-family-only filter or ranking preference. Keep reported property type visible in the compact comparison and preserve explicit user type constraints. Unreported, negated or conflicting classification is not proof. Unit and physical scope remain separate: combined dwelling dimensions do not establish dimensions of a particular unit.

For an isolated compatible same-address pair with a reported single-home active listing, a secondary publisher carrying only attributable reported outdoor facts and no market, numeric or identity claims may be associated for presentation. Show its observations and source separately within the listing entry, marking identity unresolved; no transfer of verification, scope or market evidence. Retain the original source decisions and observations, and keep ambiguity, conflicting status, unrelated units and non-supplemental records separate.

### Complete comparison export (HL-028)

Every successful initial or refined text search offers the same exact server-generated Markdown comparison as a non-enumerated, revision-bound MCP resource and export descriptor (filename, URI, UTF-8 size, SHA-256, record and entry counts). The receipt and export instructions precede the canonical text in its first content block to survive host truncation. Exact read via get_home_comparison or resource must agree byte-for-byte, with stale or missing sessions rejected. Neither read performs discovery or changes saved state. No public HTTP link or host filesystem path is assumed. The host creates or exposes a genuine downloadable artifact when supported; otherwise it must show the full comparison and disclose the unavailable download. Raw accepted arguments remain available through the separate debug read; no original ChatGPT response is fabricated.

School related-observation retrieval accepts compact caller labels such as assignedSchool, schoolRating and GreatSchools, in addition to spaced labels. Bare grades/distance of plausible value shape appear as unlinked source context only when the exact same source snapshot contains an explicit school name and rating; mark school linkage or distance target unspecified. Preserve original labels/values and source grouping. Do not assign a rating or distance to a named school, infer enrollment, introduce a school-quality threshold, or convert related facts into verified fit. Missing living-area observations remain missing, not inferred from lot-size descriptions.

### Preference-aware recommendation tiers (P0, #72)
Preserve every user criterion and explicit mandatory priority. For initial interpretation only, clearly flexible criteria and ambiguous aspirational qualitative wishes may be provisionally preferred; disclose the interpretation and offer a priority edit. Explicit mandatory language, quantitative limits, and requested property/geographic scope remain hard unless the user changes them. Never retroactively reinterpret saved priorities. Every source-reported actionable candidate with all must-haves supported remains a recommendation: **Top Recommendations** when all preferences are supported (or none stated), **Recommendations with Trade-offs** otherwise. Show each unresolved, conflicting or unmet preference; do not conflate those states. Partial evidence can order equally supported active candidates but cannot establish a criterion or admit an ineligible candidate. Both sections partition canonical recommendations and all saved records remain accessible. School quality and commute thresholds are not invented. City-level distance and dedicated school display are separately tracked in #71.

### K–12 school research and host approvals (#71)
For school-relevant searches, report elementary, middle and high school
evidence and investigate only missing or low-rated groups for up to five
promising properties per batch. Never replace a user's explicit school
criterion or elevate supplementary groups into mandatory filters.
Keep listing-reported ratings and independent school findings separate.
An explicit higher screening threshold applies to the requested level(s);
other groups use the default lookup trigger. The threshold is a research
budget heuristic, not a verified enrollment or school-quality decision.
Use one initial save with server-owned enrichment; reads, report export
and offline replay remain read-only. Explicit expansion saves one revision.
Correct tool annotations are mandatory; ChatGPT controls its own approval
dialogs. Never hide writes or external lookup to avoid confirmation.

The K–12 comparison is a HomeLens-owned projection of retained listing
and independent school evidence, shared by the widget, exact report and
first MCP text block. Show one listing report and one independent finding
per grade group (additional observations remain in full details); the
initial text is bounded to five properties, prioritizing the latest
research batch. Associate separate explicit grade and distance reports
only with an unambiguous school in the same source snapshot. Label reported
assignment, rating scales and distance methods; unknown, not checked,
unavailable and no findings are distinct. CDE proficiency measures are
not 1–10 ratings. No change to home ranking or enrollment claims.

Recognize explicit single-school bullet-delimited observations (including
generic School labels). Keep the source rating, reported distance,
assignment and grade span linked to that school, without inferring
attendance eligibility; malformed rows remain unverified raw facts.

#### Active inventory discovery quality (#40)
For broad regional discovery, use a bounded initial retrieval goal of 15–20 distinct
advertised active candidates with the numeric must-haves supported, or the user's
explicit desired count. This is a search strategy, not a criterion or coverage
guarantee; do not apply it to a specific-address query. Start with explicit hard
numeric and geographic filters and perform a complementary active inventory pass
in underrepresented areas or with an authorized alternative source if the pool is
small and access allows. Do not pad with inactive, duplicate, unknown-status or
metadata-only leads, silently relax constraints or fabricate records. Preserve
every attributable encountered record for audit and explain shortfalls.
The canonical inventory coverage model partitions evaluated property entries by
decision group, reports the active requested-transaction pool and separates
numeric support, known failure and unresolved evidence. The promising count
requires numeric support and no known mandatory mismatch/exclusion; it is not
a confirmed full match. With no mandatory numeric criteria the screen is absent.
Text, widget, exact comparison and offline replay consume the same counts.
Unresolved identity may overlap, so entry counts are not unique-home counts.
Discovery/market recall remains unknown; the host, not HomeLens, performs
property searches. Reads, exports, replay and criteria-only edits never search.

### Session-only favorites (#78)
Favorite any saved canonical property from its card, browse a dedicated shortlist, and remove it. Count and membership are revision-bound and survive workspace reads, filters and criteria edits; a new session starts empty. No user account, durable persistence, listing copies or provider calls. Unresolved identities are not silently transferred if a later reconciliation replaces the canonical ID. Exports identify favorite rows without changing the ranking or availability. See [favorites and persistence](../architecture/FAVORITES.md).

### HL-046 reviewer readiness — explicit saved-property radius and generic research (0.2.107 candidate)

A user-confirmed straight-line radius criterion is separate from geographic discovery scope.
Represent it as a qualitative verification criterion with optional structured `radius`
(anchor, positive distance, mi/km, straight-line); keep the user's priority. Narrow
existing “Within N miles of Place” labels can be evaluated without migration when the
target is identical or names the same anchor. A soft/default discovery radius alone
does not establish eligibility. Use only attributable same-record saved listing
coordinates and an unambiguous offline place point. Do not use city-to-city or
map-only estimated address points, infer travel times, or accept generic claims as
numeric distance proof. Compare unrounded distances, display approximate measurements
and reference method, and mark conflicting threshold outcomes across resolved source
records as conflicting. Missing or ambiguous points remain unknown; all records and
original sources remain saved. The San Francisco reference is the existing USGS GNIS
populated-place point, not an independently confirmed City Hall or travel endpoint.

The canonical revision projects bounded source-attributed research findings into the
property card and focused receipt. Exact criterion-bound observations, including
partial/unknown assessments, precede lexical related observations. Related reports
from other sources are visible with qualification but cannot independently promote
criterion status. All original evidence remains in Details & sources and the exact
saved report. The focused receipt includes current canonical decision status/counts,
research findings and the submitted retained observations (bounded preview).
Ordinary follow-ups should not produce a second shortlist, map, or complete inventory
unless asked. Explicit reports and research retain the exact revision-bound inventory.
No new property discovery or provider lookup on a criterion-only edit.

Acceptance: synthetic real-MCP 7→28→43 source-record journey preserves session,
inventory, favorites and requirements, then re-evaluates an explicit radius and
attaches generic school/accessibility/solar/fee observations. Widget, compact receipt,
and exact report must agree on the revision and canonical status. Hosted orchestration,
actual renderer and durable storage remain separate release validation.

### Decision clarity and evidence density
A saved home is not necessarily eligible; an eligible home meets all active
must-haves but may have unconfirmed or unmet preferences. Display eligible and
all-preferences-supported counts separately. Mandatory unknowns remain in an
explicit non-recommendation verification group after every revision. The default
property card shows up to four concise, deduplicated, attributed research
highlights with full saved observations in Details & sources. Report possible
combined dwelling totals and distinguish source-identity capacity from unique
homes; a full workspace prevents new identities, not additional evidence for
existing homes.

An explicit main-residence numeric criterion may use same-record headline
dimensions when the saved source identifies a single home and no contrary
multiple-dwelling or combined-scope evidence is retained. Otherwise require
explicit primary dimensions; unknown scope is not support. Retain whole-property
headline totals even when they cannot support a main-residence criterion.
