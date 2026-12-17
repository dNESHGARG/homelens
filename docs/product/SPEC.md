# HomeLens Product Specification
**Version:** 0.6 evidence-aware interactive search  | **Updated:** 2026-12-17  | **Status:** approved product direction; incremental implementation

## Purpose
Build a **ChatGPT plugin/app** for finding US homes that fit any user's criteria. It must work **inside ChatGPT**, not just as a backend or separate website. ChatGPT is the canonical experience. Same MCP core may support Claude via an independently replaceable client adapter.

## Differentiation and positioning
Ordinary ChatGPT can already show property listings, photos, maps, near matches and sold/off-market research without HomeLens. **HomeLens is an interactive, evidence-aware home finder: it combines authorized discovery, normalized evidence, user-controlled eligibility and explainable ranking. It is not a generic search wrapper.** See [competitive baseline and product promises](DIFFERENTIATION.md). Prove benefit in controlled comparisons rather than assuming more UI or providers makes a better product.

## Jobs to be done
- Find homes for **buying or renting** with natural-language criteria.
- Inspect exactly what ChatGPT understood; add, remove, edit and prioritize filters.
- See exact matches, near matches with trade-offs, and candidates needing verification.
- Explore results and nearby amenities on a synchronized map.
- Compare the practical implications of living at different homes.
- Estimate recurring housing costs with transparent assumptions.

## P0 — end-to-end ChatGPT journey
1. Natural language -> validated structured search: transaction, location, budget, home type, beds/baths, minimum size and free-form preferences.
2. Generate editable criteria checklist; retained refinements across turns and direct UI edits. Each criterion is invariant, required, or weighted preferred; no silent user-state mutation.
3. Discover using authorized ChatGPT capabilities when exposed; optionally enrich using budget-controlled providers such as RentCast. Property records and historical sales are **not** active sale/rent listings. Enhanced must use an explicit evidence handoff and cannot read ChatGPT's ambient tool results.
4. Match evaluation: confirmed, known mismatch, unknown. Exact = all hard constraints confirmed; near = explicit bounded misses; needs verification = material unknowns.
5. P0 claim-level evidence ledger: dated, attributable positive/negative observations, direct vs inferred support, verified/contradicted/conflicting/inferred/unknown states and next verification action. Deterministic hard-requirement classification and evidence coverage. Weighted ranking only when functions/weights are explicitly defined and evidence sufficient; no arbitrary model-derived percentages.
6. Decision-focused property comparisons and verification workflow. Photos only when licensed/available, listing links when authorized, cards and maps only where supported and useful rather than duplicating native ChatGPT UI.
7. Host a working MCP service and interactive ChatGPT UI. Publish/share instructions and repeatable demo, not an assumption of public directory acceptance.
8. Basic purchase mortgage payment and rental recurring-cost estimator with clearly labeled assumptions.

9. Compare against ordinary ChatGPT using an identical scenario corpus; no claims of superiority until supported by observed evaluation results.

## P1 — stretch
Saved, user-controlled search briefs, shortlist, rejection reasons and evidence snapshots (subject to provider rights), then nearby points of interest (cafés, groceries, parks, BART/transit), verified walking/driving routes and commute estimates, comparable enrichment on shortlisted properties, more detailed property comparisons, affordability-first search.

## P2 — future
School data with methodology/assignment cautions; reported-crime layers with coverage/timeframe; richer walkability and environmental indicators; cross-client profiles, dynamic source aggregation, compliant persistence, standalone web app, advanced rent-versus-buy scenario analysis.

## Product rules
- Buy/rent type is an invariant; changing mode deliberately retains common preferences but resets transaction-specific financial criteria.
- Sold/pending/inactive listings cannot masquerade as currently available active matches.
- Unknown is not false and is not true. State source, observation time and limitations.
- Near matches cannot silently change user's original constraints.
- User chooses importance/relaxation; relaxation planner shows trade-offs with available inventory.
- Commute figures require mode, route source and relevant departure assumptions; do not invent minutes.
- Financial calculations are estimates, not lending decisions; include taxes/insurance/HOA and warn about omissions.
- Never infer neighborhood suitability from protected traits or demographics.

