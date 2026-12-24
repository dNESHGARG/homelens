# HomeLens — property explorer UX brief (HL-025)

Owner feedback Dec 18, 2026: learn from Hiring Cafe's screenshot. Both products synthesize external data into an explorable decision experience. Treat the reference as interaction inspiration only, not evidence of Hiring Cafe's implementation and not permission to copy its trademark, artwork, text, branding or layout. HomeLens must have its own distinct property-centric visual language and respect the ChatGPT inline/expanded host context. This is a design requirement, not an implemented screen.

## What the reference teaches
- A compact search and faceted-filter area makes the discovered inventory directly explorable, rather than requiring another prose response for every refinement.
- A consistent, dense grid exposes synthesized facts at a glance; source-page access is still available.
- Freshness, count and sort cues help a user navigate large inventories, and deeper details remain available without taking over every card.
- Saved search context and source references are first-class. Do not infer durable save/watch behavior from a process-local workspace.

## HomeLens interaction model

1. **Search brief and facets**: show place and transaction selector, price range if user chooses, beds, baths (including full/half where available), living area, and requested features. Use accessible, compact, wrapping chips or a filter sheet/drawer on narrow layouts; dynamically surface relevant query-specific criteria first. Editing a requirement must explicitly distinguish must-have vs preference vs open, preserve original brief and use the existing atomic refine/restore path. Facet filters only change visible subsets; don't silently rewrite search requirements or delete records. Sort menu with clear Best match, Lowest price, Most space, and explicitly comparable asking-price-per-area value, subject to current supported modes.
2. **Inventory and status**: one compact count row reflecting canonical evaluated properties, separate source record count, unresolved duplicates if any. Distinguish fully source-supported opportunities vs promising needs-evidence vs inactive / falls short / status unresolved. Counts and filters use the same canonical snapshot, not heuristics or live market coverage claims. Keep other retained records reachable without presenting inactive listings as active recommendations. Keep discovery limitations concise near the count; detailed trace under Sources & checks.
3. **Property cards**: lead with address/locality, sourced ask or rent (currency and period), actual sourced beds/baths/living area, market status, key required/preferred supports or gaps, and one short evidence-backed distinctive fact if useful. Use consistent card hierarchy and equal comparison alignment, plain-language labels, accessible color/icon/text states. Photos only if explicitly rights-cleared for this property; if none, omit tall blank photo block and supply a compact original-source link. No invented images, values, rankings or freshness. Label observed/reported date, not time since posting unless publication date explicitly established (no confusion with crawl time). Show concise conflict/unknown warning on card, not only within collapsed panel. Put complete checklist, provenance, original observations, listing-event history, costs and research actions in expandable source detail; no duplicate raw machine fields or repetitive technical prose.
4. **Browse results**: desktop/expanded host adaptive multi-column grid, small host one full-width card per row or intentionally navigable paging; avoid half-hidden cards or clipped criteria. Provide list/compact mode if practical and preserve selected record and filters during width/refresh changes. Support keyboard navigation/focus and screen-reader labels. No fixed number of columns independent of host width. Prefer efficient rendering/paging for 100-source workspace cap, maintain reachable all-saved inventory. Inline experience should work without expand; full screen richer comparison if host supports it. Optional map only with sourced locations and a supported map implementation, not a fabricated map or blocker for compact results.
5. **Action and trust**: Open source, compare selected homes, inspect evidence, adjust preferences and refresh saved revision. Distinguish sourced support from independent verification, source observations from distinct homes, historical events from present market claims. A research panel may prioritize missing checks, but user sees a simple action summary. Chat text briefly explains trade-offs, not repeats the entire grid; default ranking same as widget. Saved search/shortlist persistence beyond process-local sessions requires a separate privacy and durability decision.

## Visual direction (original)
Use an uncluttered property-first hierarchy: search brief at top; a responsive facet bar or filter drawer; count/sort strip; adaptive property-card grid; property-specific detail view. Keep HomeLens typography, neutral surface colors and green/amber/red evidence accents compatible with ChatGPT light/dark themes. No Hiring Cafe logo, pink branding, proprietary interface clone, job-specific labels or side rail simply for imitation. Remove marketing taglines, filler badges and redundant explanatory blocks if they compete with search results.

