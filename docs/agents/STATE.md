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
