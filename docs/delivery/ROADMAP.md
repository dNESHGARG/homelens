# HomeLens roadmap — decision-first, not another listing search

| Priority | Deliverable | Exit criterion |
| --- | --- | --- |
| P0 | Evidence ledger and deterministic decision assessment | Every material claim attributed; unknown, inference, direct contradiction and conflict handled in tests; coverage is transparent |
| P0 | Editable decision brief | Must/prefer/open, source phrasing, refinements and intentional relaxations; no silent scope changes |
| P0 | Explicit host discovery handoff | Source references and field observations intentionally passed to an Enhanced tool; absence of handoff never suggests ambient tool access |
| P0 | Actionable comparisons | Match vs unknown vs mismatch, target-specific verification actions, no hallucinated score or availability |
| P0 | ChatGPT baseline benchmark | 20 frozen tasks, comparable host/tool conditions and recorded claim precision/user effort; no unearned differentiation claims |
| P0 | Core + Enhanced parity | Core works without server; Enhanced reuses normative rules through typed use cases and MCP app; live host validation separate |
| P1 | Saved decisions | Consented search briefs, shortlist, rejection reason and snapshots subject to licensing/privacy |
| P1 | Optional enrichment | RentCast, ATTOM, Regrid or other authorized independent adapters, budget-gated, evidence gaps only |
| P1 | Practical living/finance | Verified commute, amenities, schools with caveats, housing costs and property-change monitoring when feasible |
| Later | Advanced market intelligence | Permissioned monitoring, richer comparisons and additional client support |

**Verified foundation:** RentCast returned one real property record on 2026-12-16; garages/history absent in that result, availability unknown. The synthetic suite passed 40/40 before this decision-intelligence branch. This is not a production dataset or a successful Enhanced host test.

No hosted CI, no automatic merge. Provider costs and imagery rights are enforced independently from Core. Custom Enhanced UI requires a separately connected MCP Apps endpoint.

## Revised differentiation-first execution order (2026-12-16)
**Gate A — Trustworthy search:** Correct transaction, statuses, provenance, pagination/coverage warnings, quota-aware fixture demos. Existing M1 still applies.
**Gate B — Decision loop (top priority):** Editable criteria + delta, per-property evidence matrix, ranking reasons, and 2–3 home shortlist comparison within ChatGPT. This is the minimum differentiated demo; a generic cards/map experience does not qualify.
**Gate C — Trade-off proof:** User-directed priority adjustment and bounded relaxation with before/after explanation. Demonstrate both buy and rent and zero-exact-match paths.
**Gate D — Living context:** Mortgage/rent recurring cost assumptions; verified transit/amenity enrichment only as data and time allow.
**Gate E — Head-to-head evaluation:** Fixed prompt suite against signed-out baseline ChatGPT; record screenshots/artifacts, data coverage and where HomeLens truly improves the decision.

Do not expand to schools/crime/sentiment scores, a standalone app, or additional providers before Gates A–C pass. Deadline trade-off: prioritize one compelling, evidence-rich end-to-end flow over many unverified features.

## Foundation refinement — data quality precedes fit scoring
Extend Gate A with:
1. Provider schema/units/status sanitization and failure reporting.
2. Distinct timestamps for fetching, source update and independent active verification.
3. Duplicate/conflict handling; quarantine invalid records and preserve material unknowns.
4. User-visible availability confidence, source attribution, freshness and provider-coverage notices.
5. Fixture-based quality metrics and regression tests.

Do not prioritize multi-provider aggregation until the initial single-provider trust contract is demonstrably correct. A one-record RentCast smoke test is connectivity evidence, not data-quality validation.


## 2026-12-16 pivot — host-native presentation and real-property benchmark

The live ChatGPT Desktop plugin was connected and all three MCP tools were invoked using fictional examples. However, generic ChatGPT produced its own useful dark-mode, interactive search controls while the HomeLens custom preview remained an oversized light-themed page. **Do not treat the existing custom widget or the three fixture tests as an end-to-end differentiated product.**

Reprioritize the next work:

1. **P0: Complete and preserve the current integration prototype.** Keep PR #24 in draft until tests pass; it is a UI experiment, not proof of a competitive advantage. Avoid further widget CSS polish without a distinct interaction need.
2. **P0: Real-property evidence handoff.** Demonstrate authorized sourced property candidates evaluated by deterministic HomeLens logic with property source, observation date, status uncertainty and verification steps. Never imply ChatGPT tool results are ambient MCP input.
3. **P0: Native-host first.** Prefer ordinary ChatGPT/Claude response UI for requirements, sourced results and maps. The HomeLens-specific widget should exist only for a measured gap in decision comparison or evidence inspection.
4. **P0: Head-to-head evaluation.** Run frozen identical tasks with comparable evidence against plain ChatGPT. Track unsupported claims, retained must-haves, unknowns, corrected assumptions, decision consistency and interaction burden. Do not announce a win without metrics.
5. **P1: Retention workflow after proof.** Saved decision briefs, evidence snapshots and changes over time subject to licensing and user consent; postpone standalone site and broad cosmetic themes.

Current boundary: fixture-based evaluation works inside ChatGPT; authorized live listing discovery, comparison of actual sourced homes, durable user memory, and independent photo verification remain unproven or unimplemented.


## HL-007 implementation — source-linked evidence handoff (in progress)

- New MCP tool `review_sourced_properties`: accepts 1–3 explicitly supplied property records with HTTPS source URLs, publisher, source record identifier, and observation timestamp, plus common typed criteria.
- Outputs deterministic assessment, criterion-level explanations, source ledger and optional comparison as structured content and readable text for host-native ChatGPT presentation. This tool intentionally has **no custom widget**.
- A source URL is a reference supplied by the host, **not proof the MCP server fetched or verified it**. No direct browser/ChatGPT tool access, paid provider request, independently inspected photos or verified active listing state is implied.
- Status: implementation plus tests committed on feature branch, not yet run or live-tested. PR review and host check required before merge.
- Next: run `npm run check`; use actual accessible source pages in ChatGPT, explicitly pass only observed facts, review hallucination/claim matching against those sources, and compare with an ordinary ChatGPT baseline under the same evidence.


## 2026-12-17 — Two-day release plan: complete the actual brief

**Time box:** Stop expanding scope. Ship one high-quality ChatGPT-native home discovery, sourced ranking and direct refinement journey. Product definition and P01/P02/P04 evidence are in `docs/product/DIFFERENTIATION.md` and `docs/product/SPEC.md`.

| Sequence | Action | Exit gate |
| --- | --- | --- |
| HL-010 (now) | Source-backed weighted ranking | New MCP tool ranks 1–12 supplied real properties; Must / Good to have / Not needed; deterministic order, evidence statuses, weight math, and regression tests. Source links retained. |
| HL-011 (next) | Shared interactive refinement | A ChatGPT widget or native control edits priority/weight and re-ranks the SAME observations immediately; criteria state is coherent between tool and UI. Include no invented listings. |
| HL-012 (next) | Discovery-to-ranking vertical slice | From an ordinary natural-language request, ChatGPT finds actual US homes and explicitly submits sourced records. Test P01 plus one different city and mark missing evidence honestly. Retain provider extension boundary, no unauthorized scraping. |
| HL-013 (final) | Interview quality and release | Validate `npm run check` / `npm run build:widget`; smoke-test tool in ChatGPT, benchmark P01/P02/P04 and record limitations; update concise README and reproducible demo. |