## Acceptance (extend #52 and #53)
- On identical canonical revision, filters/sort/card counts agree with computed projection; filtering never discards or mutates source evidence or criteria.
- On narrow inline and expanded host, all mandatory/preferred criteria and card text reachable, no unintended horizontal clipping; check keyboard, light/dark, scroll/focus and empty states.
- Two or more comparable homes visually scannable; unique property and source counts separately labeled; conflicts, unknown status and mandatory evidence gaps visible in primary card context.
- Compact placeholders when photos cannot be lawfully displayed; no fabricated visuals or event dates.
- Source-link and expandable evidence tests trace all material facts; changing must/prefer reranks and retains session, inventory and history; current revision clearly identified.
- Test dense synthetic inventory and live HomeLens-only session; do not claim actual host parity or full market coverage until observed. Implementation deferred until HL-025, with UI contract guiding preceding data model.

## Dec 19 mobile acceptance correction (HL-028 / #62)
The hosted iPhone test showed that the initial experience remained an audit application: multiple vertical screens of criteria, categorization, provenance and duplicate observations before a useful card. Default to the consumer browse surface: compact place/transaction and edit filters, concise result groups, listing photo if authorized, price, address, one facts line, market status, must-have fit count and actionable exceptions, source and map actions. Never substitute unrelated photos. The complete checklist, layout and price history, raw evidence, source handoff and coverage diagnostics stay in closed, optional details; users are not required to digest them to browse. Reported facts and source availability are not independently verified. Preserve separate unit/bath breakdown and unresolved price/availability warnings where material. Missing evidence remains unknown. Full and metadata-only discovery counts remain distinct, without claiming unique-home or market coverage. No ranking, ingestion or provider change in this correction.

Acceptance: repeat the hosted Oakland prompt on a narrow iPhone and desktop; verify first listing appears within the initial widget viewport, edit filters and research closed, card price and facts clear, status/mandatory caveats visible, source/map controls reachable, cards swipe, all saved groups accessible, and details expand to the original evidence. Local checks do not establish actual ChatGPT host acceptance or listing-photo availability.

### Approved recommendation sections and developer diagnostics
The default browse view shows independent horizontal galleries for nonempty sections, in order:
- **Top Recommendations**: exactly the canonical recommended group; keeps existing preference and sort policy.
- **Worth a Closer Look**: actionable listings with uncertain mandatory criteria and no known mandatory shortfall; at least half of must-haves are supported, including at least one.
- **Great Alternatives**: actionable listings with a known non-budget mandatory shortfall and at least half of must-haves supported. Not an appraisal or value assertion. Show deterministic numeric gaps when exact values support them.
- **If You Stretch Your Budget**: actionable purchase listing, explicit typed mandatory USD purchase ceiling exceeded, all other must-haves supported and resolved ask. Report exact overage. Never include ambiguous prices or additional mandatory gaps. Suppress when no qualifying homes.
Remaining candidates (including sold, off-market, weak fits, unknown market status and multiple unresolved budget trade-offs) remain available through All homes & filters, not recommendations. Section membership is computed once in the application layer from the canonical decision model; no feature-specific widget classification. Every canonical candidate belongs to exactly one browse section or other-saved inventory. Preserve intra-section ranking.

The developer diagnostics panel is collapsed by default. Keep existing discovery receipts, handoff warnings, source observations, evidence extraction, validation and ranking detail. An optional nested payload disclosure renders the exact structured tool response for the current workspace revision as inert text upon opening; not the original unobserved ChatGPT search context or server-only retained raw excerpts. No external telemetry or cross-session data. Export and separately authorized access to original raw excerpts are future work. Actual host/mobile acceptance and authorized imagery remain required.

### Next P0 refinement: contextual discovery, visual handoff, and response parity
Owner approved the following order after #67: photo-rich cards, integrated interactive map, discovery completeness, widget/chat parity, contextual search refinement. Keep the consumer surface and all developer evidence. Do not add unsupported provider integrations or change ranking gates to make the results look richer.

