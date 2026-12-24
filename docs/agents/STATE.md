# HomeLens handoff — 2026-12-16

GitHub issues and PRs are authoritative. Owner reviews and merges; no GitHub Actions/CI.

- Core installed/tested. Enhanced preview and criteria round-trip built, but live ChatGPT MCP connection not yet verified.
- PR #16 property-record adapter / parallel repository / shared Redis budget merged. PR #17 Node strip-only TS class fix merged. User ran `npm run check`: **40 passed, 0 failed**.
- User configured Upstash and RentCast locally and ran **one** budget-gated live RentCast property-record request: 1 record; coords + bedrooms present; garage + historical sale missing; availability unknown. `RENTCAST_MONTHLY_REQUEST_LIMIT=1` consumed for UTC December in HomeLens counter; do not retry or raise limit automatically.
- User compared an anonymous plugin-free ChatGPT session that supplied listings, images, maps, near matches and past sales. The product must outperform **ordinary ChatGPT**, not just conventional real-estate search. Existing ChatGPT capabilities are not HomeLens differentiation.
- **Current decision:** shift P0 to source-backed evidence ledger, editable brief, reproducible decision classification, explicit discovery-to-MCP handoff, comparison/verification workflow and controlled benchmark. RentCast remains optional and should not be called for most development.
- This new branch adds first offline evidence evaluator and product/architecture/test/roadmap realignment; later work must prove host handoff and benchmark claims. Do not fabricate claims, use unstated tool results or commit secrets.

## Current work: HL-005 evidence-to-decision bridge (pending owner review)
- PR #21 property quality gate merged into develop; the new application bridge consumes sanitized PropertyRecord evidence and maps numeric must/prefer requirements to sourced claim observations.
- Explicit `evaluate_property_evidence` MCP tool accepts a rights-cleared supplied property payload; it does **not** access ambient ChatGPT search, invoke RentCast, or independently verify a listing.
- Widget can render a single property's criterion-level outcomes, provenance and next verification actions. Multiple-property comparisons, automated host discovery handoff, and live ChatGPT test remain future work.
- Synthetic cases cover confirmed/contradicted/unknown/conflicting/quarantined attributes and explicit MCP validation. Typecheck and tests still require owner local execution; no CI and no billable calls.

## New work: multi-property comparison (pending review)
- Added `compareProperties` with a deterministic shared-criteria matrix for 2–3 explicitly supplied records. Returns source-backed observations, unmet requirements, gaps, conflicts, exclusions and conservative per-property counts. No artificial score or winning property.
- Added read-only `compare_property_evidence` MCP tool and side-by-side widget rendering. No RentCast calls or access to other host tools; property availability remains unknown.
- Added synthetic unit/MCP tests. `npm run check`, `npm run build:widget` and live ChatGPT MCP behavior require owner verification before merge. After this, prioritize an explicit discovery-to-comparison handoff and user-controlled shortlist edits.

## Current release gate (2026-12-18)
HL-018 #44 + HL-019 #46 on draft PR #45, replacing separately installed Core/Enhanced with one HomeLens identity. Direct tunnel carries shared search contract; production package requires real endpoint and live single-connection acceptance. Earlier status above is historical. No merge without owner approval.

HL-020 #47: owner approved atomic initial search on combined #45; #41 and #43 remain draft and are included in #45. Do not merge independently. Live acceptance pending.

HL-020 latest audit fix on #45: narrow listed-price alias, explicit source-supported simple feature presence, scoped combined area and primary dwelling facts, semantic handoff warnings. Live host validation pending; existing open PRs remain unchanged.

HL-020 status follow-up on #45: central semantic mapper and canonical opportunity diagnostics; status conflict never actionable, missing market evidence audited separately, bounded investigation includes fully supported status gaps. Live acceptance pending.

Next approved P0 sequence (design only): source-independent ingestion #48, extraction #49, separate property/listing/source identity #50, reconciliation #51, canonical property ranking/UI #52 and end-to-end benchmark #53. See docs/architecture/INGESTION.md. Cumulative PR #45 remains draft with HL-018–020 code; other PRs untouched. Next implement HL-021 only when proceeding with coding work; maintain old schema, no provider integration or paid model access without separate approval.

## HL-021 development handoff (2026-12-18 PT)

Owner approved merging cumulative PR #45 into develop at 3a44027; #41/#43 documented and closed as superseded. Earlier draft statuses are historical. HL-021 #48 implements bounded raw text/JSON/inert HTML ingestion and omissions in the canonical workspace, additive to legacy structured property input; no extraction or identity resolution yet. 191/191 tests, TypeScript, widget build and plugin package passed. Plugin 0.2.5, server 0.2.6. Owner review and live ChatGPT envelope delivery remain pending. No providers, paid model or durable store added.

Owner also approved a website-like HomeLens explorer direction: one logical workspace across conversational and direct filter edits, fullscreen native composer, compact responsive property rows grouped by match/status, authorized photos only, evidence drilldown, accurate unique-home counts and canonical revision. Host in-place synchronization must be proven via a small live lifecycle experiment; no guarantee the host never remounts a widget. Keep current refresh fallback until verified. UI design/implementation follows source identity/reconciliation in HL-025 #52; no redesign in HL-021. Next dependent implementation: HL-022 #49 after owner review/merge.

## HL-022 development handoff (2026-12-18 PT)

Owner approved proceeding; #54 merged at be9806b. Explicit synthetic live handoff passed, ordinary-search raw transmission gap tracked in #55. HL-022 #49 adds bounded deterministic source-linked observations and diagnostics, no ranking change or identity resolution yet; ordinary-search handoff and host fullscreen validation still pending. Next #50 after owner review.

## HL-023 development handoff (2026-12-18 PT)

Owner approved #56 after exact 195-byte SHA-256 match, ten observations and unknown patio. Merged at abf3e9f; #55 ordinary raw handoff and #52 pricing narrative divergence remain separate. HL-023 #50 adds bounded conservative property/unit and listing-event groups with ambiguity diagnostics, without changing legacy source-ranked cards. Next #51 reconciliation, then #52 canonical explorer; no live HL-023 acceptance yet.

## HL-024 development handoff (2026-12-18 PT)

Owner approved #57 merge at 6254e43 after 51/51 source membership audit; #55 promoted P0 for end-to-end ordinary raw/identity handoff, positive live grouping still untested. HL-024 #51 adds scope-aware attributed reconciliation and negative guards on existing recommendations, criteria and value; canonical grouped projection/UI follows #52. No provider or paid model. Live HL-024 acceptance pending.

## HL-025 development handoff (2026-12-18 PT)
Owner approved #58 squash merge at ef834db. #55 expanded with native ChatGPT same-prompt variation and status/price handoff observations; remains P0. HL-025 #52 candidate adds canonical grouped cards and ranking plus source record drilldown; original source decisions remain for audit, no positive cross-source field promotion. 212 tests passed, typecheck, widget build and packaging passed. Live host and layout acceptance pending; no claim of complete market coverage.

