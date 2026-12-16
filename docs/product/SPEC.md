# HomeLens Product Specification
**Version:** 0.5 decision intelligence  | **Updated:** 2026-12-16  | **Status:** approved product direction; incremental implementation

## Purpose
Build a **ChatGPT plugin/app** for finding US homes that fit any user's criteria. It must work **inside ChatGPT**, not just as a backend or separate website. ChatGPT is the canonical experience. Same MCP core may support Claude via an independently replaceable client adapter.

## Differentiation and positioning
Ordinary ChatGPT can already show property listings, photos, maps, near matches and sold/off-market research without HomeLens. **HomeLens is a property decision and verification layer, not a generic search wrapper.** See [competitive baseline and product promises](DIFFERENTIATION.md). Prove benefit in controlled comparisons rather than assuming more UI or providers makes a better product.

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