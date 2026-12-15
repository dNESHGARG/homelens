# ADR — HomeLens agent command routing (2026-12-15)

**Decision:** Use repository-local agent skills and a concise AGENTS.md, not a heavy mandatory BMAD/AgentOS runtime. Agents infer intent automatically from natural language; explicit command vocabulary is convenient, not necessary. Live ticket and PR data lives in GitHub. The handoff file provides context only.

**Why:** preserve IfLet-style coherent spec/ticket workflow and Ambal-style automatic routing, while retaining portability across ChatGPT, Claude, CLI agents and future environments. Different hosts may require skill-file discovery configuration.

**Consequences:** skills are instructions, not a running background scheduler; actions depend on available tools, access and verification. Never claim full cross-agent auto-discovery without checking.