**Stop conditions:** No arbitrary fit scores or unverified listing status; no claims that the plugin fetches sources when it only processes host observations; no need for CI, expanded provider inventory, a database or another map engine to finish. Only one milestone is in progress at a time. Progress is measured by the host-level user experience, not lines of code or number of tickets.

**Implementation reality:** Ranking input is a deliberate host handoff. We still need to prove a discover → evaluate → edit → re-rank interaction works in ChatGPT. Quality tests and a static mockup alone do not satisfy the assignment.


## HL-011 — Conversational workspace and compact ranking UX (implementation branch)

- `start_home_workspace` accepts sourced properties and creates an opaque, versioned, process-local search session.
- `get_home_workspace` retrieves the current authoritative criteria and revision; `refine_home_workspace` atomically applies add / priority change / remove operations with stale-revision protection.
- New qualitative requirements (e.g. patio, garden orientation) remain explicitly **unknown** without attributed evidence; the resulting evidence gaps prioritize must-have questions. Source records are preserved across refinements.
- The ranking widget presents clear importance controls without numeric preference-weight inputs, keeps eligibility distinct from preference support, and makes evidence limitations visible on demand.
- ChatGPT should invoke `start_home_workspace` for a new source-backed interactive search, then read/refine that session for conversational follow-ups. Existing `rank_sourced_properties` remains a stateless tool for compatibility; it does not automatically establish a persistent session.
- **Host boundary:** A new tool call may generate a new widget in the ChatGPT transcript. Updating a previously rendered widget in place is not guaranteed by MCP Apps and must not be promised. Do not generate a standalone local HTML page.
- **Storage boundary:** The in-memory session does not survive MCP server restarts, expiry or a multi-process deployment. Production durability requires an explicit persistent store and access control.
- **Test gate before merging:** `npm run check && npm run build:widget`, then live ChatGPT test: start session -> garage mandatory -> living area preferred -> patio preferred -> patio mandatory -> west-facing garden preferred. Verify prior edits and immutable property provenance; inspect stale revision behavior. No additional source fetch is triggered solely by these edits.

## HL-012 — Budgeted evidence-gap investigation (next)

Select the highest-impact unknown must-have facts on otherwise promising properties, retrieve through permitted provider/host handoffs, cache evidence with provenance and cost ceilings, and recalculate the same session. No implicit access to ChatGPT browsing and no inference from missing source claims. Begin with patio evidence for the Oakland three-property scenario.

## 2026-12-17 — HL-011 swipeable property presentation refinement

- The HomeLens ranking widget now uses horizontally scrollable, snap-aligned property cards; the criteria editor remains accessible above them.
- Each card shows relevant known physical attributes, honest match/verification status, current market status **unknown** when not supplied, an explicit source link, and a compact expandable evidence section.
- Source-supported criteria are summarized once (count), while only contradicted/unknown/conflicting criteria receive detailed explanations. No repeated four-line list of already-known positive facts.
- An optional property photograph must be explicitly supplied via the source handoff with an HTTPS photo URL, HTTPS attribution source, nonempty attribution and `displayAuthorized: true`. Otherwise the card has a source-photo link and clearly labeled placeholder. **A link to a Redfin page is not permission to hotlink or copy its images.**
- **Remaining gate:** run local typecheck, tests and widget build, then validate horizontal scrolling and image fallback in ChatGPT on desktop/mobile. Populate photos only when an authorized provider or permitted media handoff is available (HL-012). Do not claim photos already exist in the current source records.


## HL-011 gallery accessibility — December 17
- Render previous/next controls with a visible `N of M` position indicator so horizontal scrolling is discoverable on desktop and mobile. The carousel remains swipeable and keyboard-focusable.
- Live conversational refinement sequence has been observed to preserve all required priorities through garage → area → patio → mandatory patio → west-facing garden. Historical source records remain unchanged; unresolved qualitative must-haves remain needs-verification.
- Photos shown by native ChatGPT are not automatically transferable into a HomeLens MCP iframe. ChatGPT's native presentation can use its own search/media capabilities, but our tool receives only source-record fields. HomeLens requires permitted photo URLs and accompanying attribution in its explicit handoff; otherwise display a source link. Source-content image URL alone is not a grant to redistribute or hotlink.
- **Validation gate:** `npm run check && npm run build:widget` then restart MCP / reconnect host and confirm arrows, scroll position, host sizing and persistence; separately test a legitimately authorized photo handoff. Actual photo discovery/enrichment remains in HL-012.


## HL-012 — Lossless Property Intelligence (P0, after HL-011 merge)

**Contract:** Every meaningful sourced property observation handed to HomeLens must be retained with identity, source, observation time, value and uncertainty, even if it is not relevant to the current eligibility calculation or visible in the first card. Rendering is progressive (prioritize, collapse, expand) but ingestion must not silently discard useful facts. Provider-independent storage supports future authorized sources without relying exclusively on ChatGPT discovery.

### Proven information-loss audit (native ChatGPT vs HL-011 sourced handoff)
| Discovered property field | HL-011 state | HL-012 required behavior |
|---|---|---|
| Address, rooms, area, garage count | retained | retain and cite |
| Asking price, currency, advertised rent | dropped | source-linked claim, observed date, price type, current-vs-historical meaning |
| Listing/market state (active, contingent, pending, sold, off-market, unknown) | collapsed to unknown | dated and sourced status; no inference that absent listing = off-market |
| Description, distinctiveness, patio/garden, renovation/condition issues | discarded unless used as view claim | preserve attributed descriptions and qualitative claims; don't confuse description with independently verified fact |
| Lot size, construction year, property type, parking vs enclosed garage | discarded | sourced extensible attributes; do not silently equate parking spaces with garage spaces |
| Neighborhood, schools, walkability, commute, surroundings | discarded | structured source-linked context without invented distances or scores |
| Coordinates, map location | not supplied | sourced coordinates only, no fabricated pins |
| Photos / attribution | optional explicitly authorized single photo; absent in current tests | authorized image metadata and alternative source links, rights-aware |
| Public contact / rental cost terms | absent | source-linked business contact and line-item rental cost details, no homeowner contact inference |
| Near matches and discovery candidates | limited to passed records | preserve rejected and close candidates as well; do not silently discard because ranking threshold failed |
| Source URLs and observation times | retained | keep field/claim-level provenance, source independence, conflicts and history |

### Acceptance criteria
1. A candidate with asking price, listing state, lot size, year built, a condition warning, feature highlights, neighborhood context and a dated source keeps ALL facts through ingestion, ranking, get/refine workspace and display in an expandable dossier.
2. A different source's contradictory observation is retained separately, not overwritten. Display conflicting/unknown clearly.
3. Source-less, non-HTTPS, oversized or malformed claims are rejected explicitly at the boundary, never silently dropped.
4. Primary card is user-first: current-status label (only if sourced), price where supplied, essential physical facts, personal requirements and top tradeoffs. Secondary details accessible, not repeated verbatim on every card.
5. Sort by must-have eligibility and then preference evidence. Expose supported vs unresolved vs contradicted optional criteria, not a single misleading match/confidence percentage; absent evidence is not zero quality.
6. Compare the same sourced packet in native ChatGPT and HomeLens and assert 100% of meaningful input observations remain queryable, 0 fabricated confirmations and 0 status inferred from missing listings.
7. Keep enrichment budgeted, authorized, cached and provenance-safe. Photo, map and public contact integrations are independently gated by provider rights and quality.

