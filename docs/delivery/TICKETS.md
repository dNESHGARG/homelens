# GitHub issue system

## Types
- **Epic**: outcome spanning features; parent issue links to children.
- **Feature**: user-facing behavior with measurable criteria.
- **Bug**: deviation from expected/approved behavior; include reproduction, expected/actual, severity.
- **Chore**: necessary engineering work with verifiable output.
- **Spike**: time-bounded investigation, question, evidence, decision and follow-up implementation tickets.

Use issue titles `[HL-###][type] Title`. GitHub's numeric issue ID is authoritative for links; `HL-###` is a human-readable work identifier and must be unique. Prefer GitHub labels `type:epic`, `type:feature`, `type:bug`, `type:chore`, `type:spike`, `priority:p0` etc when configured.

## Lifecycle
Backlog -> Ready -> In progress -> Review -> Done / Blocked. Use GitHub Issues/Projects for operational status; the roadmap describes outcomes, not live ticket status.

## Each issue
Problem, type, milestone, linked source spec, dependencies, acceptance criteria, validation, data/host considerations. Spikes report findings not speculative implementation.

## First epic candidates
HomeLens foundation; live search/data provider; ChatGPT embedded UX; ranking/criteria; mapping & context; quality & release readiness.

## Process
No invented issues or test results. Record PR links and locally executed verification when available. Owner reviews and approves PRs; no CI or automated checks are prerequisites for review or merge.

## Next implementation tickets (proposed, not yet created)
1. **[HL-###][feature] Criterion edit trace:** persist state within the session; show exact delta and unchanged filters. Acceptance: "prioritize view" modifies only specified priority.
2. **[HL-###][feature] Per-home evidence breakdown:** source/date/unknown and grouping. Acceptance: missing garage/view fields never become `met`.
3. **[HL-###][feature] Decision shortlist:** compare 2–3 homes using identical snapshot and criteria. Acceptance: explain verified trade-offs and lack of evidence.
4. **[HL-###][feature] Bounded relaxation preview:** user-opt-in counterfactual with new eligibility count qualified by coverage.
5. **[HL-###][chore] Honest inventory coverage:** propagate request quota, truncation, status confidence and fixture labels to UI.
6. **[HL-###][test] Baseline differentiation suite:** buy/rent/sparse/refinement tasks against signed-out ChatGPT; artifact-based observations; no untested claims.

Priority sequence: trust/coverage -> criterion audit -> evidence breakdown -> shortlist -> relaxation -> baseline evaluation. Replace `HL-###` with unique IDs when creating issues.

## Additional data-trust candidate tickets (proposed, not yet created)
1. **[HL-###][feature] Quality metadata contract:** distinct source update, fetch and verified-active timestamps; availability confidence and coverage warnings.
2. **[HL-###][feature] Provider sanitation & quarantine:** schema/units/status validation and safe rendering; preserve recoverable partials.
3. **[HL-###][feature] Conservative identity & conflict handling:** distinct property/unit/listing; explicit conflicting observations; no address-only merging.
4. **[HL-###][test] Data quality fixtures + metrics:** stale-but-recently-fetched, unknown update time, duplicates, contradictory status, bad units, missing fields and truncated inventory.
These are prerequisites for trust-sensitive fit explanations, not a requirement to add another provider.

## Approved P0 source-independent pipeline (created 2026-12-18)
HL-021 [#48](https://github.com/dNESHGARG/homelens/issues/48) raw ingestion → HL-022 [#49](https://github.com/dNESHGARG/homelens/issues/49) extraction → HL-023 [#50](https://github.com/dNESHGARG/homelens/issues/50) identity → HL-024 [#51](https://github.com/dNESHGARG/homelens/issues/51) reconciliation → HL-025 [#52](https://github.com/dNESHGARG/homelens/issues/52) canonical projection → HL-026 [#53](https://github.com/dNESHGARG/homelens/issues/53) benchmark. Each ticket is planned, depends on cumulative #45 for existing implementation, and has testable scope. See [design](../architecture/INGESTION.md); no provider integration or model billing authorized.
