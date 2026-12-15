# Contributing to HomeLens

## Workflow
- Open or reference an issue with type, milestone, priority and measurable acceptance criteria.
- Create branches from up-to-date `develop` using `feature/HL-###-slug`, `fix/HL-###-slug`, `chore/HL-###-slug`, or `spike/HL-###-slug`.
- PR into `develop`; promote verified milestone releases to `main`.
- Include summary, tests run, screenshots for UI changes, data-rights considerations and spec/decision links.
- Open small PRs for the repository owner to review and approve. Record checks that were run locally and any gaps; no GitHub Actions or CI pass is required. The agent does not merge without owner approval.

## Engineering
Prefer small modules, constructor DI, typed contracts, validation at external boundaries and deterministic ranking. Avoid platform-specific logic in domain packages. Mock external providers in unit tests.

## Security and ethics
Never add API keys, live licensed listing dumps, personal financial details, or identifying customer interview notes without consent. Synthetic fixtures must be clearly labeled.

## Scope control
An issue should connect to a milestone, product behavior, architectural capability or quality requirement. Avoid documentation theater.