**Sequencing:** HL-012A lossless source handoff and dossier rendering + tests. HL-012B authorized media/map/market-state integration, automatic missing-must-have investigation and rental/contact enrichment. Neither layer may imply that a linked source has been independently verified by HomeLens.


### HL-012A field trial — 2026-12-17 (Oakland screenshot)
- **Observed:** 6031 Camden St and 5917 Balboa retain asking-price numeric claims and garage-type details in the HomeLens widget. This demonstrates partial dossier transfer, not full losslessness.
- **Still missing from HomeLens:** ChatGPT's comparison included asking price per sq ft; the widget now derives and labels this when asking price and living area are both reported. A near match at 4628 Fieldbrook Rd (57 sq ft short) was shown in ChatGPT text but omitted from the tool-supplied set. The tool instruction now explicitly requests all relevant candidates, but completeness cannot be guaranteed without measuring the discovery handoff.
- **Market-status discrepancy:** ChatGPT said both homes were for sale while the widget said unknown. No authoritative status claim was supplied as a `listingStatus` dossier observation. This is an ingestion/attribution gap, NOT justification to mark either home currently for sale. UI retains unknown until supported.
- **Preference scoring:** replaced a single percentage on cards with supported / unverified / contradicted counts. Unknown preferences should never look like a negative home-quality judgment.
- **Priority:** build a discovery manifest that tracks candidates discovered, candidates transmitted, candidates admitted, candidates declined and reasons, to detect omissions. Provider coverage and the 12-property cap still require handling; no 100% end-to-end losslessness claim until the manifest and same-source benchmark pass.
- **Test gate:** check TypeScript/build, exercise source-backed status and prices, and verify the near-match appears in the saved workspace if it was available during ChatGPT discovery. Do not count prose-only near matches as preserved.


### HL-012A discovery audit — implementation notes (2026-12-17)
- The versioned HomeLens handoff now accepts an **optional caller-reported `discoveryAudit.candidates` manifest** (up to 100), separate from the 12 transmitted source-backed property records. Each entry has original source identity, discovered field keys and omission reason when excluded.
- A structured, collapsible **Discovery trail & retained information** panel shows reported discovered, transmitted, retained and omitted counts, plus each candidate and discovered/retained/missing field names. The original manifest is retained through `refine_home_workspace`.
- **Transparency boundary:** If no manifest is supplied, display discovered and omitted as unknown; HomeLens only knows the number actually submitted. The audit does not prove independent search coverage, because the caller (ChatGPT) reports the inventory.
- **Status boundary:** A prose sentence like "listed for sale" does not confirm current availability. Such claims are explicitly labeled as source description (unverified) unless individually attributed as `dossier.claims[{key:"listingStatus",category:"market",source}]`. Treat discrepancy as missing status evidence rather than silently upgrading confidence.
- **Context boundary:** Important foundation work, guest suites, elevator and other features should be individual attributed claims rather than relying on an unstructured summary. Losslessness is measured against actually supplied data; missing handoff fields remain flagged.
- **Next release gate:** local `npm run check && npm run build:widget`, then test 7 discovered / 4 handed-off / 4 retained / 3 omitted with specific reasons and field differences; separately test absence of a manifest, and preserve audit across multiple refinements.


### HL-012A transaction-intent and rental economics regression (December 17)
- A user can choose **Buy, Rent, or Both**. With no explicit choice, initial intent is **Both**, never silently Buying. The versioned workspace carries `transactionIntent`, and changes to transaction intent are atomic `set-transaction` refinements preserving the sourced property records and the other search criteria.
- A mixed result set must retain both purchase and rental properties with explicit labels and separate counts. Do not conflate listing availability with physical match eligibility. A pending listing may physically match while transactional availability is pending.
- Distinguish `askingPrice` (purchase) from `monthlyRent` or `advertisedRent` (rent). Format monthly rent as `$/month`; a derived rent-per-area value must be explicitly labeled `$/sq ft/month`, NEVER purchase `$/sq ft`. Unreported mandatory fees prevent an asserted all-in budget match.
- Discovery audits are caller reported; incomplete records show unknown totals rather than asserting 100% search completeness. Combined buy/rent search is not restricted to active listings, and unconfirmed status remains unknown.
- User-facing widget displays Both/Buy/Rent and category counts, while property cards distinguish purchase and rental candidates. Follow-up search expansion is still HL-012B; toggling transaction intent preserves candidates rather than making unsupported claims of new discovery.
- **Validation gate:** `npm run check && npm run build:widget`; start a mixed Oakland search, inspect a $9,995/month rental and a $699,000 sale candidate, then switch Both→Rent→Both and verify revision, all sourced records, correct units and preserved criteria. Ensure no false purchase-price-per-sq-ft label for rentals.


### HL-012A closeout: prioritized galleries without loss (December 17)
- The discovery audit and entire sourced dossier remain unchanged when filtering the main gallery.
- Main gallery defaults to source-supported physical matches, with switches for Needs evidence, Falls short, and All candidates. Retains every candidate, even if below the threshold, instead of forcing a 12-card horizontal scan.
- A new source handoff resets the visible gallery to Physical matches rather than preserving a prior session's scroll/category state.
- Each property card leads with purchase/rental classification, attributed asking price or monthly rent, reported market status, essential physical attributes and top relevant context. Full sourced description and claims are accessible under Evidence & source.
- A single property may contain both a sourced asking price and a sourced monthly rent. Keep both; never divide monthly rent as a purchase price or present a derived monthly cost as all-in without mandatory fees.
- The workspace distinguishes physical eligibility from listing status. Pending, sold and off-market information must not be silently treated as a failure of physical requirements, nor as confirmed availability.
- Caution: source handoff remains limited to 12 candidate records; larger inventories need a future paginated repository and explicit transferred/omitted handling. This is not a claim of exhaustive market coverage.
- Release smoke: verify 12 candidate packet with multiple fails and needs-evidence homes, carousel initially shows physical matches, All exposes the full 12, discovery audit still shows all, price labels correct for sale/rent, and Both→Rent→Both preserves full dossier.


### HL-012B.1 — Bounded automatic evidence investigations (Dec 17, 2026)
**What ships in this first incremental PR**
- A deterministic `investigationPlan` with at most **three** missing or conflicting criteria across viable candidates, with required criteria ahead of preferences. Known physical mismatches are never prioritized for expensive follow-up evidence searches.
- On workspace creation/read/refinement, the model-facing MCP response provides precise, source-focused investigation tasks. HomeLens itself does not claim to browse the web; the host can decide to search authorized public sources using its own capabilities.
- `refine_home_workspace` now supports `attach-evidence` (HTTPS, source identity, observedAt, qualifier; no mutation of original property facts), plus `record-investigation-attempt` (`not-found` or `source-inaccessible`) to avoid wasteful duplicate research. Session revisions remain atomic and stale writes rejected.
- The separate investigation ledger and collapsible widget section expose attempted, collected, and remaining uncertainties. An attributed descriptive claim remains source-reported and is **not** automatically upgraded to verified patio/view/garage existence.
- Hard limits: three proposed investigations per workspace read, 100 recorded inconclusive attempts, 80 dossier claims per property, six-hour in-process session TTL, no tool-level network calls.
- **Required manual gate:** `npm run check && npm run build:widget`, restart the MCP server and tunnel, start a search with a must-have patio whose evidence is unknown, verify that 1–3 focused investigation suggestions are generated; attach one sourced claim and one `not-found` outcome, confirm unchanged physical eligibility and all source records, version increment, no duplicate attempts. Observe whether ChatGPT actually follows the suggestion with authorized public search; if not, this is a host integration limitation to be addressed in a later iteration.
- **Not shipped yet:** independent property/provider scraping, rights-cleared automatic photographs, geocoded maps, automated contact acquisition, full rental fee calculator, confidence-graded qualitative evaluation or comprehensive discovery beyond 12 candidate records. Those remain follow-up HL-012B slices.


