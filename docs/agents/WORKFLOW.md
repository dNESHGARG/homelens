# Lightweight spec-driven workflow

We deliberately use a small, inspectable process rather than treating BMAD or AgentOS as magic.

1. **Discover** — research evidence or user report, status/uncertainty.
2. **Define** — update product spec and user journey, record decision.
3. **Decompose** — epic/feature/chore/spike/bug with acceptance criteria.
4. **Design** — interfaces and dependency direction where material.
5. **Implement** — small branch, reviewable change.
6. **Verify** — automated tests + manual ChatGPT journey.
7. **Reconcile** — update issue, milestone and decision log; merge verified PR.

## Role lenses
Product: outcome and non-goals. Research: primary evidence. Architect: correct boundaries. Engineer: minimal working code. QA: falsifiable acceptance tests. Delivery: reproducible artifact and honest status.

Do not create an autonomous agent hierarchy or generate endless specs. One ticket should have one owner of truth; reference documents rather than duplicate them.