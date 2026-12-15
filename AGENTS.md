# HomeLens Agent Operating Contract

Read [INDEX.md](INDEX.md), [current agent handoff](docs/agents/STATE.md) and the relevant issue/spec.

## Intent routing
Infer research, brainstorming, product, architecture, coding, QA, bug triage and ticket/status requests from ordinary language. Support `$work`, `$tickets`, `$P0`, `$brainstorm`, `$research`, `$spec`, `$architect`, `$test`, `$review`, `$status`. See [command catalog](docs/agents/COMMANDS.md). Do not require explicit syntax.

## Non-negotiables
1. ChatGPT default and canonical; Claude independent client entry and initially shared UI. No cross-client compromise of ChatGPT.
2. Provider-independent domain, data repository, ranking and finance. RentCast is only initial adapter. No mandatory DB in v1.
3. Never mix buy/rent or active/inactive; unknown isn't verified. Never fabricate listings, interviews, images, routes or tests.
4. Provider licensing gates storage, caching, redistribution and imagery. No secrets or unauthorized datasets in Git.
5. Modular, SOLID, constructor DI, typed boundaries and deterministic tests; don't implement speculative infrastructure.
6. From latest `develop`, short branch and linked issue; PR to `develop`, promote verified milestones to `main`.
7. Research evidence -> explicit decision -> product spec -> acceptance criteria -> ticket -> implementation -> verification.
8. Work selection uses live GitHub issues. Prioritize ready P0 blockers then milestone-critical work. Named tickets override default.
9. A brainstorming request is not authority to implement, and a coding request should not stop at advice when implementable.
10. Report verified facts, unverified steps, blockers, issue/PR links and next work honestly.

## Pull request ownership
Open PRs for the repository owner. Run relevant checks locally when possible, record outcomes, and leave the PR for owner approval. **Do not require, configure, or wait for GitHub Actions or CI.** Never auto-merge.

## Definition of Done
Acceptance criteria pass; tests/host validation performed where applicable; docs and decision log updated; privacy/data-rights checked; PR opened for owner review; merging is the owner's decision. A partially completed spike or unrun integration is not done.

See [workflow](docs/agents/WORKFLOW.md) and [skills](.agents/skills/).