### HL-012B.1 real ChatGPT smoke findings (Dec 17, Oakland; PR #32)
- In a Both/Buy/Rent search with mandatory patio and 2-car garage preferred, the host created a new workspace with four source-linked properties. HomeLens correctly showed three physical candidates needing verification and one known mismatch; ChatGPT prose nevertheless said "three listing-supported matches" and depicted patio as a confirmed requirement. Presentation MUST distinguish a provider listing's patio claim from verified physical fit.
- Four patio observations appeared in the investigation ledger while **zero investigations were suggested**, despite three viable candidate patio requirements still being unknown. Root cause: plan filtering skipped all source-reported qualitative claims even when the evaluator classified them as unknown. Fixed: only suppress after a recorded inconclusive attempt or actual resolved criterion, not after a source description is handed off.
- Widget evidence heading "source reports" was too easy to mistake for independently performed investigations; renamed to "source claims retained" and explicitly attributed to uninspected sources.
- Price displayed a large "(currency unspecified)" suffix because the upstream handoff omitted `units:USD`. Keep the raw number honestly but move the missing currency warning to secondary text; do not infer USD.
- The host unnecessarily asked Buy/Rent/Both and requested a session ID even though the workspace defaults to Both and IDs are integration metadata. Add explicit MCP usage guidance not to interrupt ordinary search with either question.
- The discovery trail says overall discovery totals unknown when ChatGPT fails to supply a candidate manifest: correct and should remain visible until proper handoff, not invented 100% coverage.
- **Retest gate:** Same prompt should produce 3 viable patio investigations even with prior source-reported descriptions (unless recorded as already attempted), must keep physical eligibility as needs-verification rather than silently confirmed, show 4 source claims separately from actual research attempts, never ask users for technical session IDs, and preserve any 3.5-vs-4-bath source discrepancy without claiming a resolved count.


### HL-012B.1 Oakland retest 16:07 PST — investigation and transfer integrity
- **Pass (visual):** Buy/Rent/Both shows Both. Four sourced candidates are retained, with 3 marked Needs evidence and 1 Falls short. Original price formatting is restored. Investigation panel reports **3 suggestions, 4 source claims retained, 0 inconclusive checks**, consistent with distinct unresolved patio claims.
- **Outstanding handoff loss:** ChatGPT reported discovering 18 candidates but supplied only 4 full records (14 omitted). Some `omittedReason` values say simply Sold or Off market. Such statuses are not valid exclusion criteria for HomeLens; caller instructions now explicitly prohibit filtering them out solely on listing status and require real transfer-limit / missing-fact reasons. The audit remains honest, not proof of losslessness.
- **Outstanding real-world contradiction:** 6192 Old Quarry Loop was reported by Zillow at 2,300 sq ft and by another historical source at 1,628 sq ft. Existing canonical numeric area looked at only the primary value, making its unresolved conflict invisible to eligibility. New logic detects separately attributed numeric dossier claims (category physical, `squareFeet`), preserves both, marks the area criterion **conflicting**, and keeps a candidate under Needs evidence rather than falsely confirmed.
- **Strict scope:** this works when ChatGPT transmits both observations as typed source-attributed numeric claims. Free-text-only contradictions remain a known handoff gap; do not invent structured values or infer them from prose without real source references.
- **Acceptance gate:** repeat same Oakland patio search with Buy/Rent intent Both. Include source-attributed numeric living-area conflict on one rental and source-attributed off-market homes. Verify all candidate records transfer up to 12, status does not screen out physically matching homes, 6192 remains needs-evidence due to explicit area conflict, 3 viable patio investigations remain suggested, and partial source/fee claims stay uncertain. Run `npm run check && npm run build:widget` locally.


### HL-012B.1 second live retest (16:22 PST) — discovery retention, source container audit
- Visual improvements: reported discoveries 25, 11 full records retained, 14 omitted; 8 need evidence, 3 fall short, no falsely confirmed patio matches. The host reported three priority source investigations, while the ledger showed three pending suggestions, ten retained source-claim entries and one inconclusive attempt at end of run. These are distinct counts; do not confuse a submitted source claim with an independently verified finding.
- **Audit false positives:** retained records had valid `source` and sometimes `dossier` containers, yet `discoveredFields` named those raw container keys and the audit computed `missingFields` only from flattened attributes and claim keys. Fixed by recognizing `source` and `dossier` as preserved containers in field accounting, with separate regression cases proving genuinely missing dossiers remain flagged.
- **Narrative-to-widget mismatch:** prose highlighted a single purchase and rental favorite whereas widget had 11 sourced candidates. This is acceptable prioritization ONLY if all 11 remain accessible via gallery and discovery audit; user-facing narrative should identify it as a shortlist, not complete comparison.
- **Unknown transaction counts:** six full records lack a structured listing status or asking/rental price claim, so classification remains unknown; this is not proof they're off-market or unusable. Better handoff coverage and source-enriched market status remain follow-up work.
- **Handoff loss remains real:** 14 of the 25 caller-reported discoveries were omitted from the 11-record workspace. Since the maximum is 12, at most one additional fully sourced candidate could fit without larger/paginated storage. Audit identifies omission but does not solve it. Prioritize a paginated or append-only candidate repository as a subsequent scope.
- The updated card label renders `Asking price` instead of exposing the internal `askingPrice` key; underlying claim stays unchanged.
- **Validation gate:** rerun local typecheck/test/widget build, restart MCP/tunnel, then inspect a retained record with a source+dossier: both must count as transferred; ensure any genuinely absent claim is still flagged. Do not merge until local validation.

### HL-012B.1 evidence panel usability correction (Dec 17, 16:33 PST)
- Evidence investigation panel previously showed identical host-facing search instructions for each candidate ("use authorized public sources", "cite HTTPS"), which are internal instructions and made the customer UI look speculative. This is not acceptable presentation of a trustworthy home-search result.
- User-facing panel is now **Evidence to verify**, with a compact list of property/criterion and simple status: "Listing mentions this; corroboration needed" or "No supporting evidence established". No tool instructions are rendered.
- Source-claim details and inconclusive research attempts stay in a secondary expandable **Sources and checks** area. The MCP output still contains the bounded detailed search instructions for the host; this is a presentation-only change and no original evidence is discarded.
- Distinguish source claims from actions performed: a queued suggestion must never be displayed as completed investigation. Audit visibility remains available for developer testing but may later move to a compact optional diagnostics view.
- Validation: check compact evidence panel after starting patio-required search with several unresolved homes; ensure no repeated internal research commands in UI, links work, sources remain accessible, and `npm run check && npm run build:widget` passes locally.


