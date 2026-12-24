# Architecture & Product Decision Log

## 2026-12-15 — D001: ChatGPT-first delivery
**Approved.** ChatGPT is the default and canonical client. MCP enables secondary hosts. Claude has a separate adapter and entry point, initially sharing UI primitives; no requirement to weaken ChatGPT for parity.

## 2026-12-15 — D002: One personal-account monorepo
**Approved.** Repository `dNESHGARG/homelens`, not IfLet organization. Source of truth and implementation in one repo.

## 2026-12-15 — D003: Buy and rent are first class
**Approved.** Transaction type explicit; separate listings and price semantics.

## 2026-12-15 — D004: Explainable preferences
**Approved direction.** Editable criteria, hard invariants, weights, near matches, unknown evidence and bounded opt-in relaxation.

## 2026-12-15 — D005: Source-agnostic data, live first
**Approved.** Normalize RentCast via adapter and unified repository interface without permanent storage. Future authorized providers and legally compliant aggregation remain possible.

## 2026-12-15 — D006: Research integrity
**Approved.** Simulated personas are not actual customer interviews. All hypotheses have provenance.

## 2026-12-15 — D007: Lightweight spec-driven engineering
**Approved direction.** `AGENTS.md` + `INDEX.md` + focused docs + issues + PRs + tests + decision log. Do not adopt full BMAD/AgentOS machinery until a concrete productivity gain is established.

## 2026-12-15 — D008: Owner-reviewed PRs without hosted CI
**Approved.** No GitHub Actions or CI gating. Agents perform applicable local checks, document limits, open PRs and leave review/merge to the repository owner.

## 2026-12-15 — D009: Public repository independent of hiring context
**Approved.** Product docs, roadmap, and README describe HomeLens as a standalone project with no hiring assignment, named interviewer, or take-home deadline.

## Open
Map provider/runtime choice, real-estate API media coverage, actual listing rights, hosting and host capability verification, precise P0/P1 limits based on spike results.
## 2026-12-16 — D010: Decision intelligence is the differentiator
**Approved direction.** A plugin-free anonymous ChatGPT trial produced listing candidates, maps, photos, near matches and sold/off-market exploration. These are baseline host capabilities, not proprietary HomeLens features. Prioritize accountable property decisions: explicit evidence, explainable classifications, user-controlled requirements and continuity. Controlled comparison is required before superiority claims.

## 2026-12-16 — D011: No ambient host-tool access
**Approved.** A HomeLens MCP server has no automatic access to results from ChatGPT's built-in searches or other plugins. Implement explicit source/evidence handoff where supported; use independently authorized APIs as optional enrichment. Protect user data and provider terms.

## 2026-12-16 — D012: Live provider validation is bounded
**Observed.** One successful budget-controlled RentCast property-record request returned one record with coordinates and bedroom data, but no garage or historical-sale fields; record availability remains unknown. Existing 40 local synthetic tests passed. Further live vendor requests require deliberate budget authorization.

## 2026-12-16 — D013: Compete on decisions, not listing retrieval
**Approved direction.** Signed-out ChatGPT already provides a useful natural-language home search baseline. HomeLens' wedge is a traceable decision workflow: inspectable criteria and edits, evidence-backed property fit, side-by-side comparison, explicit unknowns and counterfactual trade-offs. Property cards, map and conversational parsing are table stakes. No superiority claim until a repeatable baseline comparison establishes it.

## 2026-12-16 — D014: Honest source limitations
**Approved direction.** A successful RentCast one-request smoke test establishes connectivity only. A one-item response, missing garage/history fields, unknown availability or possible truncation cannot support comprehensive inventory or active-listing claims. Fixture demonstration must be visibly labeled, never conflated with live listings. Prioritize confidence/provenance over artificially complete results.

## 2026-12-16 — D015: Data trust precedes decision intelligence
**Approved direction.** Treat listing sanitization, provenance, conservative deduplication, conflict detection and source-freshness visibility as P0 product capabilities. A new fetch is not a source update or independent activity confirmation. Distinguish quality, completeness, freshness and factual accuracy; measure what is observable and explicitly acknowledge unknowns. Authorized multi-source reconciliation is future scope. Do not portray impressions about Hiring Cafe as verified knowledge of its proprietary data pipeline.



## 2026-12-17 — interview experience P0 and comparative acceptance

User decision: HomeLens needs real-property data first, property-specific photos, an interactive map and deeper verification as P0, not optional milestones. Delivery must demonstrate meaningful decision value over ordinary ChatGPT on comparable tasks. Use the revised product specification as the acceptance gate; preserve licensing and source integrity. No provider purchases or request-budget increases are authorized by this scope change.

## 2026-12-17 — keep a single search workspace through numeric refinement

Live follow-up test showed a cost-only response without a duplicate widget, but numeric refinement and restoration invoked the initial search tool. Add typed numeric edits and an original-criteria snapshot in the current workspace, with revision guards and no change to evidence or property records. The host should use non-widget read/refine for ordinary follow-ups and only mount another widget when explicitly requested. Cross-message automatic UI replacement is not guaranteed. Larger cumulative inventory is tracked in #35.

## 2026-12-18 — HL-014 cumulative discovery increment
Keep the initial handoff small while permitting bounded append batches and retaining a metadata ledger within one workspace. Use publisher + record ID as identity; conflicting addresses or duplicate full records fail instead of replacing evidence. Limit total source identities to 100, disclose incomplete coverage and capacity failures, and retain the original requirements for restoration. This is process-local only; pagination and live host validation remain open.


## 2026-12-18 — Decision-first property cards
Show named criterion-level outcomes rather than only aggregate counts so users can scan exact trade-offs without opening evidence. Use the canonical evaluation, not a new UI inference; preserve all original evidence and separate mandatory and preferred checks. Do not require a new search or remove excluded properties. Context-adaptive inline views remain #36; conversational consistency remains #38.

## 2026-12-18 — HL-017 decision quality and clear display boundaries
Adopt canonical source-reported opportunities as default without hard mismatch. Keep each other saved record in a primary market/fit group with secondary reasons. Preserve independent physical verification state, weight-based preferences, market status and price as distinct concepts. Best Match stable ties do not silently encode price; label optional USD asking-price-per-living-area value separately and expose explicit sorting. Do not resolve divergent asking claims using crawl recency; require comparable dated same-event evidence or flag disagreement. Original historical observations kept in private source and anonymized case record. No actual visible-card/competitive superiority claim without host evidence.

## 2026-12-18 — Discovery quality is distinct from handoff retention
Record bounded host-reported search passes independently from ranked records to detect reported identities not accounted for in the inventory. Never confuse all recorded identities with full market recall or independent source verification. Search broadly on supported numeric constraints, then target qualitative features and complementary authorized sources; evaluate original requirements only after retrieval. Preserve metadata-only and off-market candidates. Successful reads renew the inactivity window without changing the revision. Expired session recovery must be explicitly partial and user-approved; no silent state replacement or new durable storage in this increment. Traces contain caller-reported source identities only; do not persist live search data in Git.

