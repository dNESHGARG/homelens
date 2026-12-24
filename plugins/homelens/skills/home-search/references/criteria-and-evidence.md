# HomeLens criteria and evidence contract (v0.1)

This reference is shared behavior for Core and future Enhanced adapters, not provider-specific API documentation.

## Structured criterion

- `id`: stable within a conversation, e.g. `bedrooms`, `view`, `garage`.
- `userText`: original requirement in the user's words.
- `target`: typed value/range or descriptive requirement.
- `importance`: `must` | `prefer` | `open`.
- `sourceSupport`: `queryable` | `evaluable` | `not-evidenced`.
- `evidence` (per listing): `confirmed` | `contradicted` | `unknown`; include a source reference and observed date whenever possible.

`minimum of three bathrooms` = `bathrooms >= 3` and `must`. `3–4 bedrooms` = inclusive range [3, 4] unless user clarifies a different intent. `2,000+ square feet would be ideal` = `prefer` threshold 2,000, **not** a must-have. `at least two-car garage` = `must`, evidence likely unavailable for some sources. Sunset bay view = descriptive requirement, source verification needed.

## Eligibility partition

1. Known contradiction to a **must** -> `near` (include the violated constraint and magnitude if measurable).
2. No known contradiction, at least one **unknown must** -> `needs-verification`.
3. All musts **confirmed** -> `confirmed`.

Preferred items influence ordering/explanations but never change the partition. If the user explicitly relaxes a must, preserve the prior version as history and state the relaxation.

## Claim ledger and decisions

Each material claim may have multiple independent observations: criterion ID, support/refute polarity, direct/inferred strength, provider, evidence reference/URL, observed time and short explanation. `verified` requires direct support without refutation; `contradicted` requires direct refutation without support; `conflicting` preserves opposing observations; `inferred` never satisfies a must-have; `unknown` means no usable evidence. The typed evaluator in `packages/domain/src/evidence.ts` is the Enhanced implementation of this rule.

Display verified musts / total musts as evidence coverage **not** an AI fit score. Separate physical-property records and historical sales from active listings; unknown sale availability must never be scored as an active offer.

## Provenance

Never convert unverified photo-based inference into factual confirmation. Active availability is time-varying and requires a source timestamp or explicit freshness caveat. If a connected provider lacks a field, mark it unknown rather than silently relaxing that constraint.

## Follow-up example

Initial: buy, North Bay, 3–4 beds, 3+ baths, preferred 2000+ sq ft, minimum 2-car garage, waterfront sunset preference, user-defined neighborhood qualities.

User says "actually four bathrooms" -> change **only** baths to 4+; preserve buy, North Bay, beds, size preference, parking, view and neighborhood requirements.