### HL-012B.1 Oakland price-history regression (December 17, ~16:39 PST)
- ChatGPT supplied 12 of 14 discovered Oakland property records. Canonical grouping is 10 Needs evidence and 2 Falls short; 0 confirmed physical matches, consistent with mandatory patio requiring verification. The user-facing evidence section is now compact.
- At 4363 Short Hill Rd, the same property card displayed two large headline asking prices ($2,488,000 with a September label and $2,413,360 with a November 23 label). These may be distinct historical listing snapshots; neither should be asserted as the live asking price without a dated source observation.
- UI now groups all price claims by purchase vs monthly rental, preserves the full set under expandable historical observations, and displays the most recently **observed** dated claim as a *reported* price (not confirmed current). When multiple different amounts have the same observation timestamp, the widget explicitly shows "Conflicting reported asking prices" with both amounts and labels in the expandable history; it does not arbitrarily choose one or compute a misleading price-per-sq-ft figure.
- Keep source time semantics clear: the observedAt timestamp represents when the host accessed the source, not necessarily the effective listing-change date embedded in its prose. History is source-observation history, not independently verified market-price history.
- Release gate: rerun `npm run check && npm run build:widget` locally, start Oakland search; confirm that card has at most one primary price summary per transaction, both September and November amounts remain in source history, conflicting equal-time prices are not silently resolved, and old price-per-square-foot is not shown when the snapshot conflicts.


### HL-012B.1 decision-grade evidence and finance (December 17, 2026)
- **Corroboration without claiming verification:** `sourceCorroboration` counts retained source reports, distinct publishers and distinct source URLs for each unresolved criterion. Multiple publishers can share a syndicated MLS feed, so this is a **multiple-publisher report**, not independent physical verification. Canonical evidence/eligibility stays unchanged; mandatory qualitative patio continues as Needs verification.
- **Material financial details:** property cards now visibly distinguish attributed **Recurring** costs (HOA/association, utilities, parking and other identified periodic fees) from **Upfront / one-time** costs (deposits, application and move-in fees). Every displayed fee links to its source. The comprehensive original dossier still retains all source claims. A rental with missing fee information explicitly says its total cost has not been established; never treat unknown fees as zero.
- **Discovery coverage:** known complete caller-supplied inventories show discovered/transmitted/retained/omitted totals, while missing manifests continue to show discovery totals **unknown** rather than invented. The 12 full-property handoff limit is unchanged and is an explicit follow-up for a candidate repository/pagination.
- **Host presentation:** MCP tool description instructs ChatGPT to provide concise decision insights and materially important risks; do not restate the canonical widget's complete criteria, tables and audit in the scrollable response. Host behavior requires live verification; no guarantee it always follows tool description.
- **Acceptance tests added:** distinct-publisher corroboration never upgrades physical eligibility, multiple URLs from one publisher do not fake multiple publishers. Run `npm run check && npm run build:widget`, then exercise Bayview's reported monthly HOA, rental upfront/recurring source claims, patio source-count display, missing discovery inventory and short narrative.


### HL-012B final UX acceptance patch — unspecified transaction intent (Dec 17)
- Live smoke showed Buy selected in an otherwise unspecified search. Tool description alone did not reliably prevent host inference.
- `start_home_workspace` and deterministic ranking now force `transactionIntent:"both"` when the handoff does not explicitly mark `transactionIntentConfirmedByUser:true`. Explicit Buy/Rent selection is respected. A later in-widget `set-transaction` always records explicit intent and survives subsequent refinements.
- The widget now links individual publisher names directly beside source-report corroboration, so users can inspect which two reports allegedly support a patio claim. Multiple publishers do not establish physical independence.
- Follow-up smoke: unspecified buy/rent must default to Both. Explicit 'buy only' or 'rent only' must retain the selected mode. Changing to Rent in the widget then changing a criterion must not bounce back to Both. Check one qualifying candidate with a sourced HOA cost and one rental with a sourced deposit; neither fee should be fabricated, and all costs must link to claims.
- Re-run `npm run check && npm run build:widget` for the latest commit. Earlier green local runs do not cover these new commits.


### HL-013 — Lossless Decision Experience (implementation in progress)
- Branch `feature/HL-013-lossless-decision-experience` created from latest `develop` after merged PR #32. Tracking issue #33.
- First increment creates a separate `sourceReportedOpportunity` signal based only on attributed market-status observations and their observation age; it does **not** change physical requirement eligibility or pretend to know real-time market availability. Stable ranking: physical eligibility, supported preferences, source-reported opportunity rank, stable source identity. Sold/pending/off-market and contradicted records are retained and accessible.
- Widget presents a brief top-two decision summary with sourced availability caveats and a price-difference comparison **only when both homes have a single compatible, non-conflicting asking-price claim in the same reported currency**. Price comparison is never treated as a definitive current market quote.
- Property cards show attributed sale/rental/pending/sold/off-market/unknown opportunity labels and a source link, alongside the full existing dossier. The complete discovery trail is collapsed by default; the headline continues to show handoff coverage. No information is discarded.
- Regression tests cover: sourced sale vs sold opportunity ordering within equal physical fit; physical requirement outranks listing opportunity; contradictory statuses stay unresolved; source freshness tie-break.
- Follow-up within HL-013: richer comparison of conditions, lot size and fees; test fee-bearing Oakland property and rental with both recurring and upfront charges, and a dedicated no-loss field inventory. ChatGPT host may still duplicate widget narrative; improve tools/description but do not claim total host control.
- Developer validation required: `npm run check && npm run build:widget`, inspect widget in ChatGPT with source-backed Oakland test, verify required evidence isn't upgraded and omitted records remain accessible. Do not merge until validation.


### HL-013 — semantic status UI increment (Dec 17, 2026)
- Introduced restrained, accessible source-aware semantic colors: **supported** (green), **unverified** (amber), **known mismatch** (red), **conflicting evidence** (purple), **source-reported opportunity** (blue), all alongside readable text labels. Themes use ChatGPT host typography/surface/link variables with dark/light fallbacks. Color never substitutes for explicit words or source links.
- Property cards show a requirement-by-requirement, color-coded evidence strip and a left status accent. The status chips intentionally mark listing-reported patios as **Unverified**, not green-supported. Sourced market opportunity remains visually separate from physical fit, with sold/pending/off-market subdued.
- The At a glance summary now displays source-reported physical specifications, supported/unresolved/contradicted must-have counts, patio publisher counts and unconfirmed market opportunity. It keeps the original detailed property dossier accessible.
- Additional asking-price observations are labeled as historical **only if explicitly qualified historical**; differing amounts at distinct observation times are described as differing reports, *not* assumed to be a verified price history. The details preserve every value and qualifier.
- Updated host tool description to avoid misleading green-check marks or 'confirmed' wording for solely listing-reported mandatory features. Host compliance is not enforceable from MCP.
- Validation gate: `npm run check && npm run build:widget`; exercise light/dark mode, 12-property results, patio verified/unknown/conflicting states, sold/off-market listing statuses, price variation, recurring costs, phone-width layout and discoverability of every source claim. Draft PR #34 remains open until smoke passes.