- Initial and subsequent research should retain query-relevant factual observations (topic, title, succinct detail, attributed HTTPS source and observation time) independently of property evidence and user criteria. Render only actual supplied topics, after the property galleries and locations; no empty template sections. Prioritize actual school assignments/metrics, location and commute facts when the user requests them; do not infer school quality or demographic desirability. Any property-specific fact used for ranking must also have its own property evidence.
- Clarification questions are user decisions, not inferred criteria. Offer actual relevant choices where supplied, via explicit user-triggered chat messages; if the host rejects the action, show a plain chat reply instruction. Retain research on threshold/priority changes; explicitly replace or clear resolved questions; append new attributed observations atomically, with bounded capacity and no silent truncation.
- Preserve authorized exact property photographs and same-record coordinates on initial handoff. Allow repair of missing visuals on a retained source identity, with no overwrite or duplicate candidate. Report handoff counts (not render success). The existing interactive location plot is open when sourced points exist and selects cards; it remains an explicitly labeled schematic, not a street map. A real basemap and actual host image rendering are separate live acceptance items; do not invent pins or pictures.
- Initial submit already accepts up to 100 full source records under the cumulative identity cap. Caller must transmit known material records, not default to a 12-record shortlist; metadata-only entries identify actual limits. Promote eligible metadata through existing append-discovery. Reconcile chat claims against canonical criterion decisions before asserting support, and prompt refresh when a newer revision repairs the widget. Native visuals/context may complement the same saved results where supported, not replace the shortlist.
- Acceptance: contextual observations survive refinements and refresh without changing rank; context sources and limits validate; missing authorized visuals attach by exact identity atomically; invalid/mismatched/overwrite attempts reject; live mobile and desktop tests establish actual photo load, map/card interaction, source accuracy, meaningful clarification, and widget/chat consistency. A real street map and discovery coverage parity are not established by local tests.

### Sold and off-market inventory
Preserve all source-reported sold and off-market listings and their individual
market-status badges, sources, facts and filters. In the widget, combine them
into one final property carousel, **Sold & Off-Market**, labeled reference-only.
This applies to the default browse view and mixed saved/filter views; a
historical-only filter displays only that row. Pending and availability-unclear
homes remain distinct. Canonical decision groups and counts stay separate;
the complete comparison keeps sold and off-market sections after other saved
groups. Reordering never changes ranking eligibility or triggers discovery.

