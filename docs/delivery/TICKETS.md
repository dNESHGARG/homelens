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