### HL-013 compact property-card refinement
- Property cards now show compact counts for **supported**, **needs verification**, **conflicting** and **known mismatch** mandatory requirements, rather than a vertically stacked chip per criterion. The patio, if unresolved, still gets one concise source-report count and an explicit physical-verification caveat. All supported and unresolved requirement explanations remain accessible under **Evidence & source**.
- The first card heading is the clickable property address; the attributed market-status label follows it, preserving separate **source-reported** and **live-availability-unverified** meanings.
- Opportunity classification accepts attributed generic `listingStatus`/market-status claims under `market` or `other` categories. Generic "Active" remains `active-reported` with sale-vs-rent type unknown; generic "Sold July 2024" remains `sold`. Never convert either to a verified current listing; the overall availability limitation remains unknown.
- Additional regression covers active-versus-sold report preservation with type and availability caveats. Perform `npm run check && npm run build:widget` and UI smoke before merging PR #34. No live local checks have yet been run for this follow-up.


### HL-013 — progressive disclosure is not a research restriction
- The HomeLens ranking view now starts with a concise decision brief, ranked property cards and immediate evidence caveats. Editable search requirements and the provenance/search-coverage explanation have native expandable `<details>` sections. Existing per-property **Evidence & source**, investigation checks and discovery trail remain expandable.
- Expand/Collapse reads already attached workspace content; it is **not** a prohibition on making new network calls. The ChatGPT host is still instructed to perform additional authorized public source lookups to resolve unknown or financially material attributes when useful and attach attributed evidence back to the existing HomeLens workspace.
- Avoid a second report-style narrative enumerating the same saved requirements, property rows and evidence details below the widget. The ChatGPT host ultimately controls its own message length, so this remains a host-level integration limit, not an enforced UI contract.
- Test: open and close requirements and provenance in the widget with no criteria loss; edit a requirement while expanded; verify source investigation still works via `refine_home_workspace` and all prior claims remain present; run `npm run check && npm run build:widget`.


### HL-013 — natural-language onboarding and intent-driven transaction view
- A typical user prompt can be just **"Find 3-bedroom homes in Oakland"**, **"Find rentals in Berkeley"**, or **"Find a house with a patio"**. HomeLens does not require users to request evidence checks, citation collection, lossless persistence or technical session management. These are implicit tool behaviors. The ChatGPT host must still make authorized searches; the MCP server itself cannot browse.
- For generic homes, initial segmented view is **Buy**. Explicit rental requests use **Rent**, and explicit "rent or buy"/"either" use **Both**. Mark explicitly chosen transaction intents; leave inferred default unconfirmed. Users can change modes at any point.
- **Filter, never delete:** the active view uses existing source-reported sale/rental status and keeps source-unknown homes visible with a caveat. All handed-off property records, evidence and source links remain in canonical workspace data when the segmented selection changes.
- Added regression coverage for the Buy default, explicit Buy/Rent/Both, persistent transaction changes across criteria refinements and unchanged retained records. Test using very simple, non-technical user prompts; ensure a request for rentals is not routed into a Buy-only view.
- Future improvement: if a user's request explicitly includes **rent and buy** with no preferred transaction, preserve Both; if intent is ambiguous from e.g. "a home to live in", start Buy with a visible easy toggle rather than asking a blocking question.


### HL-013 — legacy preview routing and cached skill (Dec 17)
- A real user test rendered **No live source / No properties loaded** with the editable criteria split-view. This is the output of the historical `preview_home_search` tool and does **not** establish a source-backed HomeLens search. The user invoked a HomeLens-enhanced prompt but the host selected the old preview.
- Removed `preview_home_search` from live MCP tool registration. `buildSearchPreview` remains available as local/test implementation but cannot be selected as the response to a real search from MCP. The sourced `start_home_workspace` is the primary search entrypoint.
- Found a cached local skill read at `~/.codex/plugins/cache/homelens-local/homelens/0.1.0/skills/home-search/SKILL.md`. This indicates Codex read plugin instructions, **not** that HomeLens searched property sources. The cached file derives from `plugins/homelens/skills/home-search/SKILL.md` and may be older than the repo.
- Updated the bundled skill to prefer sourced Enhanced workspace when connected, not the preview; clarified off-market/sold records are retained and users need only basic prompts. Bumped packaged plugin manifest version to `0.1.1` for future installs; the local 0.1.0 cache is **not automatically refreshed** by a GitHub commit, and existing installations may require reconnect/update through the plugin manager. Do not edit the cache by hand without a supported install workflow.
- Smoke gates: refresh MCP tool registry after restarting the updated server; verify `preview_home_search` is absent and `start_home_workspace` is present. Verify cached skill version actually in use, not merely repo manifest version. Use a basic request ("Find 3-bedroom homes in Oakland") and require sourced candidate cards, a cited source trail, and honest no-results behavior when authorized discovery fails. `npm run check && npm run build:widget` still required.


### HL-013 — routing regression root cause and completed cleanup
- Root cause was **parallel generations of HomeLens**: legacy `preview_home_search` stayed registered beside `start_home_workspace`, so the host could select criteria-only output rather than sourced results. Our earlier tests tested the old preview as an expected feature instead of asserting the product routing invariant.
- Cleanup removes the obsolete tool registration, preview input schemas/handler from the production server, the widget's dead `preview_home_search` button invocation, preview-only response rendering, and corresponding obsolete empty-state copy. The widget does not show a legacy empty editor while waiting for the MCP result.
- Replacement tests assert that server, widget and HTML never reference the legacy preview route, that the primary sourced tools remain registered, and that a sourced ranking drives the widget. These are **static integration contracts**, not proof of which tool a particular ChatGPT conversation chooses.
- Updated README and bundled skill with the actual HomeLens product entrypoint. Core-only skill and Enhanced MCP remain distinct: the skills-only package has no direct access to sourced MCP results without a connected server, and installed cached skill versions may be stale.
- Follow-up gates: run `npm run check && npm run build:widget`, inspect runtime `tools/list` to ensure `preview_home_search` is absent, test a simple user prompt, verify that the host actually hands `start_home_workspace` sourced records, and that the UI shows ranked cards rather than an empty preview. Explicitly test a chat with no accessible source to ensure the response is an honest no-results explanation, not a fake property inventory.
- Remaining later cleanup: consider unifying the multi-purpose widget's static editor/legacy decision/comparison rendering into separate explicit states or entrypoints after the current PR is validated. Do not remove working evidence and comparison capabilities under an unrelated cleanup.


### HL-013 — no technical preamble / source-backed workflow (December 17, 2026)
- Real-user observation: the host exposed its `cat ~/.codex/plugins/cache/homelens-local/homelens/0.1.0/skills/home-search/SKILL.md` action, then narrated `HomeLens Enhanced can compare listings but can't fetch them directly. I'll check public listings...`. This is a host workflow disclosure, not an actual property lookup. The expected HomeLens experience is **host searches authorized sources → handoff of sourced records → HomeLens evidence-preserving workspace**.
- The instruction file is read as part of Codex plugin initialization. The **tool-activity row is controlled by the host** and cannot be suppressed by the MCP server or this repository. We can—and must—prevent unnecessary technical preamble in our skill and MCP tool description. Do not falsely claim that a plugin update hides host activity logs.
- Updated onboarding skill to make searches immediate, avoiding host-to-MCP explanations, and updated the default `start_home_workspace` metadata. If source discovery truly fails, describe the unavailable *results*, not general SDK limitations.
- Plugin version now `0.1.2` for changed onboarding instructions. A previously installed cached `0.1.0` is not automatically replaced by a GitHub update; use the supported plugin update/reinstall workflow and verify the active cached version. Restarting the MCP server / refreshing tools alone does not update the Codex skill cache.
- Static regression test asserts routing and no-technical-preamble instruction contract. Still require `npm run check && npm run build:widget` and an end-to-end basic-prompt test to verify the actual host response. Keep PR #34 draft until those pass.


