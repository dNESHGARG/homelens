# Agent workflow

This is a small spec-driven system, inspired by IfLet's document governance and Ambal's inferred task routing. It does not require a BMAD/AgentOS installation.

1. **Route** natural-language intent or explicit `$command`.
2. **Read** INDEX, STATE, live GitHub issues, linked spec and relevant files.
3. **Decide** highest-impact ready unblocked task; record assumptions and acceptance criteria.
4. **Execute** research/spec/design or branch/code/test based on actual intent.
5. **Verify** tests, host interaction if relevant, privacy/licensing and regression.
6. **PR / merge** only verified changes to `develop` and update issue/status.
7. **Handoff** next work, blockers and evidence. Do not pretend blocked external integration is complete.

Roles are lenses (Product, Research, Architect, Engineer, QA, Delivery), not separate agents producing competing requirements.