### Property-first school and location cards (HL-035 / #84)
Every displayed property card owns its school content, matched by exact
canonical property ID. Show concise reported feature details, locality,
available city-reference proximity (never commute time), and compact school
highlights by grade. An 8/10 (or the configured lookup trigger) nearby
alternative may supplement a weaker listing-reported school; it does not
replace that school's rating or establish assignment. Do not highlight
ambiguous or incompatible-scale ratings. K–12 details, complete listing
observations, independent lookup outcomes and linked sources stay within
the same card. Where structured school research is absent, raw source
school observations remain separate and expandable. One bounded workspace
batch action remains for checking additional saved homes; it never starts
another property search. Filters and favorites render only their cards,
without a detached school result list. No new school/provider calls on
expansion, no ranking or eligibility changes, and exact reports unchanged.
Actual photos and basemap work remain separate (#82, #83).

### Interactive inventory map (#83)
Open the map from the property card or inventory map disclosure; it shows only
properties in the current filtered view, including Favorites. Select a marker
or its address to reveal an inline property preview (address, available price/facts and source link), without forcing a scroll away. The inventory map docks above the galleries; card Map actions move the same panel directly beneath that card’s actions. Return to inventory map restores the dock. Horizontal address cards, reset, expand, zoom, pan, and price labels
are client-side. The map uses USGS National Map public-domain topographic tiles
with attribution (https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map).
No forced new search. Exact source-reported points take precedence; conflicting
points are not displayed, and the optional Census address-range estimates are
clearly labeled, never city centers. Explicit locate action processes at most
ten saved IDs per request; session cache and a process-wide 100 lookup/day
budget limit external requests. Map positions are display-only, not ranking or
listing evidence. Address lookups may send public listing addresses to Census;
tile requests convey the current geographic viewport to USGS. Disable Census
with HOMELENS_PUBLIC_MAPS=off. Basemap failure retains pins and the host-mediated
Google Maps address link (no inferred travel times). No external requests in
offline preview; synthetic map fixture exercises selection with tiles blocked.

### Shared control polish
Use equal-width transaction segments and match tabs, centered labels, consistent
44px standard action and 36px compact control height families (small map
navigation is an exception), aligned icon buttons, and vertically centered
left-aligned disclosure labels with consistent chevrons. Preserve native
details semantics, keyboard focus, disabled/hidden states and wrapping in
narrow hosts. Do not force equal widths on unrelated actions with long labels.
Actual light/dark host and narrow-width visual QA remains required.

### Map toggles and transaction responsiveness (0.2.71)
The card's Show on map control moves the single map to a dedicated panel after
its gallery carousel, never inside a scrolling property card. The initiating
control becomes Close map with aria-expanded=true and retains its width.
Tapping it again or collapsing the map disclosure restores the closed inventory
dock and resets the control. Selecting another card moves the map, resetting the
previous card's button; markers show the selected property preview. The inventory
map remains available independently.

A transaction segment tap updates selection and immediately displays compatible
saved listing records (unclear transactions explicitly labeled; existing Favorites
scope respected). This is an unranked interim view, not a claim about the changed
requirements or availability. Persist the final requested mode via serialized,
revision-checked refinement; newer clicks coalesce while the request is underway.
Only the acknowledged server decision view is used for recommendations. A rejected
or stale write restores the last acknowledged mode and requests refresh. Keep
normal full report output for conversational refinements; the widget requests the
existing compact widget projection instead of redundant comparison content.

### Stable transaction view and card-local map (0.2.72)
Supersedes the 0.2.71 interim grid and gallery map dock after owner feedback.
Transaction selection updates immediately; keep the last acknowledged card
gallery mounted and explicitly label the previous mode while the revisioned
write is pending. Do not show a replacement list or reinterpret stale
recommendations. Apply the confirmed gallery immediately on receipt, without
scrolling; rapid taps still coalesce and errors restore the acknowledged mode.

Each property has its own empty map slot between the actions and details.
Show on map mounts the map inside that precise card, scoped to its address.
The existing card is already the property preview; do not repeat it inside
the inline map. Close map or the native disclosure removes the slot contents,
restores the closed inventory map, and returns the button to Show on map.
The horizontal carousel remains top-aligned and the compact map is contained
by the card. The separate all-visible-homes inventory map still supports
marker previews, batch address lookup and Favorites filtering.

### Disclosure and select polish (0.2.73)
Use native selects with theme-aware inset chevrons and reserved text space;
keep fixed-height controls and consistent importance selector widths. Restore
native arrows in forced-colors mode. All disclosure rows get interior spacing,
with centered chevrons for single-line labels and a title-aligned chevron
for the two-line developer diagnostics heading. Version text is secondary
with a compact gap. Native keyboard interaction and focus indicators remain.

### Optional property enrichment (0.2.74)
Existing listing-reported schools remain visible regardless of whether school
quality was a search criterion. Independent initial lookup is restricted to
active school criteria. The card-local Explore nearby schools button targets
the exact saved property; the top bulk action checks the next eligible batch
(up to five). No new search, no criteria changes, and completed grade-group
outcomes are reused. Strong existing reported ratings suppress redundant
lookups. Requests use the widget projection and preserve carousel position
on revision refresh. The process-local provider budget remains enforced.

An Accessibility & access features disclosure presents retained, attributed
listing observations, including negative or uncertain descriptions without
claiming suitability. Explicit Research accessibility actions hand a scoped
request to ChatGPT to investigate that saved address and attach evidence
using the existing research workflow. No independent accessibility API or
compliance classifier is introduced. The host may require consent and the
user refreshes the widget after the chat research completes.

Next modular enrichments: commute, nearby accessible transit and healthcare,
neighborhood amenities, property risks, ownership costs and connectivity.
Each should be conditional on a stated requirement or explicit per-property
or batch action, keep the evidence source and uncertainty, cache session
outcomes and avoid delaying the initial shortlist.

### Fast first results (0.2.75)
Ordinary discovery targets a useful shortlist, then stops; one complementary
batch is allowed when initial results are sparse. Explicit comprehensive
research retains the broader acquisition strategy. Both preserve accepted
evidence, canonical decisions, favorites, the full report and saved cards.
Missing schools/accessibility and other features remain unknown, with
targeted research available from saved cards or conversational requests.
Prefer the attached exact report resource over fetching duplicate results.
Host consent remains applicable to state-changing operations; batch initial
save into one call. The user can decline without a claimed successful save.

### School card scope and failed lookup feedback (0.2.76)
Individual Explore nearby schools is not restricted to recommended homes:
alternatives, uncertain availability and historical cards with an address
can request missing grades explicitly. Automatic and bulk research remain
bounded to promising active homes. Failed address/provider lookups retain
their evidence and expose Retry nearby schools once, without repeating bulk
work; completed results are reused. A missing distance is not proof that a
school does not exist. No school score is invented from proximity.

### Purchase price range and additive research (0.2.77)
Buy mode exposes a purchase price disclosure with synchronized minimum and maximum sliders and editable USD fields (including cents). Blank means unbounded; an invalid/inverted range cannot apply. A single atomic range operation updates mandatory purchase bounds and re-evaluates all saved observations; no new search/provider calls during dragging, typing, or applying. Optional price preferences and other criteria are retained. Recommendations and their selected sort use the new bounds; outside-range homes remain separately available as alternatives or all saved. Favorites are preserved. An explicit “Find more homes in saved range” action requests bounded ChatGPT discovery in the same session and appends via ingest-discovery. New discoveries are evaluated with the same active criteria; old inventory is never deleted.

Ordinary school/accessibility context updates use canonical-ID source-attributed research attachments instead of a separate search or independent provider by default. The focused compact receipt confirms the save; refresh the existing widget to see the new evidence.

### Shared dual-thumb control and universal additive follow-ups (0.2.78)
The price widget now uses a single visible track, highlighted interval, two independently keyboard-focusable handles and the same synchronized editable dollar fields. Pointer/touch movement selects the closest handle; overlapping handles separate in the direction of motion. Dragging cannot cross the opposite bound; typed values retain cents. The slider moves in $1,000 increments for typical purchase budgets, with exact amounts via text. No research or tool call until Apply or the explicit additional-search action.

All research follow-ups in the active search are additive, regardless of criterion/topic or default/research mode. Newly encountered relevant authorized candidates enter the same inventory; facts enrich existing homes. Previous observations, favorites, context and untouched criteria remain. An explicitly separate search can start its own workspace. A focused lookup does not authorize unrelated extra discovery.

### Price range feedback and fast initial discovery (0.2.79)
Apply displays a busy indicator and disables both thumbs, exact inputs and additional discovery until the save returns or times out. A confirmed latest snapshot immediately refreshes saved homes; a missing/invalid response triggers one read of current saved state. A conflict or failure preserves the draft and explains retry/reopen; no silent range change. Find-more is explicit and runs native discovery additively; its request state is visible and the user can refresh saved results after chat completes. Default search is a short first pass rather than a comprehensive inventory sweep; export remains available on request. Image rendering needs both an authorized direct image and an allowed host origin; fallback remains the genuine listing link.

### Combined inventory (0.2.81)
One card per compatible property with primary listing and all additional distinct authorized listing URLs directly visible, labeled by publisher and reported market status. Native search and connected supplier discovery append to the same inventory; deduplication is presentation, never deletion of source observations. Where home/unit identity conflicts, retain separate cards rather than falsely merge. A favorite belongs to the retained property sources and follows a unique card merge.

### Listing-source choice
Show the aggregate card availability label separately from the list of
source links. Present every distinct saved listing URL for the canonical
card together with publisher and reported status on the card, without
privileging a publisher in multi-source cards. Link additional status
evidence separately; never invent a listing URL or treat a claim source
as a saved listing. Navigation does not trigger research.

### Map-first exploration (HL-038 / #83)
Keep the map and property-preview rail in one surface. The rail shows the
price, address, available facts and authorized thumbnail only; selecting a
pin selects its preview, and moving the rail to a different preview centers
the corresponding pin. Provide direct gesture panning and pinch zoom, compact
zoom and expand controls, a fit-all action, and equivalent keyboard controls.
Use the already filtered saved inventory, no new discovery or geocoding on
navigation. Retain inline single-property map closure and external address
links. Missing/unverified locations and unauthorized images are never invented.

### Full-width property browsing and photo recovery (0.2.88)
Each recommendation, alternative and historical gallery occupies the full
available width with one property per snap, regardless of host screen width.
The selected property's detail, school/accessibility and single-property map
panels mount below the horizontal track; changing selection collapses the
old details/map. Source, favorite and requirement controls remain available.
No new discovery occurs during navigation.

Display an explicitly authorized direct image from the representative
listing, or a resolved same-home source member if the representative has
none. Never use a possible duplicate or fabricated photo. The discovery
contract names the actual lightweight photo field and distinguishes absent
image evidence from failed image loading. An explicit Find listing photo
action requests scoped native research for the exact saved source and
attaches permitted visuals to the existing workspace; absent permission
remains an honest listing link. The host CSP still requires allowed exact
HTTPS image origins; no wildcard, scraping, proxy or licensing bypass.

### P0 evidence and image delivery (0.2.89)
- When related qualitative evidence exists without full support, show “Related evidence · verify” instead of an unexplained unknown; retain the attributed wording below the checklist. Exact criterion-bound support may contribute to preferences. Historical and contradictory observations remain visible.
- Prefer an authorized direct photo from a CSP-enabled source within the resolved home. If unavailable, show a compact source link and distinguish missing handoff, non-enabled host and load failure. The operator sets exact HTTPS origins through `HOMELENS_PHOTO_ORIGINS`; no wildcard, automatic allowlisting, proxy or guessed image. Photo count means supplied authorized URLs, not successful rendering.
- Source-reported listing status and transaction must agree; conflicting, pending and terminal entries remain outside recommendations. Compact chat and widget use the same canonical decision.

### Live handoff correction (0.2.90)
The initial discovery receipt requests a single bounded semantic review of retained descriptions when qualitative assessments were omitted. Review results bind to the existing saved observation and criterion; retained summaries are not source quotations. Related descriptive leads are shown as “Related evidence · verify” even if the host does not assess. Image-less cards use a compact listing-source link rather than repeatedly launching photo research known to lack authorization; authorized supplied images still render from configured origins.

### Compact browse and saved-state refresh (0.2.91)
- Refresh and sort live above the gallery, beside filters. Refresh reloads current saved data without rediscovery, including when its revision equals the current one; show the saved revision and whether it changed.
- No empty photo strip: the single listing action includes the publisher and opens the listing/photos. Multiple source records remain equal choices; authorized direct images still appear automatically.
- Keep status, core measurements, fit summary, two notable reported features and listing/map actions on the card. Detailed related observations, school/accessibility, contradictory reports and raw sources stay in Details & sources; coverage diagnostics stay expandable. No change to evidence or ranking semantics.

### Compact property overview (0.2.92)
- One full-width card per swipe, with address/favorite, asking amount and core facts, a single compact status/fit strip and short listing highlights.
- The fit count replaces a redundant success pill on recommended homes; non-recommended eligibility and market status remain explicit. A below-budget amount is displayed only for an unambiguous canonical USD purchase-price difference on a reported sale; the USD assumption is retained when applicable.
- Combined dwelling totals and separately reported main-residence counts stay visible as an attributed scope warning. Keep listing/photos, map and details together in a wrapping action row. Full evidence and map remain outside the scroll track.
- No change to ranking or property sourcing; no new photo provider. Validate with local recorded fixtures only until release testing.

### Named must-have support (0.2.93)
Keep the supported/required count in the status strip and display every active criterion by name on the primary card, including source-supported numeric must-haves. Must-haves precede preferences; unknown, conflicting and unmet states remain explicit. Open criteria are not displayed. No ranking change.

### Quiet criterion rows (0.2.94)
Use neutral criterion names with separate text status badges (Source-supported, Unconfirmed, Needs verification, Not met, Conflicting). No leading question marks, ticks, crosses or exclamation marks in criterion rows, including details. Preferences have a distinct heading, shortfalls remain readable and the support count stays unchanged.

### Widget-first ordinary discovery (0.2.95)
Ordinary initial searches save a small widget-preparation receipt, optionally review already saved descriptions once, then automatically open the existing widget at its latest revision in the same conversation turn. No user-issued show command or duplicate native property report is required. Explicit text/comprehensive/export workflows keep canonical text/report access. Host rendering failure is disclosed and saved results remain available without rediscovery.
Keep consumer-visible filters, status, fit, source links, map, favorites, details and actual error feedback. Hide the developer diagnostics and runtime/revision details by default; local preview query ?debug=1 explicitly enables them. Consolidate coverage copy, suppress redundant heading copy for matches, and shorten the single-source listing/photo action without removing source attribution from its accessible label or details.

### Direct widget preview and concise host context (0.2.96)
The ordinary response may contain one short useful sentence of context that is not already shown in the widget; the widget is the primary result. Do not duplicate property cards, filters, counts, maps, or developer reporting. The offline preview now opens the actual widget immediately in a minimal read-only wrapper. The previous tabbed inspection dashboard remains opt-in via --qa; both modes share the same sandboxed host bridge. ?debug=1 forwards an explicit preview diagnostic flag.

### Property-owned disclosures (0.2.97)
Map and Details & sources expand inside the owning full-width property card, not in a detached panel between galleries. Both may be open together; leaving a card collapses its outer disclosures so hidden cards do not inflate gallery height. On a saved-data revision within the same workspace and view, preserve the active property by stable identity instead of scroll offset, including its outer details, school disclosure and open map. Opening individual school research expands its school disclosure; updated school evidence remains visible without another click. Restoring the map must not trigger an address lookup. A new workspace must not inherit another workspace's card state. Test with recorded data; initial blank rendering in ChatGPT (recoverable by tab refresh) remains a separate unverified host issue.

### Dual conversational and interactive presentation (0.2.98)
Owner reversed the widget-only presentation decision: ordinary initial discovery automatically opens the existing widget AND returns a compact, source-backed conversational projection from the same saved revision. Section order follows the canonical browse decision: recommended, preferences with trade-offs, promising homes requiring verification (say “meet most” only where more than half of mandatory criteria are supported), worth considering with known trade-offs, budget stretch, remaining non-actionable groups, pending, sold/off-market. Empty groups omitted. Use grouped dot-separated criterion labels; short factual highlights and explicit scope/status/shortfall caveats; compact historical rows. One consolidated map of locatable saved properties (exact reported address or nonconflicting attributed coordinates); no map on each conversational card. The widget retains its per-card maps. Genuine exact authorized photos are progressive enhancement; no photo means full-width text, not empty image slots. Contextual follow-ups reflect saved evidence gaps/criteria and favorites. Native favorite actions should use explicit chat refinement of existing canonical property ID and revision, not pretend a native heart can save state. Explicit reopen calls show_home_workspace with presentation=widget-only. Host controls native layout; no claim of native appearance or inline action support until release validation. No extra search, ranking, or additional widget.

### Numbered and compact carousel, conversational transaction scope (0.2.99)
Number the compatible visible canonical inventory in browse order; each card, native overview map pin and widget rail uses the same number. Preserve numbers when sorting, filtering and viewing an individual map, including gaps for unmapped homes. Group the existing source-supported, unconfirmed, not-met and conflicting evaluations into dot-separated criterion rows with numeric shortfalls and preferred markers. Keep full per-criterion evidence in Details & sources and retain horizontal navigation. Remove the permanent buy/rent/both selector; use the saved conversational intent, default purchase, and only expose rental or both when explicitly requested. Opposite-transaction records and favorites remain in the full saved workspace but are not exposed in ordinary browse, maps, all-homes or favorites of the wrong transaction. Collect both transaction kinds when available in the same native discovery batch; no second rental search by default. Native map styling remains host-dependent. Floating map rail remains a separate visual refinement.

### Inline versus expanded workspace (0.2.99)
Default inline mode is a conversational results browser: active must-haves and preferences as two wrapping dot-separated text lines, compact sort/refresh/favorites row, compact overview-map disclosure, then the same horizontally browsable property cards and contextual actions. Detailed editable priorities, price ranges, inventory filters and batch school research are reserved for expanded controls. Individual card map, school and source details remain available in both modes. Use the actual host-acknowledged display mode, not screen width; if fullscreen is unsupported, offer a local Full controls / Compact view toggle (including offline preview). Keep all controls and state mounted through view changes. No additional search, write or refresh is initiated by expanding or collapsing.

### Prepared widget as final presentation step (0.2.100)
Save and finish bounded review first; provide the canonical compact conversational view from the final preparation receipt, then request the widget-only surface as the final same-turn action. Host placement is not guaranteed. Embed the same saved revision’s widget projection in the show tool result metadata so initial paint need not call the server for data again; validate session and revision, retain legacy read/retry for hosts omitting metadata. Existing static loader remains available if the iframe initializes, but a host-level blank iframe cannot be diagnosed from screenshots alone. No additional search or provider call.

Owner follow-up: after-summary embedded view is a complementary interactive carousel, not a duplicate report. Native conversation owns introductory counts, criteria, one overview map, and attributed shortlist/refinement suggestions; compact after-summary hides repeated header/criteria rows, highlights and context prompts while keeping price/address/facts, fit/availability and material shortfalls, favorite, source/details and property-level map actions. Explicit widget-only reopen keeps the compact criteria and checklist. Expanded mode retains all controls and overview map. Hide the compact inventory-map dock entirely; individual card maps still move into the owning card. Remove redundant preference suffixes from both projections; actual importance remains in the saved criteria. Increase header line-height and padding to avoid clipped text.

### Hosted consistency correction (0.2.101)
Revert the dual native property presentation in ordinary discovery. User's live 0.2.100 audit found eight canonical entries and six canonical recommendations, but native chat recommended five, independently reordered them, and requested five images despite zero authorized photos. The widget is the sole ordinary property presentation after review. Preparation and show results expose counts, not another model-facing card projection; complete prepared saved data stays in widget result metadata. Accept older presentation arguments as equivalent widget-only requests for cached host compatibility. Keep compact criteria and grouped supported/unknown/not-met rows, expanded inventory map/advanced filters, numbered cards, per-property details, favorites and map. Chat provides brief canonical counts and coverage caveat; if widget fails, acknowledge and offer explicit reopen or canonical text report without rediscovery. This limits the double-render handoff, not a guarantee of host instruction compliance. No change to duplex/dwelling scope or ranking.

### Consolidated inline results (0.2.102)
The widget-only handoff must not mean carousel-only information. The inline view shows a concise saved-results overview ahead of criteria, canonical grouped property galleries with a compact numbered scan-through list that navigates to the existing cards, one open inventory map below the galleries, and saved context/refinement actions. Expanded mode retains the existing full controls and individual property map. Moving the single map into a property card and closing it restores its previous overview state. Use recorded locations, or explicit bounded address lookup if missing; no invented pins or automatic enrichment. Native ChatGPT may provide brief context, not a second independent listing report. Host placement is not controllable by this widget.

### Default-open map (0.2.103)
Open the overview on the first connected mount of every saved workspace and fit all available pins, not just the selected property. Only deliberate disclosure interaction changes the overview preference, not deferred toggle events from replaced or moved elements. A property selection remains highlighted without forcing the overview to address-level zoom after lookup. Programmatic/layout rail scroll is not user selection. Explicit card map still focuses one property, and closing it restores the overview preference.

### Visual hierarchy and contextual actions (0.2.104)
Use subtle semantic card borders and shadows in both host themes: canonical recommendations green, alternatives amber, uncertain listings blue, budget-stretch violet, historical records muted neutral. Keep factual status and fit labels so meaning never relies solely on color. Improve padding, section spacing, and compact index alignment/selected-row state. Add at most five follow-up prompts derived from saved criteria and unresolved candidate evidence: compare, investigate up to two relevant criteria (must-haves first), nearby schools if appropriate, and one bounded additional search in the saved scope. Existing contextual observations and explicit questions remain available. Only user interaction submits a prompt; focused checks do not start property discovery. No additional initial model call or search.

### HL-044 — Initial overview location readiness and first-mount recovery
Supersedes the previous explicit-only map lookup for ordinary opening: on show_home_workspace, prepare at most ten current-transaction canonical saved addresses, recommendations first. Reuse exact reported coordinates, validated school-address estimates and the existing bounded public geocoder cache. Never use city centers or fabricate pins; show unmapped/unavailable counts and retain the manual locate button for incomplete batches or failed/limited lookups. No listing search, new model request, ranking mutation or external image search. Widget refresh/recovery only reads cached/reported points (no new geocoding), and ordinary text reads/audits/replay remain lookup-free. The show tool truthfully advertises external address lookup when maps are enabled; the host controls any confirmation.
For an iframe that mounts but misses its initial result, capture the complete tool input before connecting, use only its validated workspace ID, wait for the ordinary prepared result, then perform one bounded same-session saved read. A normal or late prepared result wins; no polling or new discovery. Show a visible themed loading/retry state and explicitly signal layout size after host connection and paint; host-provided styles must not block rendering. This cannot repair an iframe the host never mounts, so first-open hosted acceptance remains a separate P0 check.