### HL-013 — user-first filter priority and progressive research presentation (December 17)
- Search requirements are the first section within sourced search results, **open by default**, and users can collapse/re-expand them. Disclosure state persists through local widget rerenders; it does not change saved requirements.
- For five or fewer filters, the criteria editor is a horizontally scrollable row of independent compact cells. Each cell retains the source criterion label and Must/Good-to-have/Not-needed selection, with keyboard scroll/focus intact. More than five filters retain the vertical layout.
- Replaces three adjacent technical panels with one collapsed-by-default **Research & sources** disclosure. Its summary gives concise priority-check, saved-home and incomplete-coverage counts; expanded content retains all original evidence checks, source-linked investigation history, full discovery audit, and evidence-policy details. No facts are deleted and expanding does not inhibit future source lookups.
- Relabels user-facing sections as **What still needs checking**, **Homes found & saved**, and **How reliable is this information?** Unknowns stay explicitly unknown; discovery totals are not inferred when absent. Regression guards verify ordering and preservation of the nested sections.
- Run `npm run check && npm run build:widget` locally and inspect compact rail overflow at desktop/mobile widths, requirements edit rerender behavior, collapse persistence, and all source/evidence disclosures before merging PR #34.


### HL-013 — compact filter and research hub visual polish (Dec 17, 2026)
- Real smoke screenshots exposed clipped filter labels, inconsistent selector position and excessive card padding in the 5-filter horizontal strip. Changed filter rail cards to uniform minimum heights, a dedicated stacked title/control layout, full-width dropdowns, more consistent 10–14 px insets and a touch-friendly mobile width. Kept horizontal overflow and swipe support to preserve every filter.
- Replaced the technical top-level `Research & sources · 5 to check · 5 saved · coverage incomplete` line with **More about these homes** and a short purpose subtitle. Compact badges distinguish saved homes, open checks, and incomplete discovery. The expanded area still holds all original evidence checks, source observations, discovery audit and evidence policy; no data or authorized investigation is discarded.
- Improved no-discovery-inventory wording: homes remain saved, and coverage beyond the handed-off results is unknown. No false claims about completeness.
- Added UI contract regression assertions for compact control spacing and research disclosure structure. Run `npm run check && npm run build:widget` and screenshot full-width and compact host widths to verify no clipped controls or labels before merging PR #34.

### HL-013 screenshot audit: filter sizing, financial claims, feature attribution
- In the Dec 17 live screenshots the horizontal filter cards expanded to a huge height. Removed stretch in the compact rail and set explicit top alignment and intrinsic heights for both filter cards and their form controls. Test across full-width and embedded viewport sizes.
- `Has HOA: false` had been categorized as a recurring financial expense. Cost cards now accept actual sourced monetary observations, not boolean feature/presence flags. The flag remains in the complete property evidence ledger, and no HOA cost is inferred from a false flag.
- The research section said there was no supporting patio report although cards contained listing-reported patios. Evidence investigation now checks attached dossier reports as well as investigation ledger/corroboration; it consistently distinguishes a listing statement from independent verification and does not count a false/negative claim as evidence of presence. The top-two summary and card copy also fall back to listing reports rather than falsely claiming none.
- Research summary now says how many **homes** need verification, not the number of unresolved criterion checks; the expanded checks still show the complete criterion count.
- Added static UI regression coverage for sizing, source attribution, boolean fee exclusion and check count distinction. Run `npm run check && npm run build:widget` and conduct another real ChatGPT smoke before merging. Source-related correctness requires real record verification; current screenshots are UI evidence, not proof of property facts.



### P0 release gate — data, photos, interactive map and deeper verification (Dec 17, 2026)

User-approved priority: the interview product must be materially more useful than ordinary ChatGPT. Photos, map and deeper verification are P0 rather than optional post-demo enhancements; do not expand this draft into a multi-provider mega-PR. Finish HL-013 stabilization, then deliver focused linked increments in dependency order: real-property data/identity and source validation, photo handoff/display, linked geographic map, deeper evidence workflow, and paired live comparative acceptance. Data/media/map authorization must be established, and fallback is not acceptance of a photograph-rich/map-based demo. See the updated product specification.

HL-013 stabilization increment: separate asking/base-rent observations from HOA, sold prices and other monetary observations; do not promote a generic price-category claim. Scope research record matching by publisher, source record and criterion. Replace the repetitive More about these homes panel with Research & next steps: all unresolved mandatory checks, attributed findings and next actions; top-three investigation scheduling is not the coverage limit. Retain complete evidence and the discovery audit. Local validation: npm run check (141/141 tests plus TypeScript) and npm run build:widget passed; real-host verification remains required. Three obsolete test expectations were corrected (criteria variable rename and two schema-default qualifier expectations).


### HL-013 — focused follow-ups must not recreate the search (Dec 17, 2026)

Codex live Test 1 exposed a full duplicate widget for a cost-only follow-up. The second widget showed two newly supplied cost observations but repeated the entire property/search UI. The initial textual answer also included an asking price absent from the card, and described sold candidates without an accompanying complete inventory. These are separate handoff gaps: reinforce canonical askingPrice and complete inventory instructions; actual data coverage/price transfer still requires live validation.

- Separate get/refine (ordinary non-widget tools) from explicit show_home_workspace (widget rendering). New evidence and revisions use the existing session, not a new search. Cost/feature questions should produce only the requested findings.
- Add Refresh saved results to the existing widget for on-demand read of the newest revision; old embedded messages are snapshots and may not receive unsolicited cross-message changes. Stale writes retain the saved workspace.
- Bump Core plugin to 0.1.3 for updated host instructions; refresh MCP tools and reinstall/update the local Core plugin if Codex is using cached instructions.
- Integration test uses an actual in-memory MCP server/client to check tool metadata, attach source-backed HOA evidence, preserve criteria/inventory, then explicitly show the same new revision. Live Codex behavior remains unverified.

### HL-013 — numeric refinement and widget recreation regression

Live consecutive-prompt retest: the cost-only and focused comparison answers no longer visibly remounted the widget. Changing a garage preference and minimum bathroom count together, and restoring original requirements, still invoked the initial-search tool. The screenshot does not expose session IDs; treat this as a new-workspace risk, not proof that a session survived. The explicit all-discoveries request invoked show, but only five records were retained while the host reconstructed 45 addresses separately.

