# HomeLens Agent Contract

Read [INDEX.md](INDEX.md) and the relevant focused documents before edits. This is a lightweight spec-driven workflow inspired by prior IfLet practices, **not** an uninstalled AgentOS/BMAD dependency.

## Nonnegotiable rules
1. **ChatGPT is the default and primary delivery client.** Claude is separate and may initially render shared UI, but must never dictate ChatGPT design.
2. **One canonical domain contract.** Client adapters and external providers depend on shared application/domain interfaces, not vice versa.
3. **Provider-neutral data pipeline.** Normalize RentCast into HomeLens models. No mandatory persistent storage in v1. Preserve provenance, permissions, unknowns, and listing freshness.
4. **Never invent facts.** Distinguish verified, contradicted, unknown; never claim simulated interviews are real, or mock listings are live.
5. **Hard invariants stay hard.** Do not mix buy/rent, show sold as active, or silently relax mandatory criteria.
6. **Data rights first.** Never persist/redistribute provider data beyond permitted use. No secrets or unauthorized photos in Git.
7. **Tests for material behavior.** Change contracts/specs, implement, test, then update tickets and decision log.
8. **Small PRs.** Branch from latest develop; feature/HL-###, fix/HL-###, chore/HL-###, spike/HL-###. PR to develop; main holds validated milestones.
9. **No false progress.** Mark unimplemented designs as proposed, not complete. Explicitly record blockers and verification steps.
10. **No speculative architecture inflation.** Create an interface where it protects an actual boundary; do not implement unused adapters or databases.

## Work loop
Read issue + linked spec -> record acceptance criteria -> implement minimal vertical slice -> unit/integration checks -> review contract/data compliance -> PR -> merge verified work -> reconcile docs and ticket.

## Definition of Ready
Problem statement, scope, dependencies, validation approach and acceptance criteria exist.

## Definition of Done
Acceptance criteria verified; tests and docs updated; no secret or rights violation; relevant product and engineering decisions recorded; PR reviewed and merged.

## Agent specialization
Use roles as review lenses, not competing autonomous sources of truth: Product (outcomes), Architect (boundaries), Engineer (implementation), QA (proof), Research (evidence). AGENTS.md and docs remain authoritative.