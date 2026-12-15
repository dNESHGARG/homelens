# HomeLens Product Specification
**Version:** 0.4 foundation  | **Updated:** 2026-12-15  | **Status:** approved direction, implementation pending

## Purpose
Build a **ChatGPT plugin/app** for finding US homes that fit any user's criteria. It must work **inside ChatGPT**, not just as a backend or separate website. ChatGPT is the canonical experience. Same MCP core may support Claude via an independently replaceable client adapter.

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
3. Live source-backed sale and long-term rental listings via RentCast initially; real status and provenance; clearly labeled mock mode for tests.
4. Match evaluation: confirmed, known mismatch, unknown. Exact = all hard constraints confirmed; near = explicit bounded misses; needs verification = material unknowns.
5. Deterministic weighted scoring + clear explanation; avoid arbitrary LLM score generation; show evidence coverage.
6. Photos only when licensed/available, with listing links. Interactive property cards and synchronized map from real coordinates.
7. Host a working MCP service and interactive ChatGPT UI. Publish/share instructions and repeatable demo, not an assumption of public directory acceptance.
8. Basic purchase mortgage payment and rental recurring-cost estimator with clearly labeled assumptions.

## P1 — stretch
Nearby points of interest (cafés, groceries, parks, BART/transit), verified walking/driving routes and commute estimates, comparable enrichment on shortlisted properties, more detailed property comparisons, affordability-first search.

## P2 — future
School data with methodology/assignment cautions; reported-crime layers with coverage/timeframe; richer walkability and environmental indicators; saved searches, cross-client profiles, dynamic source aggregation, compliant persistence, standalone web app, advanced rent-versus-buy scenario analysis.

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
Demonstrate a full **ChatGPT-native** buy and rent workflow with user correction, explainable results, map and evidence-aware comparisons. Public GitHub: reproducible build, deterministic tests, documented architecture and honest limitations.

## Out of scope
Nationwide listing replication, proprietary Zillow/Redfin access without permission, guaranteeing all home features from incomplete data, full financial advice or mortgage approval, public directory approval as a prerequisite to independent distribution.