- Add atomic `set-numeric-threshold` and `restore-original-criteria` operations; preserve the initial criteria snapshot, attached evidence and investigation history. Existing widgets can read the latest revision using Refresh saved results.
- Tighten host instructions: initial search only for a new search; do not render a new widget for criteria changes, restore, inventory questions or focused follow-ups. Explicitly opening a widget remains possible. Host compliance must be checked live.
- Bump Core plugin 0.1.4 to refresh cached tool-routing instructions. Regression tests cover same-ID revisions, threshold reclassification, restoration and atomic failure. Full host/tool validation remains necessary.
- Larger cumulative inventory, discovery ledger append and repeatable exclusion reasons remain HL-014 (#35), not solved by the numeric fix.

- HL-014 (#35), first increment: cumulative discovery append (12 full records per batch, 100 total source identities including metadata), promotion and reranking across criterion restore. Full test execution, live host validation, and scalable/paginated inventory presentation remain gates; HL-015 (#36) owns adaptive inline cards.


### HL-015 (#36) — criterion-level card checklist increment
Replace aggregate criterion counts on ranked property cards with individually named, read-only must-have and preference checks, ordered consistently across homes. Each status has an icon, color and text; preserve patio reporting caveats and expandable evidence. Ranking, inventory, revision and tool routing remain unchanged. Local check/build passed; owner reported HL-015 acceptance and approved PR #39, merged into develop. Adaptive inline projections remain a separate increment.

### HL-017 (#42) — historical product feedback response
See [case record and benchmark](../quality/cases/HL017-OAKLAND-2026-12-18.md). First review increment: canonical primary partitions and default recommendation/sort projection; same-event asking-price resolution with separate effective dates; preserved history; deterministic synthetic case; host guidance to distinguish display from ranked data. Remaining: actual ChatGPT widget refresh/reopen, cross-host comparison, qualitative provenance and source-trace acceptance. HL-015 (#39) is merged; this branch includes it. Reconcile #41 after its approval and merge.

### HL-016 (#40) — search-pass receipt and reconciliation
First increment: bounded broad/targeted/complementary host instructions and caller-reported pass ledger; detect distinct passed identities absent from full records/metadata, expose incomplete handoff in tool result and audit panel; append pass reports atomically and reconcile without recreating the workspace. Successful reads renew the six-hour inactivity window without a revision change. Explicit unavailable-session guidance (no automatic recovery or durable storage) and main-versus-combined room-count handling in host instructions. Live matched-pair coverage/recall, reliable host compliance, and explicit recovery usability remain acceptance gates. No provider calls or CI.

### HL-018 (#44) — canonical store and unified revision snapshot (P0)
First integration increment: source-identity normalized record/observation/criteria tables; process-local repository CAS and pure action batch reducer; one cached decision projection per revision; link explicit feature reports to criterion evidence, preserve original wording, rank positive source reports within unresolved physical fit; staged non-rendering initial collection, explicit finalization and one visual show. Synthetic 29/25/12/4 regression, missing/negative/conflicting/compound feature tests and repository isolation. Pending actual host QA, cross-publisher identity, broader qualitative/structured evidence reconciliation and financial provenance improvements. #41/#43 are preserved independently, not approved by this integration.

HL-018 host audit correction: sole staged initial MCP route; old route absent from tools/list. Explicit numeric amount without currency, exact-observation enrichment, combined counts and project-only alternate group. Retain incomplete trace disclosure (12 recorded identities, ten full + two alternate-source metadata, at least four additional omissions in historical audit, no exhaustive count). Synthetic regressions and host MCP contract; live acceptance pending.

### HL-019 (#46) — unified HomeLens plugin (P0)
Owner approved retiring separate Core/Enhanced installs after HL-018 audit. Same draft #45 so no independent deployment before canonical state is accepted. One package and name, local loopback manifest, actual-HTTPS packaging command, shared server/skill search contract, widget brand cleanup. Live single-connection acceptance pending; no public deployment or endpoint fabricated.

### HL-020 (#47) — Atomic initial search and reported handoff (P0)
Live audit: provider returned 30, host submitted 2 with no manifest/pass trace, left collecting and never showed widget; after disabling provider, 12 retained and partial widget shown, prose called unresolved patio a strong match. Owner approved single initial operation on #45. Retain 100 source identities (including metadata), derive ready/partial, one atomic revision/widget, no exposed begin. Regressions 30/2 traced, 30/2 metadata, 30 full, no trace, missing discovered fields. Live with and without other providers pending. #41/#43 remain open/draft; #45 includes their work, do not independently merge them without reconciliation.

HL-020 Test A (HomeLens only): initial tool/widget succeeded at rev 1; two retained, zero recommended, two unknown/conflicting market statuses, two needs evidence, three handoff warnings; default empty gallery and prose asserted both meet and recommended one. Partial acceptance only. Correct fallback gallery, canonical summary, explicit market/criterion reasons and detailed handoff warnings. Exact original warning values not established by screenshot; synthetic 2-record regression with generic active/conflicting status, 3 warning claims and no recommendations. Re-test A/B/C before merge.

## Source-independent ingestion and decision layer — next P0 gate (approved 2026-12-18)
The latest HomeLens-only audit demonstrated that multiple source records can describe one home with conflicting market reports; host pre-normalization lost event metadata and bathroom breakdown. Shift from patching individual keys to explicitly supplied raw evidence and source-independent interpretation. Retain merged HL-018–020 fixes; the following delivery sequence remains approved.

| Priority | Ticket | Exit criterion |
| --- | --- | --- |
| P0 | [HL-021 #48](https://github.com/dNESHGARG/homelens/issues/48) | Bounded rights-cleared raw input contract; immutable trace and legacy compatibility |
| P0 | [HL-022 #49](https://github.com/dNESHGARG/homelens/issues/49) | Deterministic supported extraction with original spans/paths, explicit diagnostics and typed scope; optional assisted extraction only if authorized |
| P0 | [HL-023 #50](https://github.com/dNESHGARG/homelens/issues/50) | Conservative separate home/unit, listing-event and source-record identities, ambiguous links explicit |
| P0 | [HL-024 #51](https://github.com/dNESHGARG/homelens/issues/51) | Cross-source reconciliation, safe history, no actionable unresolved current conflicts |
| P0 | [HL-025 #52](https://github.com/dNESHGARG/homelens/issues/52) | One canonical resolved-property decision projection; source drilldown, counts, consistent rank and existing revision flow |
| P0 | [HL-026 #53](https://github.com/dNESHGARG/homelens/issues/53) | Frozen supported cross-format benchmark, legacy regressions, production widget/package build and live HomeLens-only acceptance |

No additional provider integrations or paid server model calls until separately approved. Source independence does not promise arbitrary-format extraction or complete market recall. See [architecture](../architecture/INGESTION.md) and [test plan](../quality/TEST_PLAN.md). GitHub tickets are operational status; this gate describes outcomes.

HL-018–020 merged in #45; #41/#43 superseded. HL-021 merged in #54, HL-022 candidate under development. Ordinary-search raw handoff is tracked separately in [#55](https://github.com/dNESHGARG/homelens/issues/55); it remains a live acceptance gap, not a blocker for bounded extraction.

HL-022 merged in #56 after explicit synthetic live extraction passed; HL-023 candidate introduces conservative property and listing identity diagnostics before reconciliation. #55 remains separate; pricing narrative divergence recorded on #52.

HL-023 merged in #57. HL-024 merged in #58; HL-025 candidate applies canonical property projection with source drilldown and conservative representative selection. #55 ordinary raw/identity handoff is now an explicit P0 end-to-end acceptance blocker; remains open independently of #51–52 development.

HL-027 (#55) supplier-selection acceptance: run matched ordinary native-only and authorized connected-supplier cases, unavailable supplier fallback and explicit source restriction. Compare actual route receipts and canonical evidence, not raw result counts; no provider dependency.
