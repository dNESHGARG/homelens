# Matching, ranking & relaxation contracts

## Invariants
Transaction (buy vs rent), source availability and listing identity are not weighted preferences. Wrong-mode and inactive listings are ineligible for active results.

## Evaluation state
For each criterion, record `met | unmet | unknown` with source and supporting observation. Unknown must not score as a verified success or definite failure.

## Groups
- **Exact:** all hard requirements verified met.
- **Near:** known, bounded violation of hard requirement; independently marked and not silently accepted.
- **Needs verification:** potential match with unknown material requirement.
- **Excluded:** wrong transaction, inactive or disallowed.

## Weights
User chooses 0–5 importance for preferences. A preliminary transparent score is `sum(weight * satisfaction) / sum(weight)`, over *known* measurable criteria, shown together with evidence coverage and unknown criteria. Missing evidence should not inflate fit; do not report score without enough evidence. Criteria evaluation must document satisfaction functions (e.g. commute time, price deviation).

## Relaxation planner
Query or evaluate specific bounded relaxations (e.g. 2.5 vs 3 baths, +5% price when explicitly permitted), count additional eligible inventory where query coverage permits, suggest changes without mutating saved criteria. Never make a sold home a near match.

## Tests
Weight order stability, tie breaking, unknown handling, zero weights, hard invariants, bounded relaxation, pagination and cross-mode leakage.