## Success
Demonstrate a **ChatGPT-native** buy and rent decision workflow with user correction, explicit discovery-to-evaluation handoff, evidence-aware comparisons and truthful unknowns; outperform ordinary ChatGPT on at least one measured decision-quality dimension without worsening unsupported-claim rate. Public GitHub: reproducible build, deterministic tests, documented architecture and honest limitations.

## Out of scope
Nationwide listing replication, proprietary Zillow/Redfin access without permission, guaranteeing all home features from incomplete data, full financial advice or mortgage approval, public directory approval as a prerequisite to independent distribution.

## 2026-12-16 — Decision-intelligence differentiation (supersedes generic search positioning)
**Competitive baseline (complements the existing decision-intelligence positioning):** A signed-out ChatGPT session can already interpret detailed home requests, display property results and maps, and discuss properties not actively for sale. These observed capabilities are a qualitative baseline, not a repeatable benchmark or proof of listing freshness. HomeLens must never claim that its value is simply natural-language search, cards, or a map.

**Core promise:** ChatGPT helps find homes; HomeLens helps users decide which home fits their life, with traceable evidence and explicit uncertainty.

**Product wedge / acceptance targets**
1. **Criterion memory in the active search session:** visible hard vs preferred requirements, editable priorities, and a change summary after conversational or direct edits. Persistence beyond a session is not promised in P0.
2. **Property fit report:** per criterion `met / unmet / unknown`, evidence source and observed date where available; source coverage and reasons for rank. View, patio, garden, garage, and other difficult-to-verify attributes must not be inferred from absent fields or promotional text.
3. **Side-by-side shortlist:** compare 2–3 candidates against the same criteria with disqualifiers and evidence gaps prominently displayed; no unsupported "best home" assertion.
4. **Trade-off simulation:** propose narrow, user-confirmed relaxations and show exactly which additional *eligible* homes become candidates. Never alter required filters behind the scenes.
5. **Living-fit context:** contextualize practical costs, commute and amenities with documented assumptions and trustworthy providers when available. In P0, missing enrichment must display "not verified" rather than invented lifestyle scores.

**Activation moment:** After a natural-language search, within the same ChatGPT conversation a user should be able to change one priority and immediately understand *why* the top candidates changed. A generic list/map alone fails the HomeLens acceptance gate.

**Provider realism:** RentCast one-request smoke-test returning one record proves only adapter connectivity, not completeness, status freshness, photo rights, property inventory, or live listing availability. Separate source-backed facts from inferences. Supply an explicitly labeled fixture demo when API quotas or data coverage prevent a repeatable live walkthrough.

**Evaluation:** Run side-by-side tasks against baseline ChatGPT without HomeLens for buy, rent, sparse inventory, and contradictory constraints; record whether HomeLens yields an editable constraint trace, criterion-level provenance, a verified shortlist comparison, and reproducible trade-offs. Do not assert superiority until tests demonstrate it.

**Delivery boundary:** Finish the core decision loop before expanding to crime, schools, bespoke neighborhood scoring, user accounts, or more listing providers. Where evidence is unavailable, the right answer is "unknown."

## Data trust as product-level P0 (2026-12-16)
HomeLens differentiates through **trustworthy listing evidence + decision intelligence**. A generic property search, even with a map, is insufficient. Before evaluating "fit," the app must make the underlying listing data intelligible and qualify its reliability.

- Sanitize and validate provider payloads; distinguish invalid, missing, and conflicting attributes.
- Preserve source identity and status evidence. Show **provider-reported**, **verified**, **unknown** and **contradictory** availability correctly; never infer status from a successful API fetch.
- Separate listing update/verification timestamps from time of retrieval. Display truthful freshness/coverage warnings, especially with quota-limited or truncated results.
- Deduplicate conservatively and keep property, unit and listing-event identities distinct.
- Present user-relevant unknowns alongside matching results, not just in diagnostics.
- Acceptance: with stale, contradictory, missing or truncated fixture data, HomeLens does not describe the inventory as complete or confirmed active, and does not award matching credit for unsupported characteristics.
- Longer-term: authorized multi-source reconciliation and revalidation. Do not promise provider-independent factual accuracy with one source.

The product should not imply knowledge of Hiring Cafe's proprietary implementation; data normalization and freshness are an observed competitive-quality benchmark to investigate.