## 2026-12-18 — HL-018: canonical data before further feature development (#44)
Owner approved Redux-inspired normalized state and pure revision transitions without introducing Redux or a database. Historical audit reported at least 29 candidates, 25 saved in two revisions (12 initial), four omitted, and Boolean patio claims absent from evaluation. Evidence and user content stay private; tests reproduce the counts synthetically. Do not promote source-reported qualitative features to verified physical matches. Single authoritative normalized state, cached derived decision snapshot per revision, and staged initial presentation. Integrate independently pending HL-016 (#41) and HL-017 (#43) in a draft test branch; do not auto-merge or close their PRs. Cross-publisher physical identity, durable persistence and host orchestration are not established.

## 2026-12-18 — HL-018 live audit correction
Owner's test showed legacy immediate-display tool selected under conflicting skill instructions; 10 full records and 2 alternate-source metadata identities were recorded, with at least four additional identities omitted from caller trace. Numeric asks were saved without currencies, room counts were combined-property counts, feature claims were generic text with missing source wording, and a proposed project was incorrectly recommended. Keep real addresses and source details in private audit attachments. Remove immediate-display entrypoint from live MCP registry (direct application function remains for compatibility/tests). Require explicit partial completion for incomplete known handoff, preserve amount-only asks without currency assumptions, permit exact-source currency/wording enrichment without overwrites, label combined room counts and separate expressly described projects/land. Canonical decision view remains the only recommendation input. Caller-only trace cannot detect hidden unreported identities; host retest required.

### HL-019: One product, one plugin (2026-12-18)
Approved by owner: consolidate Core and Enhanced into HomeLens. Preserve modular server, UI and application boundaries. The installable package includes skills and MCP configuration; direct tunnel also serves the same search contract in MCP initialization and initial tool metadata, avoiding dependency on stale separate skill. Public publishing remains separate from local tunnel testing; no new provider, hosting or auth assumptions.

### HL-020 (2026-12-18): Single initial search facade
The collecting path protected state but host abandoned the lifecycle. Replace live begin route with atomic submit_home_search; no second initial rendering call. Keep internal staged reducer and follow-up API. Use derived partial reasons instead of requiring model to decide completeness. Provider-specific UI is host-controlled; no direct provider integration or completeness guarantee.

HL-020 Test A correction: display a populated alternative group when recommendations empty, preserve user's nonempty selected filter, never reclassify alternatives as recommended. Canonical decision projection owns default group, reason codes and summary, not separate client ranking. Retain distinction between generic active and sale/rent-specific source reports. Handoff warnings expose exact saved claim fields; original live workspace was not read or changed.

### HL-020 latest HomeLens-only audit — semantic normalization and scope (2026-12-18)
Owner approved counting explicit source-reported simple physical features toward discovery fit, not independent verification (supersedes earlier conservative qualitative policy only for patio/garden/deck/balcony/backyard). Exact Boolean with attributed original wording supports or refutes simple presence; ambiguous text, compound criteria, conflicting observations, subjective features and availability remain unresolved. Audit retained 37 source records, with two highlighted candidates whose USD numeric asks were stored as generic price with explicit Listed price labels. Accept this narrow alias centrally without rewriting raw claims or guessing currency/effective dates; unknown semantics produce a handoff warning. Separate combined dwelling rooms and square footage (explicit units) from primary-residence facts; missing primary area remains unresolved and cannot drive price per area. Canonical widget and conversation use the same evaluated revision. No live records committed; synthetic tests reproduce symptoms. Discovery receipt only reconciles reported identities: four additional recalled identities were not submitted; unknown market coverage remains explicit. No new search or live workspace mutation performed.

### HL-020 — follow-up live audit: status semantics and evidence coverage (2026-12-18)
The read-only user audit reported 44 retained full source identities, four physically supported, two recommended, three sold, 39 without any market claims. One recommended candidate had both a reported sale status and reported pending status under the supplemental key statusConflict. The old regex discarded the second observation; missing independent dates prohibited ordering. Owner approved centralized, category-scoped semantic classification; retain raw observations, exclude unresolved conflicts from actionable/value ranking, surface missing versus malformed status evidence, and prioritize status research for fully supported homes within the existing three-check plan. A synthetic 44-record regression represents the audit without live records or identifiers. Missing market claims are not necessarily a handoff omission; coverage remains unknown. No new discovery, live workspace modification or PR merge.

### HL-021–026 — owner-approved Data → HomeLens → Result (2026-12-18)
HomeLens-only live audit (other property plugins uninstalled) retained 67 source identities; nine for one address, with separately evaluated contradictory statuses and omitted shared listing-event metadata, historical timing and full/half bath counts. Source-level identity, not lack of a provider plugin, was the disconnect. Owner approved source-neutral raw evidence ingestion and explicit extraction/normalization/identity/reconciliation/decision stages. Existing canonical infrastructure and source provenance remain; no new external provider, required DB or autonomous model inference approved. Scope is bounded rights-cleared explicitly supplied raw input; host discovery omissions and market coverage unknown. Six linked P0 issues #48–53 created; design at [INGESTION](../architecture/INGESTION.md). No runtime implementation or live workspace change in this documentation increment.

### HL-021 acceptance split / HL-022 increment
Owner approved separating ordinary-search handoff (#55) from validated ingestion; #54 merged. HL-022 extracts bounded reported observations without promoting them to ranking inputs before identity/reconciliation. No arbitrary narrative inference or paid inference.

### HL-023 conservative scoped identity
Owner approved moving on after synthetic HL-022 live acceptance and merging #56. Require explicit unit or single-home scope at a compatible street/locality, never bare-address merging; veto conflicting parcel/location evidence. Keep namespaced listing events, unresolved associations and original sources separate. Do not promote grouped observations to ranking until reconciliation and canonical decision projection.

### HL-024 reconciliation policy and input coverage gate
Owner approved #57 merge and promoted ordinary discovery handoff #55 to P0. Keep distinct explicit dated historical events, retain uncertain and conflicting current evidence, never order by crawl time. Allow only compatible same-event fully dated forward transitions; negative guards veto recommendations or value/fit support, no source fact replacement or implicit cross-source upgrades.

### HL-025 — canonical candidate projection
Owner approved #58 merge and proceeding to #52. Rank one conservative representative for each resolved property, keep unresolved records separately labeled, and use the same canonical property IDs for group/order/summary and widget. Preserve source records and event history; do not create a synthetic composite with facts from different events. Native ChatGPT discovery variability is separately tracked in #55; controlled replay validates deterministic processing, not search coverage.

### HL-027 — separate optional supplier selection
Owner requested a dedicated skill to choose other suppliers only when available, otherwise rely on ChatGPT discovery. Remove named supplier suggestions from ordinary search instructions; use one bundled supplier-selection skill plus direct-MCP fallback policy. Explicit source restrictions win. Keep one HomeLens workspace and source-attributed input contract; no automatic supplier installation or direct API integration. Live with/without-supplier behavior remains unverified.

### HL-025 live corrections
Group missing requirements per property/source identity without dropping individual research evidence. Compact visible criteria and remove duplicate property brief. Strict explicit asking-price aliases and exact numeric text are normalized in derived views, never mutate dossier claims, infer currency or promote historical sale/fee. Same-record current typed numeric fields can fill omissions, distinct contradictory physical reports remain unresolved. Reported status aliases preserve historical qualifiers. The canonical revision is the sole source of displayed facts; live host adherence remains a release gate.

HL-025 follow-up: exact Listed price label/key recognized even when the caller category is market/other; contradictory cost/history semantics remain excluded. Preserve stated count, full and half bathrooms as distinct dimensions, not an inferred total.

### HL-026 — controlled replay before release acceptance
Owner approved #59 merge and proceeding with #53. Establish a synthetic source-independent end-to-end MCP benchmark separately from variable live discovery, testing exact evidence provenance, conservative canonical grouping/decisions, unsupported inputs and revision atomicity. Identical supported inputs must give equivalent decisions; no inferred market recall, raw-only positive ranking, or claims of host adherence. Live handoff remains #55.

### HL-027 — observable handoff, not more discovery guesswork
Owner approved merging #60 and addressing #55. Recent same-prompt screenshot retained 12 source records, 10 resolved groups and two unresolved; earlier run conflicted on one property's market status, later classified it as actionable. Different search packets are not proof of either current status or an ingestion regression. Keep independent new searches separate; continuations append to existing revision and preserve conflicts. Prioritize originals/omissions and independent manifest before ranking using condensed native-first instructions, derive a per-identity handoff receipt without conflating actual authorization with missing evidence, and repair from known context without repeated broad searches. No provider calls or changes to canonical eligibility. Live acceptance remains open.

### HL-027 — audit-driven safe evidence use
Accept narrowly explicit attributed raw patio claims, not generic outdoor descriptions; keep raw provenance and contradictory observations. Normalize explicit compatible US locality suffixes without discarding unit identifiers. Reconcile bathroom dimensions without rounding or guessing ambiguous partial values. Possible duplicate addresses can veto inconsistent facts without establishing identity. Separate actionable source-supported matches from unverified candidates; append new source records only with actual discovery-pass trace. Report extraction distinct from retention and identity. Keep host-neutral collection instructions; no new supplier calls or live workspace changes.

HL-027 follow-up: distinguish numeric threshold agreement from exact-value disagreement, keep exact conflicted area out of value arithmetic, and group possible duplicates only for presentation. Accept bounded compact listing fact syntax, report zero-extraction diagnostic categories, and avoid automatic follow-up searches. Actual failed live raw bodies were not supplied.

HL-027 routing audit: correct host misclassification of simple amenity criteria to actual qualitative presence, preserve true views/compound requirements, use exact source-attributed structured Boolean as reported (not independent verification) even if quote omitted, and retain exact dollar display without currency inference. No speculative extractor change for inaccessible raw bodies.

## 2026-12-19 — submission timebox / HL-028
Owner accepted partial HL-027 live result and approved #61 merge; #55 remains open. Prioritize property-first experience and avoid more speculative parser work. Use only authorized attributable property photographs; missing photos link to the listing, never stock substitutes. Schematic north-up location plot uses only exact same-record coordinates, plus user-initiated address lookup; no street tiles or inferred coordinates. Actual rich live map/photo acceptance is still unproven.

### 2026-12-19 — Open-ended source assessments (HL-027 / #55)
Replace the host-facing fixed amenity vocabulary with an explicit semantic assessment of the whole user criterion and exact source excerpt. Keep the deterministic decision layer, provenance, record scope and conservative conflicts. Retain old narrow matchers for compatibility; never require another hardcoded feature to support a new user criterion. The host assesses language, not independent verification; tests exercise the handoff, not the host's actual browsing quality.

### 2026-12-19 — Remove obsolete qualitative heuristics (PR #66 follow-up)
Remove fixed amenity and landmark vocabulary from decision, extraction, reconciliation and widget. Retain unbound claims and source excerpts for review; only host-supplied exact criterion assessments establish qualitative fit. Keep typed field parsing and price/status guards. Handle explicit bathroom breakdown count keys supplied as other-category digit strings without silently accepting an incompatible headline total.

### 2026-12-19 — Purchase price is numeric, not qualitative
Use typed askingPrice thresholds on the same resolved asking price as the listing card. Preserve unknown/conflicting/non-USD cases, and recompute budget fit on workspace edits without rediscovery. Host must distinguish geography/property type, compound garden evidence, and school assignment versus quality. No independent school rating or commute inference.

### Whole-property fit versus dwelling layout
Default numeric bedroom, bathroom and area requirements refer to the whole property. Explicit combined totals decide the threshold independently from the main-residence breakdown; preserve both scopes and display the layout caveat in warning color. Explicit main-residence criteria opt into the narrower scope. Do not substitute a combined total for a main-residence fact, mix sources to synthesize positive counts, or use combined area as primary-area value arithmetic. A source-stated bathroom total compatible with reported room counts or bath equivalents is not itself a contradiction; preserve original headline and subcounts and alert the user to layout. Missing totals and incompatible observations remain unresolved.

### Listing headline retention and synthesis
Separate listing headline totals from both primary dwelling and explicitly combined-building counts. Preserve every source-reported listing total even if unit allocation is unknown. Deterministically evaluate same-record typed claim or exact isolated raw headline row, preserve original span and provenance, display the listing total, and retain unknown main-residence layout as a caveat. Raw fallback requires exact publisher, record, URL and observation time; no inference from arbitrary prose. If neither typed nor authorized raw evidence is handed off, remain unknown and have the host inspect the actual listing headline.

### Exact priced terminal labels
Recognize anchored "Sold for $amount" as terminal status without treating the amount as an ask. Same-record exact terminal raw reports can prevent active recommendations; competing current active and terminal reports remain conflicting until resolved by attributable chronology. Retain earlier asking amounts as history, not comparable current offers.

### HL-028 — Shopper-first recommendation sections
Use canonical decision projection, not widget-generated judgments. Top recommendations preserve strict fit and availability policy. Closer look distinguishes unconfirmed requirements from explicit shortfalls; alternatives require at least half of must-haves supported; budget stretch requires otherwise supported mandatory criteria and exact resolved USD purchase-ceiling overage. Preserve every saved candidate and evidence record. Render diagnostics behind a closed disclosure and expose only already-received payload as inert text. No invented photos, market status, appraisal or independent verification.

## Dec 19 — Preserve contextual research alongside the canonical decision (#62, #55, #38)
After #67 the owner prioritized property photos, interactive map, complete handoff, conversational parity and contextual refinement. The strict short-response instruction without a context handoff discarded helpful native research. Adopt a bounded generic source-attributed research and question packet, persisted with the canonical search revision but not used as ranking evidence. Add atomic context updates and fill-only authorized visual repair; keep the developer diagnostics and current matching rules. Explicitly request all known full records up to the existing workspace cap and reconcile prose with computed criterion decisions. No new providers, no invented visual assets or inferred school quality, no claim of a true street map or live host acceptance. Keep the next PR on develop for owner review.

## 2026-12-20 — Additive discovery and observation-level handoff (HL-027 / HL-028)

Owner-approved direction: keep ChatGPT discovery breadth and helpful context; add repeatable evaluation and persistent evidence within the existing workspace. Source-identity counts cannot measure repeated qualitative observation loss. Add optional caller-declared acquisition IDs and exact matching against retained claims, actual pass query when accessible, explicit address-only excerpt diagnostics, qualified terminal badge normalization and canonical partial-evidence presentation. Do not imply an independent retrieval log or guarantee market coverage. No external provider, geocoder, photo rights or durable storage assumptions. Keep real forensic exports out of the repository; synthetic reproductions are regression fixtures. Live host acceptance remains separate from local MCP/schema tests.

## 2026-12-20 — Complete browse projection (HL-028 / #62, #38)

A live host screenshot showed five saved records, zero visible cards, and an independent conversational shortlist. Fix the proven presentation gap without changing recommendation rules. The canonical browse projection partitions every saved property once, keeps curated groups, and exposes remaining groups with explicit market/fit caveats. The widget uses this projection (legacy fallback is the same pure helper); canonical conversational highlights use the same browse order. This does not establish why the five records were outside curated groups or whether the narrative facts were retained; exact payload and live host retest remain necessary.


### Dual ingestion — default discovery, optional structured research

Owner explicitly selected a lightweight default and a separate targeted research skill, retaining one canonical workspace and the existing evidence engine. Native discovery is the source, not an eligibility filter. Preserve supplied facts and provenance, normalize only known semantics; unknown free-form facts remain visible without claiming criterion satisfaction. Advanced structured input and revisioned repairs stay compatible. Do not infer an upstream ledger from selected records. Use real host tests to measure handoff completeness rather than treating local retention as discovery recall.


### Text-first acceptance (PR #68)

Owner requested plain organized results before further UI iteration. Keep default lightweight and opt-in structured research paths and existing widget; ordinary lightweight MCP submission is non-app text, and read/refine returns textPresentation from the same revision. The model exposes every retained observation and canonical browse membership. Narrow deterministic single-family classification is derived evidence, not a fabricated quotation; source conflict prevents promotion, subjective requirements remain unknown, and lexical associations do not affect ranking. Initial optional preselection metadata records upstream observations without claiming completeness. No new external provider or licensed assets.

### 2026-12-20 — Explicit geographic refinement and contextual neighborhoods (PR #68)
Owner approved radius, compass direction/custom-area and commute refinement plus area-specific neighborhood guidance, text-first. Retain native discovery and prior facts: the optional user-selected geographic strategy is not a geofence or a ranking input. Add attributed area/anchor/direction tags to existing optional research and stable selected-area-first text grouping; untagged and prior-area observations remain visible. Geographic options are suggestions, not automatic restrictions. Use the existing revisioned context operation or lightweight append, preserving all records and untouched criteria. No geocoding, route estimates, new provider, photo authorization or UI work; no claim of live discovery diversity or host compliance until tested. Track photos/maps separately.

### 2026-12-20 — Visible inventory and 30-mile proximity default
Owner requested all discovered saved listings in compact text during debugging instead of a count-only summary. Render a complete canonical comparison inventory with basic facts and disposition, including featured entries, and distinguish property groups from source records; preserve metadata-only leads separately. Also adopt a 30-mile soft discovery starting radius for unspecified named-anchor proximity, with broad directional retrieval and explicit overrides. It is not an inferred user requirement, geofence or independently verified distance. Keep detailed reasoning and contextual research, no rank or widget changes.

### 2026-12-20 — Evidence-specific comparison and discovery handoff correction (PR #68)
Owner's pasted audit reported 31/31 records and 212/212 submitted facts retained; 36 page-open attempts, no actual submitted pass trace, omitted conflicting source snapshots, historical pending and malformed statuses, and qualitative evidence retained without assessment credit. Do not claim the hidden original payload was inspected or invent its contents. Add non-promoting lexical observation association, named geographic context, dynamic comparison columns, actual pass trace disclosure and city distribution. Derive exact source-stated, consistent geographic classification support only; no city-to-region or route inference. Optional dated listing-event fields retain explicit source chronology through default ingestion. Strengthen host contract to transfer every available attributable observation and competing snapshot from existing context before prose, prioritize varied active discovery, and disclose coverage/trace limits. No external provider, UI, arbitrary school cutoff or garden equivalence promotion.

### 2026-12-20 — Own output consistency, not native retrieval (PR #68)
Owner prioritized predictable handling of delivered data over further discovery changes. Extract a single canonical complete matrix for text and explicit revision-bound comparison view/export. Add actual server runtime receipt and revision-checked error reporting to distinguish stale revisions from unavailable process-local workspaces. Keep native discovery instructions and ranking semantics unchanged except presentation/read/refine tool guidance; no forced new search, invented build identity, broader UI redesign or persistent database. Compact view is explicit, not the default; host-side artifact creation and native rendering still require live validation.

### 2026-12-20 — Keep the native ChatGPT answer independently (PR #68)
Owner asked to compare HomeLens processing with the full native discovery response for every search. Add an optional explicit text handoff, immutable per-search archive entries and missing/partial receipts, distinguish actual available prior response from native draft before synthesis, include exact content as separate debug blocks and expose revision-checked archive retrieval. No parsing of narrative into evidence, no change to criteria/discovery/ranking, no hidden tool logs or subsequent final host reply access. Authorization and bounded byte limits enforce rejection rather than silent truncation.

### 2026-12-20 — Require an explicit debug disposition (PR #68)
Owner's live revision 1 debug receipt showed not-supplied, demonstrating the optional host field was skipped. Make it required at the public default MCP boundary and on lightweight additional discovery; missing values fail without saving, explicit unavailability remains valid, and old local replay/advanced compatibility paths remain unchanged. Move the capture instructions to the beginning of the default discovery contract. This is a temporary acceptance gate, not access to hidden ChatGPT responses; a native draft is labeled as such, and actual prior text cannot be recovered if absent.

### Accepted arguments are the debug boundary (0.2.39)
The native narrative requirement introduced in 0.2.38 did not ensure a full response existed before the call. Remove it; do not require or create a second answer. Retain exact authorized accepted argument values independently from normalized canonical evidence and optional public research narrative. Report lineage for lightweight facts and distinguish upstream missing facts, capacity omissions, normalization and presentation. HomeLens cannot observe hidden retrieval or subsequent host prose. Generic reported Price can be normalized as asking price only when the same source packet explicitly and consistently reports sale status. No provider or property-specific patch.

### Reconcile listing headline and exact bathroom layout, not source originals (0.2.40)
A whole-property generic listing headline may count bathroom rooms while exact full/half labels give a full-bath equivalent. For the same source record, explicit same-scope layout or full/half subcounts can determine the equivalent; contradictory details remain conflicting and generic partial counts alone remain unspecified. Retain original headline separately, show both in comparison and use equivalent for whole-property numeric fit. Do not override an explicitly supplied primary-residence count. Unitless living area remains visible with unknown unit but is not evaluated as square feet. School-related rating evidence remains attributable without an invented quality threshold. Accept bounded caller-reported discovery limitation on lightweight initial submission, preserving it in the archive and canonical text.

### Text-only data operations; explicit visual presentation (0.2.41)
Separate structured discovery from display modality. Both initial submission tools and complete comparison return text without app resource metadata, with all saved properties exposed via canonical comparison. Saved workspace visualization is the explicit show_home_workspace read of the current revision, not another discovery or a write. Compatibility stateless evidence widgets remain distinct. An unexpected widget on an old conversation may involve cached tool definitions or a different tool selection; no unsupported conclusion about the original call. In-memory registry and saved snapshot parity tests establish the server contract, not host rendering.

### Additive evidence comparison (0.2.42, HL-028 / #62)

Project purchase headroom and overage from the resolved asking price and exact evaluated maximum; do not reinterpret the user's original amount or create an affordability estimate. Group related school and garden facts by explicit source snapshot rather than synthesize an unsupported school assignment or feature match. Generic outdoor/exterior labels can retrieve descriptive context without semantic promotion. Keep the evaluator, ranking, user criteria, accepted archive and text-first routing unchanged. Comparison schema version 2 adds budget columns. Images, map, durable state and live host compliance remain separate concerns.

### Objective type wrappers and conservative partial leads (0.2.43, HL-028 / #62)

Interpret exact field/value type wrappers from generic facts, not a source-specific label requirement or new extracted claim. Preserve the original packet and verify only simple objective type criteria with noncontradictory current evidence. Garden/yard and school observations have conservative descriptive lead tiers independent of fit. For equal-fit active unverified opportunities, specific lead count and then related lead count order the existing candidate group (no score or threshold synthesis). Specific means localized garden evidence, not garden verification; school numbers are displayed but not used as quality scores. No blanket amenity inference, geography inference, new supplier, UI or mandatory tool handoff changes.

### Conservative possible-duplicate presentation (0.2.44, HL-028 / #62, #55)

A source may omit property type despite apparently describing the same active listing as another publisher. Preserve the strict identity and reconciliation ledgers; a narrow exact-address isolated pair with one explicit single-home scope, one missing scope, equal known headline dimensions, equal resolved asking price/currency and compatible actionable transaction can share a display row marked possible duplicate / identity unresolved. Any ambiguous unit, explicit unresolved type, additional possible link, reconciliation guard or contradictory criterion prevents association. Select one unmodified representative assessment; expose both source records and their observation lineage. No independent corroboration, positive fact transfer or market identity claim. Add synthetic actual-MCP coverage of both grouping and reopening on later price conflict. Next: deterministic geographic context.

### Missing geographic context fallback (0.2.44)

Derive a display-only default discovery anchor from a single clearly named, matching near/close-to/around preference and target if no structured anchor is supplied. Reject compound, generic and distance-qualified language; explicit user context and explicit clear win. Display a 30-mile starting strategy and optional refinement choices, not a geographic eligibility decision or a claim that discovery actually used the radius. Preserve the exact accepted input and scope history.

### Inclusive house search and same-address supplemental observations (0.2.45)

Owner explicitly requested single-family and multi-family homes be treated alike unless they specify type. Generic house classification accepts both, explicit type requests remain distinct, and type is descriptive in the comparison. Physical/unit identity and scope are not relaxed. An isolated exact-address outdoor-only secondary record may be associated with an active single-home listing for presentation, not eligibility or verified identity. Original observations, provenance and source decisions remain unchanged.

### Revision-specific comparison resource (0.2.46)

The owner observed intermittent omitted download links despite successful saves. Host file creation is optional and cannot be guaranteed by prose. Emit a server-backed, non-enumerated revision-specific MCP resource with exact Markdown, filename and SHA-256; move the brief receipt and instructions to the front of the canonical response without removing facts. Keep get_home_comparison as the exact text fallback. No public download route, new widget, persistence change or discovery call. Host download rendering remains a live acceptance check.

### Compact school labels in comparison (0.2.47)

Owner-supplied revision-1 audit proved all 115/115 facts retained; no living area was transmitted, despite host prose giving square footage. Seven explicit GreatSchools ratings, assignedSchool names, grades and bare distances were present, but compact comparison related retrieval missed ratings and contextual labels. Recognize compact school names/ratings and surface unlinked grades/distance from the same school-bearing source snapshot with explicit caveats. Do not manufacture missing facts, school assignments, thresholds or verified fit.

### Offline acceptance gate and complete evidence report (0.2.48)

Separate deterministic MCP replay from non-deterministic host discovery.
Retain the original input and expose all observations regardless of interpreted
semantics. Compact generic labels require bounded contextual interpretation:
a recognized Type classification is not physical identity; a bare /10 rating
in a school-bearing source snapshot is not a verified school link or quality
threshold. Include caller-reported coverage limitations in the report, without
inventing source records or altering market status from arbitrary warning text.
Private captures stay outside Git; synthetic regressions exercise the real MCP
boundary. Reads, exports, audits and criteria-only edits require no fresh search.

### Preference-aware recommendations (0.2.49, #72)
Owner approved treating flexible or ambiguous aspirational wishes as provisional preferences while preserving explicit requirements, and using revisioned edits to adjust the current capture. Chosen approach: strict eligibility plus two recommendation tiers; no garden/school-specific mandatory relaxation, no fabricated thresholds, no changes to original accepted arguments. Test priority changes offline through the real MCP refinement API. City-level proximity and independent school details tracked separately in #71.

### Offline reference geography and independent school observations (0.2.50, #71)
 
A source-reported place with an unambiguous Census place match may support broad
regional membership in a conservative, explicitly sourced nine-county Bay Area
subset of Northern California. No unsupported negative region inference; no
inference for conflicting explicit geographic claims. Distances are rounded
straight-line locality reference point estimates, not address or commute
distances; vague proximity preferences remain unverified. Dataset vintage,
generation and exceptions are documented in packages/data/resources/README.md.
School observations are independent of the criteria and retain the original
labels, sources and qualifiers; a rating alone does not establish assignment
or quality. No new network provider, no school-rating cutoff for ranking.
Nearby-school enrichment (bounded 5–10 homes, approximately 2–3 miles,
skip if relevant 8/10+ school already established, explicit expansion and
no inference of enrollment) remains a separate slice of #71.

### Nearby-school targeted research (0.2.51, #71)
 
A school criterion enables a caller-side lookup plan for the first five
promising active canonical homes. Skip an unambiguous relevant reported
rating at least 8/10 (or an explicit higher threshold). Ambiguous, generic,
incompatible-scale or low ratings do not suppress research. No automatic
lookup on inspection, export, replay, criteria-only edit, or without school
interest. An initial plan is not proof of execution; host must do authorized
research and submit every selected outcome in one revision. Explicit UI/chat
requests advance through bounded batches of up to five remaining candidates.
The API rejects duplicate, out-of-plan, stale, wrong-grade or out-of-radius
results atomically. Reliable source-reported address distances or deterministic
straight-line distances from exact saved property coordinates or attributed exact-address geocoding and sourced
school coordinates only; unknown distance is not a nearby school finding.
Store minimal authorized school/rating/distance sources and outcomes separately
from listing data; findings never alter school assignment, mandatory fit,
ranking, or historical source facts. No new provider credentials, paid calls,
school eligibility assertions or server-side web access. Live host behavior
remains an acceptance gate.

### Server-owned public nearby school lookup (0.2.52, #71 / PR #75)
- Decision: replace initial host-driven school lookup in actual MCP runtime with a bounded server provider. Keep the domain/replay deterministic. No paid provider, demographic information, enrollment assertion or automatic change to criteria.
- Sources: US Census Geocoder (address-range estimated coordinates), NCES EDGE 2024–25 public school administrative layer (public-domain school locations and grade span), optional CDE 2026 public all-student academic indicators, joined only through NCES FedID and California CDS code from the official CDE 2025–26 geographic crosswalk.
- CDE ELA and math distance-from-proficiency (DFP) are separate reported measures, not a GreatSchools score. Prioritize schools with both same-year measures by the lower DFP, then distance; incomplete/absent indicators are explicitly unranked. This is a transparent screening heuristic, not independent school-quality verification. The directory is a historical snapshot, not verified current availability.
- A maximum of five promising properties per batch, 50 property attempts per UTC day process-local, 8-second per-request timeout, no automatic retries; exact input archive unchanged. A property lookup can use one geocoder and one school directory request. No academic data provider or Google billing enabled.
- The optional local CDE snapshot is generated by npm run schools:prepare-ca and excluded from Git. Missing/corrupt data degrades to location-only. Google Maps and SchoolDigger require separate provider terms, credentials, and verification.

### Provider capability composition (0.2.53, #71 / PR #75)
Separate address geocoding, school directory and academic evidence contracts.
Use constructor injection and ordered fallback for exact geocodes, parallel
cumulative directory and academic lookup, conservative address identity and
independent source-linked ratings. No averaged coordinates or cross-scale
ratings. Conflicting identity suppresses academic joins, conflicting radius
excludes the disputed candidate. Preserve default free Census/NCES/CDE wiring.
Map links have a separate replaceable strategy; no routing or paid map API
added. Test composition with synthetic complementary and failing adapters;
external providers remain subject to explicit terms and budget review.

### Grade-specific school research and permission audit (0.2.54, #71 / PR #75)
The owner live test retained 25 properties and identical listing observations
across revisions 2–3, but four of five follow-up lookups duplicated highly
rated listing schools because multiple individually rated rows were treated
as ambiguous. Parse independently linked grade evidence, check missing
groups independently, and surface K–12 evidence separately from independent
research. Preserve explicit user criteria and five-property batch budget.
Keep truthful read-only/write/open-world annotations; server-owned initial
enrichment and one explicit expansion avoid per-school tool calls.
The host controls approval prompts; production approval behavior remains
unverified. No external provider or paid API added.

### Canonical school comparison (0.2.55, #71 / PR #75)
Own the K–12 presentation in HomeLens, not the host narrative. Normalize
unambiguous source-snapshot grade and distance reports, keep listing and
independent findings separate, expose failure and uninvestigated states,
and show at most five property rows in the first MCP text block with
full details in the saved report and widget. No new providers, fees,
ranking rules or permission bypasses; host can still omit text in its reply.

### Compound school fact regression (0.2.56, #71 / PR #75)
A live report contained 40 generic "School" facts with explicit bullet
delimiters; none reached listing-school normalization in 0.2.55. Parse
this bounded format independently of listing publisher, preserve the raw
source observation, and reject malformed or ambiguous records rather
than guessing. Explicitly elementary K–6 does not suppress middle-school
research. Keep listing rating distinct from independent academic measures.

### Hosted release smoke gate (#2 / #9)
Verify the approved deployed commit, not merely health or the plugin version.
Use a read-only MCP client with the actual endpoint, checking initialize,
runtime identity, tool discovery and static widget retrieval. Require an exact
commit on remote endpoints. This is a transport/resource gate, not proof of
ChatGPT rendering, host permission behavior, or live discovery quality.
No deployment, provider calls, user data or CI change. Keep the interactive
reviewer acceptance test separate.

### Active inventory versus total retention (0.2.57, #40)
A 56-record retained inventory previously showed only three recommendations;
other live samples similarly mixed inactive records and strong leads. Preserve
these records, but do not count them as active opportunities or market recall.
Use an advisory 15–20 active numeric-fit retrieval goal on broad regional
searches and a bounded complementary pass before initial submission. The
server computes entry-level active, decision-group and numeric-screen counts
from canonical opportunities and evaluated criteria, not host prose. No new
discovery API, rate or eligibility change; no automatic follow-up search.
Local tests and captured offline replay validate only saved-state behavior;
live equivalent-search coverage, native ChatGPT comparisons and host adherence
are still open under #40.

### Historical inventory priority (0.2.58, #40 / PR #77)
Owner's 56-record offline replay preserved 465/465 facts and showed 8 active
entries, 3 numeric fits, 17 sold and 30 off market. Keep historical records
for evidence and complete export, but combine them into a single final
reference-only widget gallery. Keep per-card source-reported status and
separate filters; canonical groups remain unchanged. Apply the presentation
projection to mixed filters and older payloads. No new search or provider
calls; no change to eligibility, source observations or inventory counts.

### Compact school handoff reliability (0.2.59, #71)

The 2026-12-22 owner report had raw `Schools` observations with explicit name, rating and miles but no interpreted K–12 rows. Accept bounded compact rows only when each named grade group has its own rating and distance; reject malformed compound rows atomically. Preserve original source evidence, do not transfer assignment to a second school implicitly, and skip only individually covered grades. General NCES nearby listing excludes explicitly named home-study, juvenile court, special education, community day and continuation-high programs; this is a limited name-based screen, not authoritative classification. Keep exact-address geocode failures explicit; never use city centers as school-distance substitutes. Independent rating gaps and incomplete discovery remain limitations.

### Session-only favorites (0.2.60, #78)
Use the existing generic revisioned WorkspaceRepository rather than adding a second store. Store only canonical IDs within the search workspace, apply explicit set membership with CAS, and project against current identities. No authentication, external database or new provider calls in this release. Document a durable adapter and licensing/privacy gates in docs/architecture/FAVORITES.md.

### Property-centric school presentation (0.2.66, #84)
Keep school research as revisioned canonical evidence, not another UI store.
Build a card-local view keyed by property ID, distinguish listing reports
and nearby alternatives including low/unknown and conflicting observations,
and retain grade-specific comparisons and all school sources in disclosures.
Use the existing batch tool and preserve the original report. The discovery
mode experiment #87 remains unmerged: this version branches from 0.2.64
develop; 0.2.65 identifies the separate experiment. No imagery or map
provider changes in this slice.

### Interactive map candidate (0.2.68, #83)
USGS National Map public-domain Web Mercator topo tiles; Census exact-address
range-estimate adapter reused from schools. Explicit map lookup, bounded
session-scoped cache and no workspace mutation or discovery; use canonical
property IDs. Existing source points take priority and conflicting observations
are not averaged. Use MCP Apps openLink for a selected address; show the URL
if host declines. No paid provider or key; actual host tile and geocoder
availability must be tested. The photo gallery (#89) remains unmerged because
no authorized listing-photo supply has been verified.

### Map interaction refinement (0.2.69, #83)
Live host screenshot verifies tiles and nine mapped addresses, not successful navigation. Use one relocatable map panel: initial dock above galleries, inline beside clicked card, explicit return to dock. Marker/address list selection updates preview instead of attempting host scroll. Preview uses existing card facts and the same canonical ID. Reset/expand and theme-aware tile styling remain provider-independent; no changes to ranking, geocoding or persistence. Photo receipt diagnostics distinguish listing page from authorized direct image URL; no unauthorized scraping/proxy added. Simulated interaction tests pass; live host acceptance remains pending.

### Shared control polish (0.2.70, #83)
Use coherent sizing families and equal segments rather than making unrelated
actions the same width. Vertically center disclosure labels while retaining
left alignment, native semantics and wrapping. No functional ranking, data
or map provider changes. Verify actual embedded light/dark and mobile layout.

### Card map toggle and mode responsiveness (0.2.71, #83)
Move the map out of the horizontal carousel into its own gallery dock to avoid
stretching adjacent cards; close via the initiating button or disclosure. The
transaction segments show a local unranked compatible-record preview immediately,
without reusing stale recommendation or budget assertions; canonical revisioned
changes persist serially with latest selection coalesced. Use existing widget
read projection for UI-only refine calls to avoid duplicate report and debug
payload; all full source records and report exports remain saved. Local simulated
rapid taps/stale writes and compact-response integrity covered; real host QA pending.

### Keep cards stable and embed the property map (0.2.72, #83)
Owner screenshots reject the unranked transition grid and separate gallery
map dock. Keep the acknowledged carousel DOM mounted throughout transaction
sync, with immediate segment selection and a visible stale-mode status.
Mount the map in the exact initiating card's slot and scope its markers
and address lookup to that property. Retain the inventory map and its property
previews when not in card mode. No discovery, ranking, persistence or provider
change; full host latency and embedded visual QA remain to be verified.

### Select and disclosure inset polish (0.2.73, #83)
Owner screenshots show native select chevrons against the trailing border
and the diagnostics arrow between title/version. Use a theme-aware CSS
chevron for native selects with a deliberate right inset and text padding;
preserve forced-colors native fallback. Inset disclosure controls and align
the diagnostic chevron to its title while tightening the version subtitle.
No behavior, data or server change.

### Conditional and on-demand enrichment (0.2.74)
Separate school research eligibility from automatic intent: plan eligible
saved homes even without school criteria, but initiate public lookups only
when an active school criterion authorizes the initial bounded research or
the user explicitly asks. Selected property IDs must be eligible; requested
lookup targets that exact property or a bounded next batch. Preserve prior
ratings, completed grade groups, provider budget and revision guards.
Accessibility uses reported fact display and a user-initiated targeted
ChatGPT evidence-attachment request, rather than assuming suitability or
adding an unverified provider. Future enrichment modules follow this pattern.

### Bounded ordinary discovery and compact receipts (0.2.75, #85)
Keep ordinary discovery close to native ChatGPT search: one initial batch,
at most one complementary batch when sparse, inspect a useful shortlist
(aim 5–10 active numeric-fit homes, not a forced count), preserve all acquired
facts and disclose incomplete coverage. Explicit comprehensive HomeLens
research retains the broader contract, loaded on demand through a read-only
tool; advanced structured compatibility instructions also load on demand.
The archived optional discoveryMode does not affect canonical evaluation.
The compact receipt carries the exact canonical text once, all property IDs
and a revision-bound report link; consumer and full remain compatible.
No extra host-side automatic school fallback on the bounded path; server-side
research when a school criterion is active remains bounded, and explicit
on-demand research remains available. Do not mislabel a session write as
read-only to bypass host consent. Aggregate JSON byte counts are not tokens
or end-to-end timing. Keep experimental PR #87 open and unmerged; validate
the new bounded instructions in the real host before claiming latency gains.

### Explicit card school scope and failed lookup retry (0.2.76, PR #90)
Host acceptance screenshot shows a distance-unavailable result and absent
school actions on non-shortlisted cards. Separate card-specific eligibility
from automatic and bulk priority: any saved property with a reported street,
city and state can request outstanding grades explicitly (including alternatives
and historical entries, without changing market status). A failed distance or
source lookup allows one targeted retry per grade; never automatically requeue
failures or repeat completed outcomes. Keep exact source evidence and revision
guards. Census query now assembles street, city, state and reported ZIP rather
than submitting a comma-suffixed street alone; retain strict exact-match
validation. Parenthesized grade spans support K–8 coverage across both levels.
No new providers, external search sweeps, or ratings invented.

### Additive price range and targeted research (0.2.77, PR #90)
- Adopt explicit atomic USD purchase min/max editing, separate from discovery. Reuse all saved observations including out-of-range homes; bounded additional discovery is user-triggered and additive. Preserve favorites and original criteria reset. Sort only eligible recommendations using the current canonical range.
- Native ChatGPT targeted research attaches simple attributed facts by existing canonical property ID. Default/compact initial submission skips independent school provider calls; explicit research/legacy and user-triggered card/batch lookup remain available.
- Default workspace remains process-local. Explicit optional local-only retention survives restarts while preserving the six-hour inactivity/100-entry bound. No mandatory database, no persistence of public-demo/hosted records. Operator must use a private dedicated directory and enable only when authorized for local storage of all submitted evidence. Do not commit its contents. No hosted cross-user durability claims.

### Universal additive research and dual-thumb price slider (0.2.78, PR #90)
- The same-session, append-and-rerank rule is universal for follow-up research, including new areas, schools, accessibility, amenities and comprehensive research. New relevant authorized candidates are appended, not discarded merely because the current turn is enrichment; previously saved homes and evidence remain. No unsolicited unrelated searches. Initial submission is for initial/explicitly separate searches only.
- One shared price track, separate accessible handles, exact text fields, clamp crossing, overlap separation, track click and keyboard control. The selected interval is visual; range changes continue to be atomic, provider-free and revision-checked. Pointer movements use $1,000 steps for typical price ranges; exact cents stay available in fields.

### First-pass latency and safe range recovery (0.2.79)
A range mutation must correlate the workspace, newer revision and exact bounds; an uncertain response warrants one read, not a blind duplicate write. Show progress immediately, retain drafts on errors, and let the user explicitly retry after a concurrent edit. Normal discovery is bounded to one native batch, up to five promising recommendations, and three detail-page checks for blocking numeric/status uncertainty; comprehensive research and all-results/export remain explicit. The full saved inventory and exact report remain available without mandatory file creation on each turn. Separate listing-image authorization from host CSP: allow only operator-selected exact HTTPS origins through HOMELENS_PHOTO_ORIGINS; never derive an allowlist from arbitrary listing payloads. No paid discovery, new photo license or automatic hosted search is implied.

### Favorite acknowledgment and optional connected supplier reuse (0.2.80)
A missing favorite receipt is not proof of failed mutation. Reconcile once from latest same-session snapshot and hydrate all membership, criteria and inventory; keep last acknowledged state if unavailable. Explicitly advertise read/refine tools for model and app with existing write consent. Reuse already available authorized connected supplier facts instead of repeating property discovery. ChatGPT coordinates apps; HomeLens accepts attributed transferable data only, not private tool output. No required provider install or additional subscription; native discovery remains fallback.

### Cumulative property discovery and source links (0.2.81)
Use native discovery plus each suitable authorized exposed property supplier by default, one bounded batch per route, source restrictions honored. Retain all relevant transferable source records, deduplicate cards rather than discarding evidence, make member listing links visible and keep separate statuses. Compatible multi-source provisional cards require a known single-home anchor and consistent active listing totals; no synthetic cross-source price or criterion claims. Preserve favorites across unambiguous retained-source card-ID migration, not ambiguous splits. Native search is the fallback if no connected suppliers are accessible.

### User-invoked supplier boundary (0.2.82)
For the interview project, HomeLens never directly or indirectly invokes connected third-party real-estate apps. Users invoke them independently and can then use HomeLens to consolidate their permitted listing facts with native discovery. All received data receives identical filtering and synthesis; deduplicate property cards, preserve data, provenance, conflicts, and links. Native discovery remains functional without connected apps. This supersedes the autonomous multi-route default proposed in 0.2.81.

### 0.2.88 — Full-width property carousel and authorized image recovery
The owner requested one full-width card per swipe after the 0.2.87 screenshots
showed tall narrow cards, an elongated map/details track, and source-only
photo links. Move the selected property details/map outside the horizontal
track and retain scoped selection. Prefer exact representative imagery,
then an authorized resolved same-home member; specify direct photo handoff
in the default contract, and expose explicit saved-source photo recovery.
No guessed image, automatic extra discovery, broad CSP relaxation or
provider request. Host image delivery still requires live validation.

### 0.2.89 — P0 evidence and image handoff (HL-039 / #93)
Default lightweight discovery and focused research may carry exact criterion-bound semantic assessments with authorized original wording. The existing generic evaluator determines support, refutation, unknown and conflicts; arbitrary descriptions remain observations, and partial or historical evidence cannot establish the whole criterion. Numeric criteria remain deterministic. Positive status aliases remain anchored; genuine contradictions across transaction types and terminal statuses stay excluded. Raw reported status plus interpreted status and same-snapshot transaction conflict are exposed for diagnostics. Compact receipts identify canonical recommendations and actual direct-photo handoff counts. Widget photo delivery uses operator-configured exact HTTPS CSP origins, selects a permitted same-home image where available, and distinguishes missing, blocked and load-failed images; no permission is inferred from a URL. No new provider or discovery is triggered by these changes.

### 0.2.90 — Required saved-description review and compact image fallback (HL-039 / #93)
Live 0.2.89 input-debug confirms 12 saved records with zero assessment fields, zero original sourceText fields and zero photos; a detailed generic description nonetheless survived. On initial discovery only, return a bounded, explicit pre-answer review of unassessed qualitative criteria on up to 12 source-reported actionable homes. The host submits one assess-saved-observations revision using existing observation IDs, criterion IDs and polarity; the server binds the exact saved description, qualifier, identity and criterion wording, without requiring a fabricated source quotation. An assessment based on a retained summary is labeled as such; missing/partial evidence remains unknown. Invalid or ambiguous IDs and numeric criteria are rejected atomically; both fit and reconciliation revalidate the basis. Compact receipt warns that recommendations are provisional pending the assessment; no automatic lookup or repeat review. Host cooperation remains necessary. Live photo research yielded no authorized direct images; remove the per-card chat research button, retain compact source link and safe authorized direct-image handling. No new image rights or provider; genuine image sourcing remains unresolved.

### 0.2.91 — Compact cards and revision-aware refresh (HL-039 / #93)
Owner's hosted 0.2.90 screenshot shows related qualitative evidence present but repeated, a redundant missing-photo strip and single-source block, and Refresh below the gallery showing “Up to date.” Move Refresh and sort above the cards next to filter controls; move school batch action to the expandable inventory controls, detailed related observations and inventory coverage into diagnostics/details. Keep a single listing-and-photos action for single-source homes; multiple member sources remain individually clickable and all source evidence is retained. No empty photo band when no image was supplied; authorized images and error fallbacks remain. Refresh performs one get_home_workspace(widget) read and rehydrates even equal revisions; preserve horizontal offset on equal revision; reject stale/cross-session data. Show acknowledged revision/no newer changes, not a claim of fresh market search. Criterion edits request the compact widget projection and validate saved session, revision and requested importance, disable controls during operations, and show unconfirmed-save feedback beside filters. No ranking changes, image acquisition or property discovery.

### 0.2.92 — Compact property overview (HL-039 / #94)
Owner requested a more concise browse presentation inspired by the useful information hierarchy in the native ChatGPT response, without live token-consuming tests. Consolidate market/eligibility, mandatory support and a canonical below-budget difference into one wrapping row; retain explicit non-recommendation labels and combined/main-residence scope warnings. Use two listing-reported highlight bullets and wrapping listing/map/details actions. The widget read carries only property IDs and canonical budget difference fields in addition to existing coverage, not the entire text presentation. Authorized image behavior, decision semantics, sources and gallery membership unchanged. No live discovery, hosted tests, provider changes, merge or deployment.

### 0.2.93 — Name all supported must-haves (HL-039 / #94)
Owner's offline preview showed a 1-of-1 support count without the named bedroom requirement. Retain the count and render every active criterion via the same canonical checklist grouping, including supported numeric criteria, with source-supported labels. No new data, ranking, MCP or live-search work.

### 0.2.94 — Replace criterion glyphs with clear status text (HL-039 / #94)
Owner rejected leading symbols for all criteria. Separate neutral requirement names from plain status badges, preserve full diagnostic evidence and shortfalls, group preferences, and use paired foreground/background badge colors for readability. Remove decorative criterion icons from the expanded checklist as well. No evidence or ranking changes.

### 0.2.95 — Widget-first consumer presentation (HL-039 / #94)
Owner approved the quieter cards and requested automatic initial widget presentation, no duplicate pre-widget prose, hidden developer data and less redundant UI. Introduce widget-preparation for initial save and bounded assessment mutation: return only latest session/revision, counts and review tasks, not the native report. Automatically orchestrate the existing read-only show_home_workspace tool after review; do not register a second visual surface or show a provisional revision. Keep explicit text/export/research and exact debug APIs intact. Hide developer UI behind explicit local preview ?debug=1; show plain refresh feedback and concise coverage, listing action and source-verification disclosure. No change to discovery bounds, matching or source retention. No live host testing.

### 0.2.96 — Direct offline widget preview (HL-039 / #94)
Owner clarified that short non-repetitive context alongside the widget is desirable and the browser QA tabbed dashboard is not the intended user view. Default offline preview launches the bundled widget immediately with a minimal read-only notice; --qa retains the full inspection dashboard. Both share the same restricted simulated host; no duplicate report in the direct wrapper. Explicit debug query is forwarded to the sandboxed widget. Allow one useful non-repetitive host-context sentence; actual ChatGPT widget rendering remains unvalidated. No live calls.

### 0.2.97 — Property-owned panels and revision continuity (HL-040)
Owner reported a detached map/details panel and school research closing the selected card on completion. Supersede the external-panel decision in 0.2.92: attach map and evidence within the card, close inactive panels on swipe, and snapshot active property identity plus disclosure state across same-workspace updates. Restore school and map UI without new external queries. No changes to ranking, data sourcing, or permissions. Initial blank widget recovered by ChatGPT tab refresh; cause not established.

### 0.2.98 — Compact conversational discovery alongside widget (HL-041 / #97)
Supersedes the widget-only ordinary initial response. Keep the same small preparation receipt and automatic show tool; add a read-only compact projection of the latest canonical workspace on ordinary show, with opt-out for explicit widget-only reopen. User-facing categories are presentation labels only; canonical eligibility, ordering, saved inventory and exact report stay unchanged. Preserve listing/nearby school distinctions, actual numeric shortfalls, linked sources, true favorites, one overview map and optional authorized visuals. Use contextual follow-ups without additional research; preserve existing compact follow-up transport and full evidence read/export. Host-native layout requires later release validation.

### 0.2.99 — HL-042 numbered maps and simpler property cards
Owner requested matching numeric map pins, a lighter carousel and removal of the permanent transaction selector. Use shared transaction presentation scope and canonical number assignment across native payload and widget. Preserve full archived inventory, status/criteria decisions, favorites, and explicit conversational set-transaction mutation. No extra discovery, no new provider. Group status text instead of one badge per criterion. Keep full evidence, horizontal carousel and map behavior. No change to native-host availability or authorization policy.

- 2026-12-23 — HL-042 continuation: separate the inline conversational results browser from full expanded workspace controls. Use one mounted workspace, host-acknowledged display mode, and a local full-controls fallback for inline-only hosts. Keep shared sorting, refresh, favorites, property cards/maps/details and contextual refinement; advanced filters and batch research remain expanded-only. This is presentation, not ranking or discovery.

- 2026-12-23 — HL-043: owner observed persistent white widget on first mount in hosted 0.2.99. Prepare conversational cards before the final widget-only call and deliver an already-saved revision-bound widget projection with it; retain legacy fallback. Host positioning, metadata delivery and first-mount behavior remain unverified; do not claim the screenshot establishes the root cause.

- 2026-12-23 — HL-043 follow-up: one native overview; after-summary compact widget is an interactive browser, not a second report. Suppress duplicate summary/criteria/highlights/context only for that view, preserve expanded/standalone criteria and per-property actions. Inventory map expanded-only; remove repetitive priority suffixes and prevent header clipping. No changes to evidence or ranking.

- 2026-12-23 — HL-043 v0.2.101 correction: hosted audit established 8 saved / 6 canonical recommended vs native chat 5 recommended, order changed, 5 image requests despite 0 authorized photos. Stop exposing native property cards in preparation/show receipts; use one canonical HomeLens widget and brief saved counts. Keep prepared-data path and compact/expanded styling. Older show presentation choices are identical aliases. First-mount root cause and host placement remain unverified; dwelling-scope issue separate.
- 2026-12-23 — HL-043 v0.2.102: 0.2.101 overcorrected by removing the inline map and leaving only a carousel and counts. Restore summary, compact numbered scan-through navigation, a single overview map below galleries, and follow-up actions in the canonical widget. Preserve expanded controls and individual map behavior. No independent native property rendering, ranking changes, new discovery, or automatic geocoding.
- 2026-12-23 — HL-043 v0.2.103: owner approved the consolidated inline experience but requested the map open by default. Keep explicit user-only disclosure preference, default open on connected mount, fit all mapped properties on overview update, and prevent initial rail layout scrolling from selecting a property. No ranking, discovery or provider changes.
- 2026-12-23 — HL-043 v0.2.104: owner identifies photo access and exhaustive inventory as outside HomeLens control and prioritizes design, contextual next steps, geographic diversity without extra token spend. Add theme-aware canonical card styling and bounded user-initiated prompts generated from current saved criteria/evidence; redistribute existing ordinary discovery query slots across eligible subregions before search (soft 30-mile named-anchor strategy; explicit geographic scope takes precedence). Keep the single batch, five-candidate shortlist, three-page cap and compact contract size limit. No new automatic lookup, changes to ranking or claims of improved actual coverage.

- 2026-12-23 — Hosted continuation v0.2.105: owner observed WORKSPACE_UNAVAILABLE on v0.2.104 after Redfin discovery; runtime reported process-local persistence. Introduce optional, budget-conscious encrypted Redis REST workspace retention with explicit authorized-demo opt-in, bounded inactivity TTL and atomic revision CAS. Keep the ranking/discovery/widget unchanged, no automatic retry or paid plan provisioning. Process-local workspaces already lost cannot be restored; source rights and public production authentication remain separate.

- 2026-12-23 — HL-044 / #103: v0.2.105 hosted screenshot shows two recommendations, eight retained homes, only one mapped (seven not checked); another first-mount white panel recovered after tab refresh. Treat map incompleteness and host mounting as distinct. Prepare one bounded recommended-first public address lookup on the explicit show tool, keep failures honest and map cache read-only on refresh. For a mounted iframe, recover once from complete tool input if the prepared result fails to arrive, signal post-paint size, and show a themed loader. Do not use legacy bridge, duplicate model-facing cards, or claim full host mount recovery without a live test. No new property search or ranking changes.

## HL-046: Canonical radius evaluation and generic card research

Use the existing versioned offline place reference and attributed listing coordinates
for explicit straight-line property-radius requirements. Do not use map cache estimates
or city distance as eligibility evidence. Keep descriptive, criterion-bound and derived
findings distinguishable; prioritize partial findings without upgrading qualification.
The conversation and widget consume the saved revision, not independent screening
or ranked lists. Decisions are conservative when identity or source points are unresolved.

## 2026-12-23 — HL-046: Shared gallery snap inset
Apply a single CSS gutter to the carousel and corresponding card alignment,
selection, restoration and map navigation. Keep scan rows inset from their
border. Presentation only; no change to canonical results or discovery.
Reviewer access and public publishing remain separate approval and validation
gates.

## HL-047 — Eligibility is not preference completeness
Keep the canonical recommendation-count API backward compatible as the number
meeting must-haves. The consumer widget and compact receipt distinguish that
count from fully supported preferences and from mandatory-unknown candidates.
Preserve alternatives and raw evidence; compact cards show at most four unique
attributed research highlights, with details available on demand. Warn about
reported multiple residences without assuming individual-dwelling dimensions.
Surface the existing 100-source-identity capacity rather than silently implying
complete provider coverage. No automatic research or discovery on criteria edits.

## HL-048 — Explicit single-home scope can support main-residence dimensions
Use existing typed dwelling scope. A same-record single-home classification
allows headline numeric evidence to support an explicit main-residence
criterion when no contrary retained multi-dwelling/combined-scope evidence
exists. Linked contradictory scope or a linked explicit primary count vetoes
the fallback. Unknown/ambiguous scope remains unconfirmed. Do not overwrite
raw observations, invent unit allocations or change default whole-property
interpretation. Scope-sensitive results are source reports, not independent
confirmation of dwelling layout.

## HL-049 — Limit cleanup to provably redundant implementation
Enable unused-symbol checks, remove dead local state/imports and simplify
equivalent branches; preserve existing public tools, ranking semantics and
compatibility paths. Avoid speculative refactors or removing exported APIs
based on lexical search alone. Distinguish provider discovery from permitted
additive source handoff in reviewer documentation.

## HL-050 — Scope discovery restrictions to third-party suppliers
The fresh custom MCP installation displayed HomeLens but produced native search
prose and refused an explicit runtime tool request, citing the discovery routing
instructions. Clarify that HomeLens's own MCP workspace and runtime tools are
used for requested operations, subject to normal host permissions. Restrict
new discovery to authorized built-in public web search or already-produced
permitted results independently obtained by the user. Do not invoke third-party
supplier apps on behalf of HomeLens. This is instruction clarification, not a
change to access controls, data rights, evaluation, or persistence.

## HL-051 — Lightweight state reads before criteria-only refinements
Fresh custom-connector follow-ups repeatedly failed before obtaining the saved
revision, while an independent hosted read recovered the seven-record workspace.
That read returned approximately 289 KB of structured JSON; large payload is a
plausible contributing factor, not a proven cause of the host continuation error.
Expose a read-only get_home_workspace_state tool projecting exact criteria,
session/revision, persistence, transaction intent and canonical counts from the
same saved snapshot. Criteria-only edits use this tool when current state is
uncertain; detailed evidence, property identities, widget and exports retain
existing reads. No data deletion, new discovery, or changes to revision checks.

### HL-052 — separate acknowledgement, minimum evidence and address estimates
- Criteria-only compact mutation responses carry committed revision and state;
  after an uncertain acknowledgement read current state before repeating writes.
- A source's explicit full-bath count is a minimum bound, not the exact total;
  never infer half baths, dwelling allocation or support from ambiguous text.
- A map preview does not change eligibility. An explicitly requested radius
  check may persist server-sourced exact-address estimates, with distinct
  provenance and approximate straight-line semantics. Retain all listing
  records and criteria. No implicit lookup during criteria edits.

### HL-053 — new search versus continuation
New chat/standalone search is an independent workspace by default. No budget,
preferences, geography, favorites or inventory inherited from prior chat
memory unless requested by the user. Explicit continuations preserve the active
workspace; explicit prior-session selection remains supported. The host chooses
the criteria and session ID, so routing guidance and backend state separation
are distinct from conversation-level access control.

### HL-054 — Listing details and room evidence (0.2.115)

Cap card highlights at three lines and preserve complete saved claims in Details. Keep generic Active separate from explicit sale badges. Prefer structured counts, then conservative paired totals from current remarks. Ask the host to review up to five unresolved records during initial widget preparation. Host interpretation and existing saved inventory still require live validation.

### HL-055 — Market evidence (0.2.116)

Preserve explicit transaction labels and associate generic prices only with a current sale from the same event and date. For up to five unresolved records in initial widget preparation, request a single host review of retained market wording. No inference from buyer intent or monthly estimates. Missing provider evidence stays unknown.


### 0.2.118 — Unify availability and saved-workspace refresh (HL-058 / #122, #93, #38)
A saved production revision contained explicit sale evidence yet zero eligible entries: availability criteria were always unknown independently of the reconciled card badge, and compatible compound status/type values were not recognized. Route source-reported reconciled listing opportunity into availability evaluation; preserve independent-verification unknown and genuine conflicting/terminal states. Recognize only compatible explicit compound badges and residential subtype classifications, retaining original claims. Canonical room facts remain unchanged when the archived input already provides correct totals. Use bounded canonical summary reads and compact import acknowledgement for ordinary diagnostics; full dossiers and exact exports remain available. A mounted visible widget checks saved revisions (15-second interval, focus/visibility), fetching the widget snapshot only when newer; no discovery or silent workspace recreation. Manual Refresh remains a fallback; host delivery and lifecycle must be validated. No new unit tests or external searches. Local checkout blocked by certificate validation; full check/build and hosted acceptance pending owner verification.


### 0.2.119 — Objective listing facts (HL-059 / #93, #38)
Use the exact attributed structured city/state displayed in the card to evaluate explicit locality criteria, including standard state name/code aliases and explicit address wording. Do not treat search scope, radius or neighborhood text as city evidence; related conflicting locality or explicit contradictory observations veto the result. Recognize synonymous compound single-family criterion labels; recognized incompatible property types refute the requirement, genuine source conflicts remain conflicting. Exclude explicitly historical room observations from current numeric conflict checks while retaining the ledger. A blank/unresolved listing headline must never fall back to a different dwelling scope on the widget; sorting and value use the same resolved living area as the listing projection. No new searches or test files; full local check/build and hosted acceptance pending.

## 2026-12-24 — HL-060: bounded saved-home verification
Recognize explicit current transaction banners with days-on-market, preserve negated/terminal status safeguards, and include attributed physical classification in saved-observation assessment. A detached claim alone does not establish single-family. User-triggered per-card and bounded batch verification requests target existing canonical IDs and sources, never new discovery, automatic promotion or criteria changes. Reuse the existing revisioned evidence mutation flow.

## 2026-12-24 — Submission freeze (0.2.120)
Owner confirmed the latest release appears to work and requested a reviewer-first README covering product, architecture, design, handoff, QA, deployment and roadmap. No further feature expansion before submission. Source release PR #134 merged to main; exact hosted identity and independent reviewer access remain separate checks. This documentation-only change does not bump the application release or alter runtime behavior.

## 2026-12-24 — Marin release blocker (0.2.121 candidate)
Read-only hosted dossier for the owner-reported Marin case confirmed one saved source record, status “Available” plus explicit same-snapshot asking price, retained entertaining-deck / water / sunset observations, and no qualitative assessments at revision 1. Map the exact Available status to generic active and use the existing same-snapshot transaction reconciliation; never infer a purchase from generic activity alone. Offer bounded qualitative review independently of unresolved availability, select relevant retained evidence for each criterion and do not require new discovery. Keep the user-facing verification message concise and route existing saved-property checks through the server contract. Sunset water views remain unknown unless the relation is established. The host may still fail to select HomeLens; do not retry discovery. No workspace writes or new search during diagnosis. No new test files. Candidate requires hosted validation before release.

Mobile resume follow-up (same HL-061 candidate): existing pagehide cleanup permanently stopped the revision interval and observer; restore them idempotently on pageshow/visible/focus, reannounce the current layout without discovery, avoid rereading same/older bootstrap when the same saved snapshot is already rendered, and preserve previously rendered same-session cards on transient reads. Host eviction of the entire iframe is outside widget control; explicit reopen recovers the saved workspace if retained. No new storage or polling while hidden. Actual iOS background/foreground acceptance remains required.
