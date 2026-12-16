# Roadmap

| Horizon | Theme | Scope |
| --- | --- | --- |
| Foundation | Definitions + workflow | Repo, contracts, research traceability, tests |
| M1 | Working ChatGPT app | MCP, RentCast buy/rent, structured output |
| M2 | Differentiated UX | Criteria, weights, exact/near, map, cards |
| M3 | Publishable quality | Finance, context, CI, reproducible demo |
| Post-submission | Expanded intelligence | Routes/places, schools with licensing, reported incidents, richer affordability |
| Future | Multi-source & clients | Authorized Zillow/Redfin/MLS, provenance-aware aggregation, permitted persistence, Claude validation, independent website |

Features only become committed milestones when acceptance criteria and dependencies are understood. Post-submission roadmap is exploratory.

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
