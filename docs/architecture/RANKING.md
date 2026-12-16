# Matching, ranking & relaxation contracts

## Invariants
Transaction (buy vs rent), source availability and listing identity are not weighted preferences. Wrong-mode and inactive listings are ineligible for active results.

## Evidence assessments vs listing eligibility

The new typed evidence ledger is `packages/domain/src/evidence.ts`. A structural property or historical sale never proves current listing availability. Direct source-supported claims can be verified; negative evidence can contradict a criterion; opposing observations form a conflict; indirect evidence remains inferred. Date/reference attribution is required to count evidence. A known mismatch and missing evidence are separate flags.

Do not turn verification coverage into a fabricated fit percentage; it is **verified hard criteria / total hard criteria**. A preference score, if added later, must define each satisfaction function, source coverage and tie-breaking, and never override hard eligibility.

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