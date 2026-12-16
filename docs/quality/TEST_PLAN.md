# HomeLens Test Plan

## Competitive baseline

Use [baseline benchmark](BASELINE-BENCHMARK.md) to compare 20 controlled search/decision tasks with ordinary ChatGPT. The user-observed incognito response is a capability baseline, not proof of accuracy or an evaluated HomeLens advantage.

## Unit
- Canonical mappings and validators with synthetic, rights-safe fixtures.
- Claim-level positive/negative attribution, conflicts, inference vs verification, dated provenance, mismatch vs unknown, stable evidence coverage and deterministic outputs.
- Sale/rent filtering; active vs sold/pending exclusion.
- Criteria state deltas and hard/soft preference logic.
- Ranking deterministic across ties/unknown/missing data/zero weights.
- Mortgage amortization and recurring-cost components including edge cases.

## Contract
- Provider failure, missing fields, pagination, quota limits, stale listings, duplicate IDs.
- MCP input/output schema, client-independent tool contracts.
- Provider mappings from sanitized synthetic responses; no unauthorized raw live datasets.

## Integration
- RentCast sandbox/live smoke checks only with authorized key and bounded calls.
- End-to-end ChatGPT tool invocation and widget actions; UI pin/card/filter sync.
- Claude checks only after ChatGPT flow passes and capability support verified.
- Provider failures should return useful partial/error state, never fictitious listings.

## UX and accessibility
Keyboard navigation, responsive/narrow ChatGPT pane, readable match/unknown states, map fallback, loading and zero-results states. Maps and photos must not be sole information carriers.

## Data integrity / security
- No keys in output or repo.
- Source attribution and permissions.
- No wrong transaction types, inactive listings, or fabricated neighborhood/crime/school claims.
- No storing licensed API response dumps by default.

## Local testing and release readiness
Run applicable local tests when feasible, validate journeys J1–J5, review source rights, and document reproduction instructions and known limitations. Record actual results and any untested cases in PR descriptions. Do not configure or require hosted CI or automated GitHub checks.