## 2026-12-16 — Live ChatGPT decision-widget acceptance findings

ChatGPT Desktop successfully invoked `preview_home_search`, `evaluate_property_evidence`, and `compare_property_evidence` through the HomeLens Enhanced MCP tunnel. Screenshots of this test exposed three P0 user-facing regressions.

- **Criteria parity across tool calls:** Evaluation/comparison widgets must render the criteria actually supplied to that tool (target, importance, order, identity), never a disconnected set of demo defaults. Cross-turn continuity depends on the calling ChatGPT model passing the same criteria again; the MCP server remains stateless and must not claim persisted search memory.
- **Decision comparison:** For 2–3 supplied candidates, show properties as comparable columns and criteria as compact rows. Surface differences and hard-requirement unknowns without burying them in repeated text. Source details and next verification actions may expand on request.
- **Provenance language:** `verified` in the internal deterministic decision status means a sourced observation meets a declared numeric criterion; it is **not independent real-world verification**. The product UI must say “source-supported” or otherwise clearly distinguish user-provided scenario claims, provider observations, independently inspected proof, and unknowns. In particular, descriptions of photos that the system has not examined cannot prove a Bay Bridge view.
- **Acceptance:** Replaying the Oakland five-must-have scenario shows five must-haves in preview, evaluation and comparison; both homes are visible in the comparison matrix; Property A's bridge view remains unknown; Property B's reported photo evidence is not asserted independently checked; no live listings or provider calls are fabricated.
- **Deployment:** Changes to the widget require a rebuild and local MCP-server restart; ChatGPT may cache registered widget assets, so confirm the displayed version before accepting the live result.


## Host-adaptive UI (2026-12-16)

- **One decision engine, multiple visual shells.** The MCP core remains host-agnostic. The embedded widget uses supplied host theme, font and appearance tokens (ChatGPT in ChatGPT, Claude in Claude), while a future standalone website may use HomeLens-branded design tokens. Do not hardcode a ChatGPT identity by name when the host protocol provides capabilities.
- **True host-contained responsiveness.** Fill the actual width of the host-provided widget frame; do not claim control over ChatGPT's surrounding chat-column width. Where supported, offer a fullscreen/expanded mode via the MCP display-mode protocol. At narrow widths, stack comparison per criterion so every property remains visible without horizontal scrolling; in expanded views use columns.
- **Decision-first layout.** In comparisons, maximize result area and collapse the long editable-criteria panel behind an accessible toggle. Preserve all criteria and allow edits without data loss. Avoid oversized empty map placeholders when no verified coordinates exist.
- **Accessibility and confidence:** native buttons, clear focus and labels, readable light/dark contrast, explicit source-supported versus independently verified wording, and expandable provenance.
- **Acceptance:** test inline narrow frame and expanded wide frame, light/dark host context, 2- and 3-property comparisons, criteria toggle, and no hidden off-screen candidates. Host adaptation is subject to capabilities exposed by ChatGPT and Claude; don't imply either host guarantees full-screen availability.


## Product-direction decision — native host UI, specialized evidence engine (2026-12-16)

**Decision:** ChatGPT (and eventually Claude) should handle ordinary conversational presentation, source links, maps and generated interactive controls where available. HomeLens must not duplicate those generic capabilities solely to display its own branded search page. The HomeLens value proposition is reliable, reproducible property evaluation: retained user constraints, explicit source provenance, evidence confidence, conflicts, changed observations, decision trade-offs and a verification plan.

**Core versus Enhanced boundary:** HomeLens MCP tools remain the accountable decision layer. Structured, host-renderable outputs should be the default; reserve a custom MCP widget for a genuinely differentiated interaction that the host cannot render adequately, such as a claim-by-claim comparison or evidence inspection. The existing large search widget is a test prototype, not the mandatory product interface. A standalone HomeLens website may have its own branding later, and Claude should use native Claude styles if a supported host UI is built.

**User-observed test:** In ChatGPT Desktop, both the custom HomeLens preview and ChatGPT's own dark-themed editable search controls were demonstrated. The custom preview showed the correct five mandatory Oakland requirements but still appeared as a separate large light-themed page inside dark ChatGPT. This demonstrates MCP invocation and criteria handling, **not** parity with host-native styling, responsive comparison or superior experience.

