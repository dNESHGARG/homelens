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