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

## Differentiation constraints (2026-12-16)
- Ranking is not synonymous with recommendation. Show hard-constraint eligibility, preferred-fit score and evidence coverage separately; do not hide a hard failure behind a high weighted score.
- Every displayed reason should point to a criterion, evidence value, provenance and observation time when available. The absence of a source field is `unknown`, including view, patio, garden and garage.
- Side-by-side comparisons must use identical criteria and compatible data snapshots; a candidate with sparse evidence must not rank confidently above an evidenced candidate merely because the denominator excluded unknowns.
- Priority edits must be auditable: show old and new weights, affected score components and stable unaffected criteria.
- Relaxation experiments must be counterfactual only until confirmed; distinguish newly eligible from newly found and distinguish provider-limited samples from actual market counts.
- If only one candidate is returned or pagination is truncated, avoid comparative superlatives or market-wide claims.

## Additional tests
- Changing one weight preserves all other constraints and changes scores deterministically.
- Missing view evidence cannot earn a "bay view" met state.
- Two candidates compared on same data/criteria generate consistent explanation.
- Scarce/quota-limited inventory cannot trigger "best available" assertions.
- Rental/sale availability uncertainty remains visible and prevents active-status claims.