**Data and UX rule:** Never restrict ChatGPT's ordinary allowed search/discovery merely to force a HomeLens-branded UI. Synthetic/no-provider tests are explicitly fixture tests, not the full product experience. Do not claim Enhanced can see ambient ChatGPT web or listing results; handoff must be explicit. Every user-facing evidence status must distinguish a report from independently verified property facts.

**Acceptance gate:** Demonstrate the same source-permitted real-property task without and with HomeLens, score source-backed precision, requirement preservation, useful verification actions, decision reproducibility and user effort. If no measurable benefit emerges, trim the feature rather than build more UI.

## 2026-12-17 — Product discovery decision and delivery acceptance

**Original brief remains authoritative:** ChatGPT plugin to find US homes with arbitrary user criteria, regardless of whether they are currently for sale. The differentiated user experience is more important than additional architectural scaffolding.

**Baseline observations:** In three paired user-run scenarios (Oakland Bay Bridge/outdoor view P01, Sacramento accessible primary suite P02, Chicago true-cost rentals P04), ordinary ChatGPT already supplied relevant sourced homes, photographs, maps, comparison tables and uncertainty notes. P01 revealed potentially stale or mis-associated facts; P02 showed that single-story is not equivalent to a fully step-free route; P04 demonstrated ambiguous and differently scoped mandatory-fee totals. These are hypotheses for targeted validation, not measured HomeLens superiority.

**Product definition:** HomeLens is an evidence-aware US home finder inside ChatGPT. It accepts user-controlled Must / Good to have / Not needed priorities, normalizes explicit source observations, computes deterministic eligibility and explainable preference fit, and provides consistent refinable property results.

**Functional contracts**
1. **Criterion ownership:** Preserve original user text, typed comparable numeric criteria where possible, and qualitative requirements without assuming a simple keyword proves them. Each criterion has stable identity, importance and optional explicit preference weight. Ignore Not needed criteria in eligibility and score.
2. **Source integrity:** Each observed field retains publisher, source record ID and true observation timestamp; source links and photos belong to the correct property. Unknown or conflicting claims never receive positive match credit. The caller's observation time is not a provider-update timestamp or independent inspection.
3. **Eligibility:** Required source-supported thresholds yield eligible; required missing/qualitative verification yields needs-verification; a known requirement failure yields known mismatch; invalid property identity yields excluded. Always distinguish source-reported support from independent verification and do not misstate active market status.
4. **Preference fit:** Compute (source-supported preference weight / total configured preference weight), with unresolved weight reported separately; unweighted preferences count as one. No preference weights means score null, not 100%. These figures are NOT accuracy, confidence or likelihood of user satisfaction. A hard mismatch never outranks an eligible property.
5. **Refinement:** Re-evaluate immutable property observations whenever a priority/weight changes; no rediscovery is needed for purely local re-ranking. Conversational and UI changes must eventually share versioned criteria; a UI mock or schema alone does not fulfill this.
6. **Presentation:** Sourced clickable property identities, sorted eligibility groups, preference score explanation and criterion-level evidence/unknowns; use native ChatGPT cards/maps where effective. A custom widget is justified only for meaningful direct user interaction.
7. **Discovery:** A ChatGPT host source search must explicitly pass sourced candidate observations into the MCP tool, or an authorized provider adapter must independently retrieve them. MCP has no ambient access to host browsing results. No synthetic real listings and no unverified availability promises.
8. **Cost arithmetic:** When rental totals are offered, separate monthly mandatory, optional, one-time and annualized costs with source provenance; reconcile displayed subtotals before asserting budget eligibility. Unreported mandatory costs keep eligibility unresolved.

**Evidence-based acceptance demo:** A real P01-like home search in ChatGPT, credible sourced candidate handoff, ranking based on immutable observations, a changed Must/Prefer/Open criterion resulting in deterministic reordering, explanation of why each candidate moved, and no falsely verified view/availability. P02/P04 become focused regression scenarios for qualitative/financial unknowns. Do not call a source-handoff evaluator a complete autonomous discovery engine.

**Out of scope for the immediate release, but preserve module boundaries:** additional providers, persistence, automatic monitoring, separate map platform, neighborhood scoring, accounts and standalone web application. See [product positioning](DIFFERENTIATION.md).
