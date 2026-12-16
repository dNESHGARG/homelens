# HomeLens Test Plan

## Unit
- Canonical mappings and validators with synthetic, rights-safe fixtures.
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

## Release gates
CI passing, demo journeys J1–J5, source-rights review, README reproduction instructions and known limitations. Test evidence should be linked from PRs/issues.

## Data quality release checks (2026-12-16)
- Current fetch with stale source update must remain labeled stale / unconfirmed.
- No updated timestamp must remain unknown; no synthetic timestamp from fetch date.
- Duplicate sale/rental records, distinct units at same address, and conflicting statuses must not be merged or silently resolved incorrectly.
- Missing garage, view, garden or patio must not be treated as absent or present.
- Invalid units, implausible coordinates, negative prices and injected markup must be rejected, quarantined or safely sanitized as appropriate.
- Truncated and quota-constrained search must not claim market completeness.
- Quarantined/wrong-mode/inactive candidates never enter verified-active results.
- Regression reporting includes validation pass rate, field completeness and status-confidence coverage over labeled fixtures; do not claim real-world accuracy based on synthetic data.
