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