HL-027 supplier routing follow-up (on PR #59): dedicated optional supplier-selection skill; native-only fallback, authorized complementary suppliers, explicit restriction, no named supplier suggestions. Direct MCP search contract carries matching routing rules. Live host adherence and raw/identity handoff under #55 still open; other HL-025 acceptance issues are unchanged.

HL-025 live correction on #59: group research rows by exact source record, wrap requirements, remove repeated property summary and marketing copy, normalize explicit saved asks under other category and strict formatted numeric amounts, preserve 3.5 baths/zero garage and same-record typed omissions, flag contradictory numeric evidence, recognize listed-for-rent/coming-soon/listing-removed statuses. Do not promote historical or unrelated observations. Host-only facts must be attached before narrative; ordinary handoff and positive live identity grouping still pending #55.

HL-025 live follow-up on #59: saved exact Listed price alias/label now maps to asking price, including explicitly labeled non-rental market/other claims; contradictory sold/fee/historical keys stay excluded. Canonical summary and cards distinguish reported full bathrooms from stated total and correct singular check label. Live retest pending.

## HL-026 benchmark handoff (2026-12-19 PT)
Owner approved #59; HL-025 merged into develop at a0d5eb1 and #52 closed. Latest screenshot demonstrated grouped checks, visible criteria, asking price, status conflict safeguards; incomplete market discovery and positive live cross-source grouping remain #55. HL-026 #53 adds a frozen synthetic nine-record cross-format MCP benchmark and adversarial/legacy replay. Live HomeLens-only acceptance is still pending; see benchmarks/hl026/README.md. No runtime or provider change.

## HL-027 ordinary discovery handoff (2026-12-19 PT)
Owner approved #60 merge at 67ff9eb after 221/221 tests and latest live screenshot (12 source records, 10 resolved properties, 2 unresolved, 2 recommended; manifest incomplete, no cross-source positive grouping). #55 remains P0. Candidate change condenses shared host instructions, prioritizes full records + independent manifest + authorized raw evidence/omission, adds a per-identity saved-revision handoff receipt and compact existing audit display. No new supplier, data fetch, positive evidence promotion or cross-search persistence; explicit new searches remain independent. The focused synthetic MCP repair regression passes. Live evidence delivery/host behavior not yet demonstrated.

### HL-027 audit regression (pending owner review)
PR #61 adds deterministic offline corrections to address shape, scoped identity, raw evidence extraction and patio support, bathroom reconciliation, recommendation eligibility and append traceability. Replay 26/27 synthetic source records through the real MCP boundary; distinguish retention, usable extraction, duplicates and unresolved identity. Existing incomplete traces are disclosed; untraced new appends reject atomically. Live host evidence preparation, real market coverage and historical snapshot persistence remain unverified/not implemented. No live searches or existing workspace updates for this audit.

HL-027 follow-up: live screenshots showed two repeated addresses, exact-area conflict despite reportedly passing both values, and 4/20 usable excerpts. Fix threshold evaluation and grouped possible-duplicate source disclosures; extend compact fact extraction and zero-observation diagnostics. Actual failed excerpt payload was not available; no live extraction-rate claim or fresh search. Stop automatic follow-up searches.

HL-027 criterion routing: latest screenshot showed patio incorrectly evaluated as viewDescription, zero supported matches, and six numeric asking prices with original dollar wording but no ISO code. Correct exact ordinary amenity routing and accept explicit same-record structured Boolean with disclosure; preserve matching dollar display without currency inference. 25 unsupported live excerpts still lack actual payload access. No new searches.

## HL-028 submission explorer (2026-12-19 PT)
Owner approved merge of #61 at 56a5b66 (232 tests; live patio routing corrected, one source-supported candidate, 16 full records and 23 metadata-only; 6/39 usable excerpts, unknown price, identity/coverage gaps). #55 remains open; timebox further backend work. Submission target within 1–2 days. #62 focuses on compact explorer, visible criteria and canonical ranks, secondary filters, truthful metadata-only counts, collapsed receipts, authorized real photo handoff, address-map links and schematic interactive sourced-coordinate plot (no basemap, geocoding or external calls; not a substitute for verified live photos/maps). No change to ranking or durable storage, no CI. Live host QA pending.

HL-028 live screenshot (Dec 19 1:34 AM): 36 reported identities, 21 full records, 15 metadata-only; zero recommended; 21/41 supplied excerpts yielded 63 observations, 20 yielded none; 12 unknown/conflicting status cards and no sourced coordinates or supplied photo in viewed filter. Actual status "Sold for" was unrecognized. Narrow fix treats exact reported label as sold, historical remains noncurrent. Suppress empty location plot and unusable sort; leave per-card map link, left-align full-width facts and move parser wording out of main card. No new discovery/provider calls; #55 stays open.

HL-028 second live screenshot (1:43 AM PT): 24 reported identities, 23 full records, one metadata-only, 2 unverified and zero recommended; price displayed with USD; no source photos/coords in shown card. Explicit patio Boolean with source wording "Enjoy morning coffee on the patio" shown in dossier but unknown at criterion. Exact payload unavailable so category mismatch is a plausible cause, not a verified diagnosis: replay validates feature/physical/other variants with same-source exact Boolean and explicit source wording, plus exact original activity fragment and negative/foreign/conditional controls. Preserve original categories/raw evidence. No fresh broad searches.

HL-028 final focused live refinement: two publisher records grouped into one property; same widget refresh revision 2 preserved both records, patio became source-supported. Numeric additions nevertheless appeared as manual checks, and chat disclosed numeric add rejection. Confirmed root cause: refine add accepted qualitative only. Reuse initial typed criterion schema for strictly bounded add; regression through actual in-memory MCP removes an address criterion and adds four typed numeric criteria plus patio atomically, preserves both source records/group, rejects invalid numeric payload without revision change. No automated source retrieval. Price/status and actual photo/map limitations remain open; do not claim complete live acceptance.

Owner approved #63 merge. Before merge, corrected misleading non-interactive Priority check badges: attribute the recommendation directly to the plain-text next-check instruction. No new research action or automated lookup.

HL-028 #63 merged on develop at 190b709 after 239 tests. Subsequent prior-branch live screenshot shows dossier dollar-string asking price and explicit tiled front patio but card says unknown. #55 targeted replay: parse exact dollar text without inferring currency, retain reported amount and display, support explicit same-record tiled patio wording. Budget/OR financing criterion and actual view corroboration remain unresolved; no new live searches.

Owner decision: US-only search scope (existing US buy/rent/off-market journeys retained). Missing asking-price currency defaults to USD in the US workspace, with a visible assumption and untouched original observation; explicit foreign currency or inconsistent original wording is not overwritten. Attributed same-record ordinary patio references support source-reported fit in green and advise on-site confirmation; future, nearby, alternative or negated descriptions do not become positive matches. Updated frozen HL-017 expected ranking for the approved semantic change; source corroboration remains available even when a criterion is supported. No live source check or finance recommendation.

Owner approved #64 merge at 23ab618; single-address live acceptance price USD assumption, green patio, source-reported recommendation. Second live run 18 reported/18 full/0 metadata-only, 1 recommended; Midvale card had 3 total baths, chat claimed 2 full and 1 partial and disagreed, original MCP payload not available. Country audit omitted country from retained-fields allowlist; fix explicit retained country and reinforce canonical/bathroom handoff instructions; cannot prove live prose consistency or bathroom breakdown from screenshot. Next #55 slice: distinct named views from attributed listing view fields/claims, no proximity/conditional/vantage-point inference; partial reported views qualify for a simple view criterion, explicit conflict veto same property group, regression via actual MCP.

## Generic semantic assessment (HL-027 / #55)
PR #65 merged by owner approval; this follow-up makes generic criterion-linked source assessments the primary host contract. Exact criterion ID/text/target prevents stale evidence reuse after refinement. Numeric/market status stay typed; legacy feature logic remains compatible. Live ChatGPT acceptance still required, then deployment validation. No new provider requests.

PR #66 follow-up: live screenshot confirms criterionAssessment handoff. Removed feature-specific fallback and widget inference; raw-only features are context, not generic assessments. Explicit bathroom breakdown mismatch is guarded. Host acceptance on updated package remains required.

Live Northern California screenshot follow-up (Dec 19): 21 retained records, no recommendations, $549,000 displayed while $1.75M criterion was qualitative/unknown. Add typed askingPrice threshold using the exact same resolved USD ask (including US default and reconciliation guards); same workspace refinement supported. Main and combined dwelling facts remain separate. Region selection and semantic evidence quality remain host responsibilities; do not infer regional fit from property type or school quality from a school name. Local typecheck, 245 tests and widget build pass; repeat the live prompt on updated #66.

PR #66 scope correction: user confirmed ordinary numeric criteria apply to the whole property. Explicit combined totals now establish fit with a yellow layout note, not an unknown result. Explicit main-residence criteria still require main-home counts. Reported bathroom room totals compatible with breakdown count/equivalent are supported with a breakdown note (not three full baths); genuinely incompatible totals still conflict. Local MCP regression for synthetic $549k / combined 4 beds 3 baths passes. Live host acceptance remains pending.

PR #66 follow-up (Greenridge screenshot): the card correctly evaluates the $1,499,000 asking price against the $1.75M ceiling but omits visible headline 4 beds / 3 baths / 2,298 sq ft; actual MCP call payload unavailable. Add explicitly typed listing headline counts (listingBedrooms/listingBathrooms/listingArea) independent from primary and explicit combined scopes. Also admit exact same-record isolated headline rows from retained raw evidence into whole-property evaluation, preserving extraction spans; do not establish main-residence facts or project positive facts across sources. Test typed claims, raw fallback, mismatched URL, conflicting counts, explicit main-residence scope; live acceptance remains required.

PR #66 additional Arcadian screenshot: Zillow's visible sold badge ($1,290,000) conflicts with card's active source-reported $1,198,000 ask; actual MCP handoff unavailable. Exact priced sold badges now normalize as terminal, same-record/time raw terminal observations veto active status (conflict if competing evidence), previous asking amount remains in history rather than current offer/budget fit. Listing headline room counts remain supported independently. No live source refresh claimed.

## HL-028 consumer recommendation sections (#62)
Owner approved consumer-first sections after hosted mobile test. Canonical application projection preserves existing groups and classifies top, closer-look, alternatives and purchase budget stretch, with remaining inventory accessible. Collapsed diagnostics show exact received structured payload on demand, never server-only raw excerpts. Local combined deployment workspace: 256 tests, typecheck, widget build and package pass. Browser executable unavailable; live ChatGPT mobile/desktop acceptance and actual authorized photo handoff still pending. Deploy only after owner approval; no production change.

## Post-#67 contextual discovery and visuals (#62, #55, #38)
#67 merged into develop by explicit owner approval (d64b530). Next feature branch implements optional typed searchContext, atomic update-search-context and attach-property-visuals, visual handoff counts, source-linked context and user-triggered clarification choices in consumer view, visible sourced schematic, and prompt changes to retain complete known records and prohibit inconsistent narrative facts. Original matching and audit data preserved. Local checks: 259 tests, typecheck, widget build and plugin package pass in reconstructed workspace. Actual hosted image authorization/rendering, interactive street basemap, real discovery recall/parity and host question-button behavior remain unverified; no provider or production deployment change. Open for owner review.

PR #68 follow-up (HL-027 #55 / HL-028 #62): exact HomeLens handoff audit supplied by owner, native comparison reconstructed with unavailable raw retrieval logs. Added observation IDs/receipt for repeated dossier keys, actual optional pass queries, address-only quality signal, anchored dated/amount sold/off-market labels, source-attributed partial qualitative observations and listing totals in canonical presentation, visible saved count. Synthetic regression fixture only; no actual export data committed. Local typecheck, 263 tests (including actual in-memory MCP schema), widget build and package all pass. No new discovery provider, licensed imagery, interactive basemap or durable persistence; caller behavior and mobile/web host parity must be tested live before deployment. No merge or hosted release change.

PR #68 next slice (HL-028 #62 / #38): live screenshot after observation-ledger changes showed five saved records but no browsable cards, then a chat response claiming seven after refinement. Root cause for empty view established in client: only four curated buckets were rendered, otherSaved was accessible only through filters. Add complete disjoint canonical browse projection and non-recommended status sections, preserve recommendation/order semantics, expose acquisition/excerpt diagnostics and align canonical highlights. Synthetic five-record zero-curated regression and mixed/legacy inventory tests. Actual handoff and post-refinement state still require the original/updated payload; no new supplier or image/map changes. No deployment or merge.


PR #68 dual ingestion correction (HL-027 / #55, HL-028 / #62): default submit_discovered_homes accepts attributed source facts without dossier IDs/categories/criterion assessments; generates deterministic observation IDs, preserves originals and unknown fields, and feeds the same canonical engine. Revisioned ingest-discovery merges additional observations and listings, with exact replay idempotence and existing questions retained unless explicitly updated. Advanced home-research skill and structured submission retained. Submitted-fact receipt is not discovery coverage. 268 local tests pass including actual MCP default and refinement; no upstream host payload access, licensed imagery, new provider, production deployment or merge. Host registration must refresh to expose the new tool; live web/mobile comparison pending.


PR #68 text-first acceptance (HL-027 #55 / HL-028 #62): owner approved pausing UI work. Default submit_discovered_homes is a non-widget MCP text tool; reads/refinement return canonical text on the existing revision. Retain existing widget/structured research opt-in. Evidence-bearing text model includes all source observations, source status, criterion results, non-promoting related-observation links, context and compact other inventory. Optional independent initial manifest and stronger contract request preselection acquisition metadata and all transferable facts. Actual local replay of recovered 16-record/147-fact input: all originals preserved in storage and presentation, 0→16/96 qualitative source-supported checks via narrow single-family type resolver; closer-look 0→5; recommended 0→0. Geography and subjective garden/school criteria unresolved. No original private audit artifacts committed; replay CLI accepts local JSON. Tests 269 pass, typecheck, widget build and plugin package pass. Live host handoff quality remains unverified; no deployment or merge.

PR #68 geographic refinement (HL-028 #62 / HL-027 #55): optional user-selected discovery scope (region, anchor, radius, compass directions, custom areas, commute destination/time/mode) persists on the same revision, with optional attributable area/direction research grouping and selected-area-first canonical text. No rank change, geographic inference, automatic radius or deleted prior research. Actual MCP test covers broad initial clarification, west/30-mile/custom/commute refinement, unchanged facts and decision view, append/read, invalid scope atomic rejection, flexible/clear behavior. 270 tests and typecheck pass. Photos/maps remain a separate workstream; no live host test, provider change, merge or deployment.

PR #68 debug inventory follow-up: owner requested compact visibility of all saved properties and default 30-mile proximity discovery. Added complete textPresentation.inventory and table, no count-only summary or row cap, explicit record/property counts and status/fit labels. Default discovery radius is a separately labeled derived strategy when an anchor is supplied and radius/commute are unspecified; actual search breadth remains a host responsibility. Real MCP synthetic 40-record test checks every row, status, missing values and read parity; 271 tests/typecheck pass. Source photos/maps unchanged; no deployment or merge and host compliance not yet verified.

PR #68 audit synthesis follow-up: text model includes query-dependent qualitative comparison columns/status/related observation references and concise previews without dropping facts or treating lexical relevance as support; explicit region classification can support exact consistent criterion, conflict blocks it. Default fact ingress preserves provided effectiveDate/listingEventId. Text shows actual caller pass trace or missing trace plus saved city distribution. Host instructions prioritize broad active discovery and canonical append of already acquired conflicting facts before narrative. Synthetic MCP regression uses audit-shaped garden/school wording, verifies unknown remains unknown, directional isolation, dynamic columns, date retention and exact geography/conflict. Exact latest 31-record JSON not attached; real replay, radius execution and host adherence remain pending. No photo/map or widget work, provider, deployment or merge.

Validation: 273/273 tests, typecheck, widget build and plugin packaging pass. Version 0.2.35.

PR #68 deterministic output boundary: version 0.2.36. Same retained revision produces identical complete compact table and export; explicit get_home_comparison provides Markdown and a minimal table fallback, get_homelens_runtime identifies version/configured commit/instance, all successful workspace responses include runtime receipt, stale/missing workspace operations return structured no-save errors. Default text-first ingestion, existing ranking and optional advanced research preserved. 40-record actual MCP regression covers read parity, 25-mile refinement, stale compare/refinement, unavailable workspace and unchanged retained facts. Host display/download behavior and process-local restart recovery remain unverified/not implemented. No merge or deployment.

PR #68 native discovery debug: version 0.2.37. Optional chatgptResponse on default/advanced initial submission and revisioned follow-up stores exact authorized public-facing native response or explicitly labeled native draft separately from structured property evidence and decisions. Missing/partial reported honestly; per-revision receipt, byte count, SHA-256, bounded process-local archive, exact debug content blocks for search turns, read-only get_home_discovery_debug with expectedRevision. No ranking or discovery change, no hidden tool logs, no automatic capture of later final host reply. Tests cover identical decision model, verbatim Unicode/whitespace, archive history, stale read, absent/unauthorized data and capacity. Host prompt adherence and rendering remain to test; no production deployment or merge.

PR #68 debug handoff gate: version 0.2.38. Observed live "not-supplied" archive from v0.2.37. Required chatgptResponse in actual default MCP input schema; missing on lightweight ingest-discovery rejected with CHATGPT_DEBUG_REQUIRED without revision change. Explicit unavailable reason still saves facts. Move debug instructions first, preserve legacy local replay and advanced tools. In-memory actual MCP regression asserts required schema, rejected omission, successful explicit unavailable and captured text, and atomic same-revision failure. No recovery of missing historical text, no host deployment/merge.

PR #68 accepted-input archive and generic sale price normalization: version 0.2.39 supersedes native-draft gate. Actual owner-supplied seven-record/42-fact payload replay: all 42 originals retained and projected; old budget support 0/7, new 7/7 (3/8 supported must-haves per property rather than 2/8). All seven school ratings absent from packet, qualitative support stays 0 and no complete recommendations. Exact accepted pre-transform arguments archived in successful revision only; read-only get_home_input_debug returns input receipts and lightweight lineage, not host final text or hidden retrieval. Narrative optional; no extra search or forced draft. Bounded process-local retention, explicit capacity omission. Actual MCP tests verify no default/trim mutation in archive, 42/42 lineage, revisioned additional evidence, and non-sale/conflicting price safeguards. 279 tests passed, typecheck, widget build and plugin packaging passed. No private payload committed, no production deploy or merge.

PR #68 deterministic synthesis correction v0.2.40: exact uploaded 25-record/309-fact lightweight payload previously rejected discoveryLimitation; accepted now, archived exact JSON argument values, displayed limitation. Actual in-memory MCP replay (no browsing): 25 records, 24 grouped property entries, 309/309 original facts retained and projected, get_home_comparison exact parity. Two explicit 2-full + 1-half layout records now evaluate 2.5 equivalents against 3-bath criterion, retain headline 3 and original layout. Worth a Closer Look 6→4, Other Trade-offs 4→6, recommended 0. Typed same-record full/half counts can establish equivalent; unspecified partial alone never does. Scope-specific primary values unchanged. Explicitly unitless living-area observations visible in comparison (24/24), not promoted to sq ft. School rating related observations remain visible without defining subjective quality or asserting assignment. 280 tests pass, typecheck, widget build and plugin packaging pass. Private payload not committed. Live Codex version/host rendering pending; no merge or deployment.

PR #68 presentation routing v0.2.41: latest live owner-supplied 31-record/190-fact input and text report replay exactly on local MCP; 31 inventory rows, 190/190 canonical and full-text observations, four closer-look leads. User observed an unexpected widget in another chat, actual tool trace unavailable; identified that both advanced initial submit_home_search and get_home_comparison still advertised app resource metadata, allowing automatic mount. Convert both to text-only registerTool and canonical text response; explicit saved visual workspace remains show_home_workspace, same session and revision. Stateless explicitly supplied evidence app tools unchanged. Metadata tests assert no current or legacy UI resource association for search, read, refine, compare, or debug paths. Skill and contract specify explicit visual opt-in. All 280 tests, typecheck, widget build and packaging passed; actual MCP replay verifies exact report parity and explicit visual read parity. No source/discovery/ranking changes, no private input committed. Host cache/older chat behavior not directly diagnosed; no merge/deploy.

Post-#68: owner merged #68 at ca56764. HL-028 #62 follow-up v0.2.42 adds read-only purchase-budget differences (exact evaluated maximum, resolved USD sale-reported ask), source-snapshot grouped school and garden/yard observations, and generic outdoor label retrieval with directional isolation. No fit or ranking change. Offline replay of actual authorized local 31-record/190-fact and 25-record/309-fact inputs preserves every fact; both retain four closer-look leads and zero recommended. Synthetic MCP tests cover below/at/above, pending/sold/foreign exclusion, exact table parity and same-session budget change, multiple school snapshots and qualifiers. All 282 tests, typecheck, widget build and packaging pass. No private payload committed, production deployment, live host test or merge. Next: contextual clarification and authorized visuals separately.

PR #69 live follow-up v0.2.43: actual owner-submitted 37 records / 566 facts reproduced 0/222 qualitative supported and five unverified review leads in 0.2.42. Exact type wrapper under generic "Property detail" now interpreted for simple house criteria without changing raw claims; 36/222 supported, 5 closer-look (from 0), zero recommended. Specific localized garden context then related partial evidence sorts equally supported active unverified candidates, without upgrading any unresolved criterion or school rating. 31/190 and 25/309 earlier input replays retain previous 4 closer-look each, zero recommended. All 1,065 input facts across three independent packets preserved; synthetic MCP regression checks direction, contradictory/historical type, negative and ambiguous garden descriptions, evidence tier, ordering, no artificial recommendation. 283 tests/typecheck/build/package pass; no private input committed or live host verification/deployment/merge. 

Post-#69: owner approved squash merge into develop at 36555ae. Live retest (MCP running) successfully retained 45 records/237 facts; original archive and local canonical text match. One apparent duplicate was split by missing source type. HL-028 / #62, #55 v0.2.44 introduces a narrow presentation-only possible-duplicate association, preserving physical identity, source decisions, all facts and conflicts; matching active sale pair now yields 44 comparison entries for 45 records; no change to recommendations (0) or closer-look (1). Source counts remain unchanged, unique home count unknown. Synthetic MCP regression checks mismatched price, beds, status, unit, ambiguous third source, explicit condo, conflicting/missing area, and split after refinement. No real source packet committed. Live host acceptance pending. Next: geography fallback; no merge/deployment of this follow-up.

Same follow-up: derive a display-only 30-mile soft strategy for a single unambiguous named proximity preference when structured context is absent; no fabricated retrieval or geography fit. Explicit saved anchor/radius/directions/commute and null clear take precedence. Synthetic MCP test covers fallback, exact original archive, explicit 25-mile east revision, clear, ambiguous/generic/distance phrases. The owner-supplied 45-record packet is replayed locally; actual geographic search execution remains caller responsibility.
Validation: 285/285 local tests, typecheck, widget build and package pass. Actual 45-record argument replay through MCP: exact input archive, 237/237 canonical and presentation facts, 45 source decisions, 44 comparison entries, exact get_home_comparison parity, default 30 mi San Francisco. User still needs live confirmation on refreshed registration.

PR #70 follow-up (0.2.45): refreshed caller accepted all nine criteria, 17 source records/79 facts. Existing canonical projection split two outdoor-only secondary sources into separate availability-unclear entries. Narrow presentation association reduces 17 entries to 15, retains both source links, all 79 facts and 17 decisions, and keeps recommendations 0/closer-look 2. No positive verification transferred. Generic houses now accept reported single-family, multi-family, duplex/triplex/fourplex classifications; specific type requests remain distinct, reported type is visible in comparison. Private packet replayed locally only. Live host retest pending.

PR #70 export follow-up (0.2.46): owner observed 18-lead Codex reply without download. Move receipt before canonical text and expose the existing exact comparison as revision-bound MCP resource with descriptor, size and SHA-256. No resource enumeration of saved sessions, public HTTP route, additional discovery, or implicit widget. Same revision get_home_comparison and resources/read return identical Markdown, and stale revision/unknown session fail. Caller materializes a verified artifact when supported, otherwise displays full inventory. Live Codex download UI remains unverified.

PR #70 (0.2.47): live owner confirmed 0.2.46 download displayed. Exact 19-record/115-fact archive confirms 115 retained canonically and in full presentation model; zero living area facts; seven GreatSchools ratings and seven bare grades/distance rows retained but not shown in compact school cells. Fix bounded related retrieval and contextual linkage caveats. Replay actual packet locally: 19 rows, all 115 facts, 7 closer-look, 0 recommendations, all seven rating values visible including 4/10. No fabricated area, rating threshold or positive criterion promotion. No private packet committed. Live host retest pending; discovery handoff quality remains separate.

PR #70 (0.2.48): exact latest 2-source/20-fact archive reproduced missing
generic Rating and Type in compact cells. Scoped generic Type values establish
only recognized reported dwelling classification, not physical identity;
generic /10 Rating is related school context only when a school name is present
in the same source snapshot, with linkage caveat. No rating threshold inferred.
Both leads now 4/8 musts and closer-look rather than 3/8 unverified; no complete
matches. The reported Zillow pending warning exists only in discoveryLimitation,
not as a source record. Report exports coverage phase/limitations and a full
source-observation ledger regardless of recognition, criterion or decision
group. Offline MCP replay exercises actual tool schemas, archive, lineage,
report observations, resource parity and digest; no live server or provider
requests. Nine private captures: 239 total source records and 2,023 facts
preserved and exported, all partial, none complete matches; no private data
committed. 290 tests, typecheck, widget build and package pass. Host discovery
coverage, source attribution and rendering remain unverified; no merge/deploy.

PR #70 developer-only offline preview (plugin version remains 0.2.48):
owner successfully replayed the 56-record/465-fact capture locally. Add
`npm run preview:offline -- INPUT.json` using shared in-memory MCP replay,
explicit show_home_workspace snapshot parity, local standalone HTML with
canonical inventory/text/report, per-source decisions, original arguments,
lineage and actual bundled widget in isolated read-only simulated host. No
production tool changes, network/provider requests or new ChatGPT search.
Private generated HTML/Markdown are temporary files outside Git. Local
capture generation and simulated DOM/message contract tested; Chromium
binary unavailable in execution environment, so actual browser rendering
requires owner validation. Host final response and external images not
simulated.

Preference recommendation change (#72, 0.2.49): #70 squash-merged into
develop. Host contract clarifies priority classification; source-backed
mandatory fit remains gating. Canonical browse now separates full preference
matches and recommendations with preference trade-offs. Offline replay and
preview accept repeated --prefer=CRITERION_ID flags and create a real revision
without modifying the capture. The 56-record/465-fact capture passes before
and after changing c5/c6/c7 to prefer, with 0 recommended in both: remaining
mandatory evidence (including broad region) is still unresolved. Do not
claim geography support or new discovery. #71 tracks approximate city-level
proximity and dedicated school fact presentation.

#71 first slice (0.2.50): offline nationwide locality reference points, positive-only
Bay Area regional membership, and independent school information in the canonical
comparison. No new searches, no school assignment inference; #71 nearby-school
enrichment and on-demand expansion still pending.

#71 second slice (0.2.51): #74 merged. Bounded nearby-school research in
existing workspace, initial top-five plan, high-rating skip, explicit expansion,
revisioned attributed findings and independent widget/report panel. Host does
the actual authorized lookup; offline tests simulate source facts, not live
search or enrollment. No server-side external data dependency.

#71 / PR #75 follow-up (0.2.52): MCP server owns bounded initial nearby-school
lookup via public Census geocoder and NCES EDGE 2024–25. Checks skip high relevant
listed ratings, use attributed listing coordinates or exact-address/locality
Census match (estimated address-range coordinates), and record every attempted
outcome in a separate revision without rewriting the accepted input archive.
Explicit check_nearby_schools tool and widget button expand saved candidates.
No lookup on read, export, criteria-only edits, offline replay or initial
skipSchoolResearch=true. A shared process-local cap of 50 property attempts per
UTC day limits calls. California optional data preparation joins 2026 CDE
all-student school-level ELA/Math DFP to exact NCES FedID/CDS crosswalk; no new
1–10 scores and no inference of assignment. Local dataset not committed.
Public directory and preparation exercised against live government endpoints;
host retest pending. Google and SchoolDigger remain unimplemented optional
future providers.

#71 / PR #75 follow-up (0.2.53): split Census geocoding, NCES directory,
and optional CDE academic lookup into independently injectable adapters;
composite school discovery supports multiple directory and academic providers
with source-linked observations, failure isolation and conservative identity.
Google map links now use a replaceable link strategy. Existing default free
providers, automatic school trigger and offline behavior unchanged. Additional
live providers and real host acceptance remain pending.

#71 / PR #75 grade coverage follow-up (0.2.54): owner live report
verified 25 properties preserved and 47 independently discovered school
observations, but unnecessary lookups for highly rated individually
reported schools and weak conversational handoff. Fix compound rows,
per-grade coverage, grade diversity in the bounded result, separate
listing and independent evidence, and readable CDE measures. Audit tool
annotations and avoid redundant lookup/write instructions. Host prompt
frequency and live rendering still require owner testing.

#71 / PR #75 canonical school comparison (0.2.55): deterministic K–12 rows
shared across first MCP text, revision-bound report and widget; normalize
single-school split grade/distance observations within exact source snapshot.
Explicit rating/distance and academic measures remain separate from enrollment,
home criteria and ranking. No additional network calls. Host smoke test pending.

#71 / PR #75 live-format regression (0.2.56): owner report revision 2
retained 40 generic School rows with bullet-separated name, grades,
assignment, miles and rating; all bypassed the earlier parser. Recognize
this explicit format, preserve raw facts and suppress only covered grade
lookups. Reject malformed/multiple-school rows. No provider or ranking
change. Live conversational rendering remains host-controlled.

## HL-035 property-centric cards (2026-12-22 PT)
Owner asked to retain existing architecture and defer PR #87 (0.2.65).
Branch hl035-property-cards from develop after #86 (0.2.64), version 0.2.66.
#84 candidate: card-local K–12 summaries and full school evidence, reported
feature and location sections, batch school action retained, exact ID
association, and refined card typography. 328 tests pass; synthetic
offline preview generated, 26/26 facts preserved and comparison integrity
passed. Local browser launch unavailable (Chromium executable absent);
actual visual/host acceptance remains pending. No live provider requests.
Next photo (#82), interactive map (#83), then hosted deployment; #85 open.

## HL-037 interactive map (2026-12-22 PT)
#89 photo infrastructure stays open; actual licensed image feed unavailable.
New branch from develop #88: hl037-interactive-map, version 0.2.68. #83
candidate: actual USGS raster basemap with Web Mercator price markers,
fit/pan/zoom, per-card focus/host openLink, canonical filters/favorites and
bounded explicit Census address-range estimates (no discovery or workspace
mutation). 332 tests pass, widget build + plugin package pass, 14/14 facts
preserved in synthetic three-property map replay. MCP resource CSP read verified.
Chromium executable is absent here; actual host tile/geocoder requests and
visual acceptance not verified. #82 photo feed and #83 live host are still
release blockers; #87 and #89 are unmerged.

### 0.2.69 user-feedback follow-up
Owner's 0.2.68 screenshots establish live USGS tiles and 9/10 mapped saved addresses. Card Map selection was not visibly navigable in the host; moved the single map inline after the selected card's actions, with a top inventory dock, inline selected-property preview, horizontal address cards, Reset view and Expand map, and no host scroll dependency. Retained favorite filtering and source/estimate distinctions. Added authorized direct photo receipt count to diagnostics: supplied comparison contains listing-page URLs, not direct photos; report alone does not establish original payload image metadata. PR #89 remains separate. Local typecheck, 334 tests (including simulated marker/legend interactions), widget build and package pass; actual host retest pending. No new property search or provider request during this follow-up.

### 0.2.70 shared control polish
Same #90 branch: equal-width Both/Buy/Rent and match tabs; tokenized standard
44px and compact 36px control heights, centered button labels, square centered
gallery arrows, favorite alignment, consistent disclosure chevrons and vertical
alignment. Narrow host wraps the transaction group. Native disclosure semantics,
focus, hidden/disabled controls retained. 335 tests, typecheck, widget build
and package pass locally. Host visual verification still pending.

### 0.2.71 map toggle and responsive transaction switch
Owner screenshot (0.2.70) confirms live tiles and selected preview but map in
the carousel card stretched the row; move the one map after its gallery scroller
into a distinct docking panel. Show on map/Close map toggles with aria-expanded,
stable width and independent inventory disclosure. Mode clicks immediately show
compatible saved homes in an explicitly unranked preview while revision-checked
server writes are serialized and latest taps coalesced. Widget refinement uses
compact projection, retains original full report on normal API and export.
36-record synthetic in-memory check (4 samples per transport): full response
845–849 KB, widget 416–419 KB (about 51% smaller); full 26–74 ms, widget 23–32 ms.
No claim about actual host latency. Refined equal segment sizing, aligned
disclosure chips/chevrons, centered compact and normal actions, host-themed map
toolbar and fixed map toggle width. Local 342 tests, typecheck, build, package
pass; real embedded visual/time verification still pending. #89 remains separate.

### 0.2.72 owner-feedback correction
Replace the disruptive mode-switch interim grid with the last acknowledged
normal gallery and an explicit pending-mode status. Render only on confirmed
revision; preserve serial/coalesced writes and widget projection. Move
the map into the exact card after its action row, with compact contained
layout, no duplicate property preview, and single-address lookup. The
inventory map retains its original visible-home scope and marker previews.
Local validation: 343 tests, typecheck, widget build and plugin packaging
pass. Chromium launcher exists but its executable is absent; no embedded
visual or host latency claim. PR #90 remains for owner review.

### 0.2.73 select/disclosure visual polish
Owner screenshots identify flush native dropdown arrows and misaligned
two-line diagnostics. Shared CSS select chevrons now have a 12px trailing
inset, reserved text space, compact height, fixed priority widths and native
forced-colors fallback. Disclosure headings receive comfortable insets,
and diagnostics arrow aligns with title. 345 local tests, typecheck, widget
build and packaging passed; embedded light/dark visual retest pending.

### 0.2.74 progressive school and accessibility research
Automatic school lookup remains restricted to active school criteria and
the existing bounded batch; no calls for unrelated searches. Keep listing
school observations and separate on-demand eligibility even without school
criteria. Card lookup uses exact canonical ID, bulk lookup uses the next
five eligible homes, completed outcomes are reused, and widget receipts
avoid duplicate comparison exports. Accessibility disclosures preserve
source qualifiers; an explicit card action sends targeted research to chat
for attachment to the existing workspace, not an independent provider.
No new accessibility compliance inference. Other enrichment modules are
documented in EXPLORER_UX.md. Local tests, typecheck, build and packaging pass;
real ChatGPT host/permission and latency confirmation remains pending.

### 0.2.75 latency/usage follow-up (#85 on active PR #90)
Default discovery instructions are bounded; the full research and advanced
contracts are loaded explicitly, not repeated in tools/list by default.
Added compact presentation (legacy consumer/full still supported) and
an archived optional discoveryMode marker. Log aggregate input/output JSON
byte sizes and evaluation/school/receipt timing only with HOMELENS_PERF_LOG=1.
No provider calls added, no database, no misleading consent annotations.
Local benchmark (synthetic in-memory MCP, 5 repetitions): 10/50/100 compact
submit bytes 21,965/42,808/68,854 vs consumer 35,649/70,962/110,542;
compact median 16.5/85/191.1 ms. 348 tests passed, typecheck/build/package
passed. These exclude host discovery, approvals, TLS,
school providers and browser. Source claims, archive and exact report preserved.
Actual ChatGPT token use and latency remain unmeasured; run fresh matched
native ChatGPT and HomeLens prompts, time to shortlist/answer, capture approval
count and aggregate perf log. No PR merge without owner approval; #87 remains
open as requested.
Projected school task targets retain IDs, address and grade groups in compact
mode; source evidence remains accessible in the full workspace and report.

### 0.2.76 school acceptance follow-up (PR #90)
Owner host screenshot from 0.2.74 showed an unavailable distance and missing
card actions. Individual tasks now cover otherwise excluded saved addresses;
bulk/automatic remain prioritized, and one explicit retry is available for
distance/source failures. Census address assembly preserves locality and ZIP
with exact-match validation (also shared by map). Parenthesized K–8 grade
span classification corrected. Synthetic provider and MCP regressions added;
live provider/host retest remains pending. No new discovery or paid API calls.

### 0.2.77 range, additive inventory and contextual research (PR #90)
Owner requested price minimum/maximum sliders and exact fields, preserving accumulated inventory across expanded searches. Buy-only range changes are atomic and provider-free; explicit find-more action requests same-session ingest-discovery. Targeted canonical-ID fact attachment + compact acknowledgement support native ChatGPT schools/accessibility follow-ups. Default compact discovery avoids automatic server school lookup, preserving explicit research/legacy and card/batch provider checks. Private local-only restart retention is opt-in, with no hosted data persistence or provider license override. Full local check (357 tests, including new process restart, additive price expansion, and provider-call regression) passed; widget build/package and live host acceptance tracked separately. Actual images and full end-to-end host latency remain open. No merge or deployment.

### 0.2.78 universal additive research and shared price control (PR #90)
Owner clarified all research follow-ups must be additive and requested a single dual-thumb slider. Strengthened default/explicit research contracts, initial tool descriptions and skills to reuse current workspace and append any relevant newly encountered candidates in authorized scope while retaining prior inventory, evidence and favorites. Mixed evidence+discovery regression verifies full inventory and re-rank. Shared track uses pointer capture and two accessible native controls; overlapping handles separate in motion direction; text fields retain exact dollars/cents. 359 tests, typecheck, widget build and packaging pass. Chromium launcher exists but its binary is unavailable here; live drag/touch/keyboard visual validation remains pending. No merge/deploy.

### 0.2.79 price save recovery and first-pass latency (PR #90)
Live owner screenshot: $522,000–$2,750,000 range edit showed generic save failure and no loading state. An actual in-memory MCP round trip with eight saved synthetic homes passes, including stale revision rejection; hosted failure cause is not established. Widget now validates the revision and exact persisted bounds, reads once after uncertain save, preserves input on failure/concurrent changes, disables conflicting controls and shows accessible busy feedback. No blind retries or automatic fresh search. Explicit find-more hands off to native chat; refresh saved results after completion remains manual. Ordinary discovery now targets up to five initial recommendations, one native batch and at most three blocking detail checks; optional report download on demand, exact full export/inventory still retained. No observed host latency or token quota claim yet. Configurable exact HTTPS photo origins are opt-in via HOMELENS_PHOTO_ORIGINS, in addition to map origin; this is not a photo provider or permission to redistribute photos. Hosted image availability and live range validation remain open. No merge/deploy.

### 0.2.80 favorite reconciliation and connected-app discovery (PR #90)
Owner reports optimistic heart turns red then reverts and successive favorite count resets. Previous widget discarded missing/unexpected receipts without reading current state. Now reconcile once with authoritative saved workspace, accept exact compact acknowledgment or confirmed full snapshot, keep existing memberships, and never replay an uncertain write. Explicit app visibility plus legacy widget-access compatibility on workspace read/refine tools; write permissions unchanged. Actual MCP regression simulates committed first favorite with lost receipt, then second favorite and stale write; no provider calls. Connected app results already in conversation are reusable only as permitted attributable facts; prefer one authorized exposed structured source rather than duplicating native discovery, allow multiple when explicitly requested. HomeLens does not directly invoke another app or access private metadata; live cross-app authorization and photo rights remain unverified. No merge/deploy.

### 0.2.81 cumulative native and connected supplier inventory (PR #90)
Owner clarified that the desired default is cumulative native ChatGPT + all suitable exposed authorized real-estate apps, not choosing only one. Bounded one batch per route, parallel where host supports it, reuse existing results, record actual routes, no direct app-to-app access or licensing assumption. The widget now shows each distinct member listing URL and publisher/status on the same property card. Strong identity groups remain canonical; multi-publisher provisional grouping requires one established single-home anchor, compatible address across all groups, matching positive beds/baths/area, asking price and transaction, no conflicting criteria or identity; distinct units or conflicts remain separate. Favorites follow a retained complete source membership when it maps uniquely to a new card; split identities never inherit favorites indiscriminately. Live multi-app handoff and actual image availability still pending; no merge/deploy.

### 0.2.82 user-invoked supplier integration (PR #90)
Owner clarified HomeLens must NEVER invoke connected third-party real-estate apps, nor instruct the host to invoke them. User independently invokes apps; HomeLens imports only permitted attributed results already available in the conversation. Native search remains standalone; all received facts flow through identical canonical filtering, deduplication, sorting, source links and synthesis. This supersedes the 0.2.81 automatic multi-route discovery instructions, not cumulative inventory/deduplication. Recorded in product spec, ingestion architecture and all default/advanced/research/packaged contracts. Host compliance remains to be live-tested. No merge/deploy.

### 0.2.83 clickable listing status (PR #90)
Owner requested tapping status/publisher ("For sale · Redfin") to open the listing. Use exact member listing URL by status source/publisher, primary fallback only if publisher is unknown; never synthesize URLs. Accessible anchor and host openLink, direct-anchor fallback if host rejects. Existing View listing remains. Local checks cover source selection; live host navigation pending. No merge/deploy.

### 0.2.84 equal-access listing sources (PR #90)
Show property status independently from publisher, and every distinct saved member listing directly beneath it as an equally styled clickable source with its reported status. Additional status evidence links are labeled separately rather than pretending to be listing records. Single-listing cards retain View listing; multi-listing cards offer the source choices without a default publisher. Existing saved identity and ranking unchanged; no new research, external provider invocation, merge or deploy.

### 0.2.85 map-first explorer (HL-038 / #83)
PR #90 merged into develop at 0.2.84 with owner authorization. Follow-up: a unified map surface with horizontal property previews showing saved prices, facts and authorized thumbnails only; marker/rail selection synchronizes exact canonical IDs, and rail scrolling centers a selected pin. Fit/zoom/expand controls replace directional button clutter; direct gestures and keyboard equivalents retained. Inline map remains single-property, closes in-card. No new property search or provider routing; actual photo and tile loading and host touch behavior require live validation. Separate PR, no automatic merge/deploy.

### 0.2.86 explicit web-only routing (PR #91)
Owner observed the host requesting permission for a third-party property app despite 0.2.82 prohibition. Clarify before discovery in all contracts and model-visible MCP descriptions: built-in public web search only; no app invocation or permission request, no app fallback. Import already-produced user-invoked results only. HomeLens server does not call those apps; host-selected tool invocation cannot be programmatically prevented by these descriptions. Live host validation pending.

### 0.2.87 compatible active-status reconciliation (PR #91)
Live 0.2.86 input-debug report: seven source records with "Active" in revision 1 and same-source "Active for sale" plus "Transaction type: sale" in revision 2 were falsely conflicting. Both the evaluator and reconciliation guard now absorb generic active into specific reported active status; explicit same-snapshot transaction type may refine generic active. Preserve every original status and qualifier, explicit contradiction, terminal disagreement and ambiguous sale/rent; price and user intent never establish availability. Transaction type is recognized as a distinct market claim. Synthetic two-revision 11-record regression reproduces shape without real addresses. Visual bootstrap receipt does not assert host rendering success. Existing process-local hosted sessions may be lost on deploy; do not promise recovery.

### 0.2.88 full-width carousel and photo handoff
Owner requested one full-width property per horizontal swipe and photo fix.
Selected details, school/accessibility and property map render below the
carousel track, collapsed on swipe. Authorized photos can come from a
resolved same-home source member; explicit scoped photo recovery uses
attach-property-visuals. Native host image refs are not direct image URLs,
and missing rights-cleared image data remains a distinct fallback. No new
provider, wildcard CSP, search, merge or deploy. Live validation remains.

### 0.2.89 consolidated remaining P0 fixes (HL-039 / #93)
Owner authorized merge of PR #91 into develop (0.2.88) and one new PR. Hosted runtime read before changes reported 0.2.88; no new live property search or saved workspace mutation. Lightweight assessments now support exact generic qualitative criteria with original attributed wording, including focused revision updates, while ambiguous and historical evidence stays unresolved. Status badge aliases and interpreted transaction diagnostics preserve genuine conflicts. Widget and compact receipt expose authorized photo handoff and distinguish missing data from exact-origin CSP blocking and load failures; permitted same-home member images preferred. Map accepted by owner with partial address coverage; no map provider changes. Local MCP fixture regression includes full, partial, historical and conflicting garden assessments, active/pending and mixed transaction statuses, exact photo origin policy and focused revision. Hosted verification of real source images and actual host submission behavior remains required after review/deploy; no automatic merge or deployment.

### 0.2.90 live acceptance correction (PR #94)
Read-only hosted input-debug at 0.2.89 (12 saved records, revision 1) established zero qualitative assessments, original sourceText fields and photos; generic descriptive facts were retained. Owner requested fix on current P0 PR. Initial submit receipt now tasks a single bounded no-search review of existing descriptions via assess-saved-observations (observationId, criterionId, polarity), rejecting nonexistent, ineligible or ambiguous evidence IDs and numeric criteria. Server preserves exact criterion binding and source snapshot; retained summaries are explicitly not quotations. Partial/unknown stays unresolved; widget also surfaces existing related leads. Photo research screenshot showed no established display rights: compact listing link replaces repeated per-card photo acquisition prompts; authorized photo handling remains. No live workspace edit, deployment, provider or new license. Actual host compliance and licensed image coverage still require validation.

### 0.2.91 compact browse and refresh (PR #94)
Owner's 0.2.90 live screenshots established that saved-description review reached cards; still no photos, redundant evidence and refresh at bottom with “Up to date.” The equal-revision branch previously skipped rendering; actual host transport failure was not established. Move Refresh/sort above cards; read once and rehydrate equal/newer revisions, reject stale/cross-session responses, show revision feedback, preserve equal-revision horizontal offsets. Filter mutation requests compact widget receipt and verifies persisted priorities; single-source action includes publisher/photos; missing image strip removed, detailed related evidence and coverage condensed into expandable sections, school batch moved under inventory controls. No live search, mutation or new provider. Local 378 checks, widget build/package and offline fixture replay (14/14 facts preserved) pass. Local Chromium launcher lacks its binary; actual visual/host interaction remains unverified until owner smoke test.

### 0.2.92 compact property overview (PR #94)
Owner requested a compact browse surface and no live testing. Combine market, fit and one eligible canonical below-budget difference in a wrapping status row, omit duplicate success pill on recommendations, show explicit combined-property/main-residence scope, present listing highlights as bullets and group listing/map/details actions. Widget read exposes a minimal budget-difference projection instead of the full native report. Full-width swipe, favorites, exact sources, availability and photo fallback remain. Local typecheck, 379 tests, widget build/package and offline fixture replay (14/14 source facts preserved); no live search, hosted test, merge or deployment. Actual host rendering remains unverified.

### 0.2.93 named must-have support (PR #94)
Offline owner screenshot confirmed compact cards are visible, but supported numeric requirements were suppressed. Keep the support count and list every active criterion using canonical checklist order and source-supported status, with no changes to matching. Local 380 tests, typecheck, widget build and offline replay passed. Live save failure from owner local plugin session was not reproduced with recorded transport fixtures; deferred for integration triage. No live testing or deployment.

### 0.2.94 quiet criterion rows (PR #94)
Removed all leading criterion status glyphs and separated neutral requirement text from explicit, readable status badges; preferences grouped, shortfalls preserved. Expanded checklist is text-only. Local typecheck, 380 tests, widget build and offline replay passed. No MCP host/live search or deployment; visual validation remains pending.

### 0.2.95 widget-first consumer presentation (PR #94)
Owner requested automatic ordinary initial widget, no duplicate pre-widget prose, and no visible technical diagnostics. New widget-preparation receipt and review mutation preserve the canonical workspace, followed by the existing read-only show tool automatically in the same turn; no duplicate canonical report, no second property search. In-process test proves latest revision and exact archived inputs, existing full/report/debug reads. Default consumer UI hides diagnostics/revisions (local ?debug=1 opt-in), simplifies coverage/refresh and listing action copy. 382 tests, typecheck, build/package and recorded fixture replay pass. Host orchestration and rendering still need release validation; no live tests/deployment.

### 0.2.96 direct widget preview (PR #94)
Owner clarified one brief useful context sentence plus the widget, not a separate duplicate report. Default preview opens actual widget immediately without QA tabs; --qa preserves the prior inspection dashboard, and ?debug=1 forwards debug opt-in. Shared simulator is read-only with no provider/host network. Tested direct start, message handling, sandbox, forbidden write and debug propagation; 382 checks and both offline replay modes pass. No live host validation/deployment.

## HL-040 — card panel ownership and school refresh continuity (2026-12-23)
Owner observed a blank initial hosted widget (tab refresh recovered it), school research closing the details on completion, and detached map/details panels. v0.2.97 moves panels inside their owning card and restores active property/disclosures by identity across saved revisions. Inactive cards collapse on swipe; map restoration does not locate again. Local typecheck, 387 tests, widget build, and two recorded fixture replays passed. No live search, hosted MCP call, deployment or merge. Host first-mount blank and repeated permission prompts remain unverified separately.

## HL-041 — dual compact/native presentation (2026-12-23)
Owner approved information-rich lightweight conversational cards plus the automatically opened widget; single overview map, grouped criteria, recommendation/verification/trade-off/status ordering, photo-free fallback, contextual actions and saved favorites. Implements read-only compactView on show_home_workspace (explicit widget-only opt-out), with no discovery or rank changes. Local typecheck, 388 tests, widget build and fixture replay; no live search or Render update. Native ChatGPT presentation, actual map rendering, and native favorite controls are host-dependent and not live-tested. Stacked on unmerged HL-040 #96; review #96 first. 

## HL-042 (2026-12-23)
Based on merged develop b9739e3 (v0.2.98). Local v0.2.99 numbers visible homes consistently for compact/chat and widget map markers, groups criteria by status and removes the permanent transaction switch. Both transaction kinds remain saved when already obtained, but presentation is purchase by default and rental/both only on explicit request. 390 tests passed; no live calls. GitHub issue creation was declined by the user; local changes not pushed or deployed. Native numbered pins remain host-dependent, floating map rail remains separate.

### HL-042 continuation — inline/expanded density
Default compact inline mode summarizes active must-haves and preferences, keeps sort/refresh/favorites and a smaller collapsed map entry, and immediately presents the same carousels. Expanded mode retains editable criteria, inventory filters, price range and batch schools. The mode uses the host-acknowledged display response/context; inline-only hosts including offline preview have a local Full controls toggle. Both modes use one mounted workspace and keep property panels and selection; no property search or mutation on mode change. Typecheck, 391 tests, widget build and separate map and school offline replays passed (14/14 and 26/26 facts). Actual ChatGPT visual/host mode switching not live-tested. Local only; no GitHub push or Render deployment.

## HL-043 (2026-12-23)
Owner's hosted 0.2.99 screenshot shows blank first mount. The old widget mounts with a bootstrap ID and performs a second read after connection; this is an avoidable dependency, not proven cause of host blankness. Local v0.2.100 makes the compact view available in the final preparation receipt, instructs conversational results first and widget-only as the last same-turn action, and attaches same-revision widget data in result metadata. Client validates workspace and revision before consuming it; fallback remains for missing or failed metadata. 392 tests, typecheck, build and map replay pass; no live search, host check or deployment. Host may place widget above chat text regardless.

HL-043 follow-up: screenshot confirmed duplicate native and widget results, clipped transaction/location text, redundant inline inventory map and repeated "(preferred)" labels. Introduced after-summary presentation context for the initial final widget call; compact view suppresses repetitive header/criteria/highlights/context while retaining interactive cards and material caveats, expanded/explicit reopen restore full information. Inventory map expanded-only; per-card map unchanged. Removed preferred suffixes from native and widget group labels, retained exact priority. Local 393 tests and build pass. Host actual placement and font rendering remain unverified.

### HL-043 hosted consistency regression (0.2.101, same PR #102)
Owner's 0.2.100 runtime audit confirmed the expected commit a193999, revision 2, 8 entries and 6 canonical recommendations but native chat displayed 5, independently reordered and requested 5 images with zero authorized photos. Initial mount remained blank. Revert native card handoff: ordinary preparation now includes bounded review tasks and counts only; show tool supplies counts and prepared widget metadata, no model-facing compactView, including legacy presentation aliases. Widget retains compact criteria, full expandable controls, expanded-only overview map and selected-property map, no duplicate native reports. Explicit report remains available. 393 tests and build pass; no live search. Host first-mount/placement not fixed or claimed; duplex evidence issue separate. Owner requested same branch update, not merge.

### HL-043 consolidation correction (0.2.102, same PR #102)
Owner's screenshot of 0.2.101 showed the compact carousel, no overview map and little useful surrounding information. Restore a top saved count summary, compact scan-through rows in canonical order (select existing card), one default-open overview map below galleries, and saved context/explicit comparison and school prompts. Per-property map still mounts in the selected card and restores the overview after closing. No new search or provider call on render beyond basemap tiles; missing exact locations require user-initiated bounded address lookup. Native tool receipts remain counts only. 393 tests, typecheck, widget build and map/school offline replays passed. Offline visual preview generated; headless Chromium unavailable (binary absent), hosted appearance unverified. No Render change or live search.

### HL-043 final map polish (0.2.103, same PR #102)
Hosted 0.2.102 screenshot confirms the consolidated view and 9/11 mapped after interaction, but owner prefers initial map open. Default open explicitly after mounting; only summary interaction stores collapse choice, not deferred toggle events. Overview updates fit all pins even when an address is selected, and layout rail scrolling no longer triggers selection until user interacts. 393 tests and widget build pass, including simulated map interactions. No live search, hosted validation, deployment, or merge. Owner's screenshot also exposes combined main/tenant dwelling counts in a recommended record; this is a separate ranking/evidence defect, not changed here.

### HL-043 final visual hierarchy and geographic discovery polish (0.2.104, same PR #102)
Owner requested card padding, differentiated borders/shadows, relevant follow-up prompts and more geographically balanced ordinary discovery without extra research cost. Canonical group styling, selected index highlight, theme-aware spacing, deterministic prompts from unresolved saved requirements (musts first, max two targeted checks), comparison/schools and explicit bounded expansion. Existing questions retained; no sendMessage calls until user clicks. Ordinary discovery contract now redistributes existing query slots among plausible subregions inside explicit scope, keeps default soft 30-mile anchor radius, unchanged one batch, five-candidate shortlist and three-page guardrails. Direct MCP description and packaged skill aligned; default contract remains below 11k chars and tool description below 600. 398 tests pass, targeted UI/prompt tests pass, widget build and offline map/school replays pass. Actual hosted appearance and model geographic compliance remain unverified. Combined dwelling issue not addressed here; no live search, deployment or merge.

### Hosted session continuity (0.2.105)
Owner reported WORKSPACE_UNAVAILABLE importing already retrieved results on the hosted process-local runtime and approved optional Redis retention. Added encrypted bounded Redis REST persistence, single-workspace asynchronous transaction scope with revision CAS, explicit authorized-demo configuration, and offline tests of restore, expiry, capacity, concurrent mutations and ambiguous acknowledgements. Default remains process-local until configured. No live Redis, provider discovery, deployment, or merge. Owner needs to set up the dedicated Redis database and stable secrets in Render; lost process-local data is not recoverable. See README.

Retry verification: TypeScript check, 402/402 tests and widget production build passed. Redis REST/Lua is simulated; real hosted restart validation remains pending.

### HL-044 first-mount recovery and initial map readiness (0.2.106 / #103)
Owner observed two recommendations but only 1/8 mapped and repeat ChatGPT blank first mount recoverable by browser refresh. Map show now prepares one canonical current-transaction batch (10 max, recommendations first), uses existing public geocoder cache/budget; no fetch in ordinary read, refresh uses already cached points. Partial and failed lookups remain explicit. Widget registers complete input before connection, recovers once from a missing result after a bounded delay, sizes loading and ready states, and tolerates host appearance failures. No new native duplicate report. SDK mounting outside iframe is not controlled by HomeLens; root cause of white host panel remains unconfirmed. 406 tests and TypeScript check passed; actual Render/ChatGPT first-open smoke pending. No live discovery, deployment or merge.

## HL-046 reviewer readiness — first engineering slice (2026-12-23, 0.2.107)
Branch `hl046-reviewer-readiness` from develop b41f793, refs #106 (not closed).
Revision-21 screenshots exposed a saved mandatory radius with zero canonical recommendations
and a separate host-computed distance screen. The engine now supports explicit straight-line
property radius from same-record listing coordinates and the versioned offline place reference;
unknown/ambiguous points and coordinate conflicts remain unresolved, map-only estimates
are not ranking evidence, no independent travel-distance claims. Generic attributed partial
findings are visible in compact property cards and focused research receipts, with canonical
counts/statuses, bounded focused saved facts and the exact report on request. Ordinary follow-up
contract no longer demands a duplicate full inventory. Synthetic real-MCP 7→28→43 batch
journey preserves session, criteria, favorites and all source records, with 27/10/6 radius
outcomes and arbitrary school/accessibility/solar/fee findings; this is synthetic, not a replay
of the actual private listing payload. TypeScript, 409/409 tests and widget build passed.
No live property discovery, provider calls or deployment. Actual hosted invocation, widget
appearance, exact actual-workspace replay, Redis provisioning/restart validation, gallery
gutter #105, reviewer synopsis/architecture/roadmap/distribution remain pending. Owner review
required; do not merge or publish.

### HL-046 continuation — gallery and reviewer handoff
Recovered existing local commit cfb2ce7; independently reran all 409 tests.
Added #105 shared 8px snap gutter for cards, scan index, arrows, identity
restoration and map navigation. Reviewer synopsis, diagrams, walkthrough,
QA gates and roadmap: docs/delivery/REVIEWER-HANDOFF.md.
Typecheck, 411/411 tests, widget build, remote-endpoint packaging and offline
map/school fixture replay passed (14/14 and 26/26 facts preserved).
No live searches, external paid calls, hosted visual validation, merge or
deployment. Redis code exists; live provisioning and restart remain pending.

### HL-047 — compact research and eligibility clarity (issue #106)
Hosted 0.2.107 owner screenshots: Redis reported active; 11→12→100 saved
source records; 88 eligible before schools/accessibility became mandatory,
then zero eligible with 88 in the verification group. This is not 88
recommendations. 0.2.108 adds distinct eligibility/preference-complete
counts, explicitly describes unconfirmed must-have candidates as not
recommended under “Worth a Closer Look”, shows import capacity, deduplicates attributed findings,
and bounds collapsed highlights while retaining dossier evidence.
Multi-residence totals now carry a warning, without altering whole-property
criteria semantics; the active card controls carousel height.
Offline synthetic 100-record regression and all 413 tests/typecheck/widget
build passed. No live discovery or hosted changes; visual check, Redis
restart/recovery and reviewer access still pending.

HL-047 visual polish: 20px gallery headings (18px narrow), semantic theme colors,
muted counts and explicit non-recommendation subtitle. No ranking changes.

### HL-048 — main-residence headline scope (issue #106)
Owner-hosted 0.2.108 screenshots demonstrate Redis recovery after deployment
and a same-version restart (same session, revision 11, 100 entries, 88
eligible); individual fact-by-fact equality was not audited. A subsequent
explicit main-residence refinement retained all 100 entries at revision 12
but produced zero eligible: ordinary listing headlines were excluded too.
0.2.109 permits attributable same-record single-home headline counts for a
main-residence requirement only when explicit scope/type supports a single
home, no combined/secondary-dwelling evidence or conflicting scope is
retained, and no direct main-residence count takes precedence. This is
source-reported fit, not independent verification of physical layout.
Unknown scope and apparent multi-residence totals remain unconfirmed. No
default whole-property behavior change, new search, or widget controls.

### HL-049 — release cleanup (issue #106)
Started from synchronized 0.2.109 develop/main. Remove compiler-confirmed
unused state, imports, local and type; combine duplicate imports; remove
redundant empty default cloning and research-highlight filtering whose
result was only used when no preview exists. Enforce unused-local/parameter
checks in TypeScript. Preserve ranking, UI output, source contracts and
storage. Clarify permitted external-provider handoff and comparative positioning;
no new live discovery or hosted changes.
TypeScript (including noUnused checks), 415/415 offline tests and widget build
passed. Test source-shape assertions updated to preserve the no-fictional-default
and shared-classifier invariants. No runtime deployment; 0.2.110 is optional
cleanup candidate, 0.2.109 remains verified live.

### HL-050 — clarify custom MCP discovery routing (issue #106)
Owner reported a successful fresh HomeLens custom-plugin connection (host
plugin version 1.0.0), but native search prose and an explicit runtime request
refusal citing connected-real-estate-tool instructions. Suspected ambiguity:
the generic prohibition included HomeLens itself. Scope restrictions to
third-party property apps across all five discovery contracts and four exposed
tool descriptions; explicitly identify HomeLens workspace and runtime tools
as part of the intended workflow. No changes to host permission checks,
supplier rights, ranking, persistence or schema. Version 0.2.111.
Typecheck, all 415 offline tests (including direct MCP runtime call and
routing-contract assertions) and widget build passed. Live custom-connector
invocation and independent reviewer access remain unverified.

### HL-051 — lightweight workspace state read (issue #106)
Owner verified initial custom MCP discovery on 0.2.111, but subsequent combined
and split preference/radius edits repeatedly failed retrieving the revision.
An independent hosted read recovered the original seven records from Redis;
backend read worked, large host response suspected but causal link unverified.
Added get_home_workspace_state, preserving detailed and widget reads. It carries
the exact editable criteria, session/revision, runtime/persistence, transaction
and canonical counts without property dossiers, report generation or duplicate
inventory. Route criteria-only changes to state read when current state is
uncertain, then apply revision-checked refine_home_workspace. Offline seven-record
regression confirms a multi-criterion radius/schools/accessibility edit preserves
all facts and stale writes fail. Serialized MCP response sizes: 1,070 vs 183,863
bytes (7 records); 2,044 vs 3,670,533 bytes (100 records). These are synthetic
fixtures and serialized response sizes, not measured model tokens or network
latency. 416/416 tests, typecheck and widget build passed. Candidate 0.2.112;
live custom-connector retest remains required.

### HL-052 — compact mutation acknowledgement and saved evidence gaps (issue #106)
Owner's 0.2.112 widget refresh showed the $1.7M cap and all six saved homes,
with the $1.75M listing failing the updated requirement, despite the host not
receiving a mutation acknowledgement. Criteria-only compact writes now return
the revision transition, exact criteria and canonical counts, not inventory
or a comparison report. Lost acknowledgements require read-back before retry.
No causal claim about host transport. Existing widget and full reads unchanged.
An explicit source-reported full-bath count supports a justified lower-bound
comparison only; do not infer an exact total or main-residence allocation.
Map viewing remains read-only. Explicit check_saved_home_distances reuses
bounded exact-address geocodes and commits attributed estimates separately
from listing evidence, re-evaluating existing radius criteria. No new listing
discovery, no criterion changes, no promotion of unmatched addresses or
city-center pins. User can check distances directly from Explore further.
Validation: 419/419 offline tests, TypeScript and widget build passed. Six-record
compact receipt 1,951 serialized bytes; lost-ack read-back, stale revision
rejection, full-bath lower bound/scope and cached exact-address checks covered.
0.2.113 candidate; no new hosted discovery or workspace mutation in validation.

### HL-053 — independent new-search context (issue #106)
Owner observed a new East Bay 2-bed/2-bath search inherit the prior chat's
$1.75M budget and garden preferences. New workspace creation already uses a
fresh UUID and supplied criteria only; the MCP contracts previously encouraged
ambiguous reuse of the active search. Clarify default, research, advanced and
supplier routing and tool schema descriptions: new chats and standalone
searches start fresh; only explicitly requested reuse may import another
chat's criteria, inventory or ID. Current-search continuations remain additive.
The server does not receive an authenticated chat identifier or raw user
prompt; it cannot independently identify memory-derived criteria submitted
by the host. Verify the host routing separately; do not claim enforced
cross-chat authorization or memory isolation from instruction changes alone.
Validation: 421/421 offline tests, TypeScript and widget build passed; regression
uses two independent MCP clients, creates distinct sessions, verifies no inherited
criteria, geography, inventory or favorites, edits second session and confirms
first unchanged. Explicit selected-session read still works. Contract assertions
cover all four search variants. Candidate 0.2.114; no live discovery or deployment.

HL-054 (0.2.115) adds compact listing previews, status badge normalization and bounded saved room review. Test new imports and host review on mobile after deployment.

HL-055 (0.2.116) covers explicit provider status and purchase price handoff. Host interpretation still needs live validation.


HL-058 (0.2.118 candidate, #122/#93/#38): unify source-reported availability with canonical mandatory criteria, normalize compatible composite status and property classifications, bounded canonical summary/read-back and import receipt, visible widget revision synchronization. Existing saved production revision confirmed read-only: four stored records, source-reported room counts present, zero eligible due to availability evaluation and compound badge/classification parsing. No records mutated or searches performed; no new tests. Owner review, existing local check/widget build and one live saved-workspace validation pending; checkout blocked by TLS certificate validation.

HL-059 (0.2.119 candidate, #93/#38): owner reported valid structured Oakland address and explicit single-family classification still unconfirmed after HL-058. Derive direct city/state criteria from attributed structured listing locality, normalize synonymous compound property-type criteria, remove misleading unresolved headline fallback, and use resolved area for value sorting. Preserve evidence and scope distinctions. No new searches or test files. Owner review, full existing checks and hosted validation pending.

## 2026-12-24 — HL-060
Release candidate 0.2.120: explicit listing-sale/rental banners, saved classification review, targeted user-triggered per-card and batch verification. No new unit tests per owner direction. Hosted acceptance remains required: Parker Ave explicit sale status, unknown detached/single-family distinction, user-triggered repair against existing saved workspace and same revisioned widget.

## 2026-12-24 — submission freeze
HL-060 #133 merged; release #134 merged to main as `441188af7b304fb6f3b77ebf94bdce871a1b52e0`. Main manifest verified at 0.2.120. Owner reported the latest release appears to work. Freeze feature development for today's submission; use only the existing release check, read-only hosted smoke and a small reviewer walkthrough. README and reviewer handoff are the delivery entry points. Hosted runtime read confirmed 0.2.120, exact release SHA and Redis persistence. Full 0.2.120 build/check, complete resource health smoke and independent reviewer access are not independently confirmed. Do not claim public listing approval.

## 2026-12-24 — Marin release blocker (0.2.121 candidate)
Read-only hosted dossier for the owner-reported Marin case confirmed one saved source record, status “Available” plus explicit same-snapshot asking price, retained entertaining-deck / water / sunset observations, and no qualitative assessments at revision 1. Map the exact Available status to generic active and use the existing same-snapshot transaction reconciliation; never infer a purchase from generic activity alone. Offer bounded qualitative review independently of unresolved availability, select relevant retained evidence for each criterion and do not require new discovery. Keep the user-facing verification message concise and route existing saved-property checks through the server contract. Sunset water views remain unknown unless the relation is established. The host may still fail to select HomeLens; do not retry discovery. No workspace writes or new search during diagnosis. No new test files. Candidate requires hosted validation before release.

Mobile resume follow-up (same HL-061 candidate): existing pagehide cleanup permanently stopped the revision interval and observer; restore them idempotently on pageshow/visible/focus, reannounce the current layout without discovery, avoid rereading same/older bootstrap when the same saved snapshot is already rendered, and preserve previously rendered same-session cards on transient reads. Host eviction of the entire iframe is outside widget control; explicit reopen recovers the saved workspace if retained. No new storage or polling while hidden. Actual iOS background/foreground acceptance remains required.
