# HomeLens handoff — 2026-12-15

**Source of truth:** live GitHub issues and PRs; this file is an orientation record.

## Product direction
- One installable HomeLens product: standalone skills-only **Core** and optional MCP-powered **Enhanced**.
- Enhanced inherits Core's criteria and evidence semantics. Custom interactive UI is **P0**; the current widget is only a foundation and has **not** been validated inside ChatGPT.
- Core can use available authorized ChatGPT home-search tools without HomeLens hosting, an MCP server, or RentCast. If none are available, it must say so. No fabricated inventory.
- The Core plugin package is `plugins/homelens`, with evaluation cases under `tests/evals`. A single combined plugin with optional MCP connection is the target; no invented endpoint or registered app ID.

## Delivery state
- HL-001 merged: repository foundation and agent workflow.
- HL-002 PR #11 merged: MCP source and widget foundation; **host smoke verification outstanding**.
- HL-003 PR #12 merged: RentCast endpoint, schema, rights and billing research. **No authenticated live provider calls** have been verified.
- HL-010 PR #13: Core package and modular Enhanced-first UX roadmap; now reconciled with HL-003's provider research.
- HL-004 provider repository remains optional and should not block standalone Core or the P0 UI.

## Constraints
- Provider data and photo rights must be respected, and any live paid API adapter needs an explicit hard usage budget.
- Never commit or expose RentCast API keys.
- No hosted CI and no automatic merges; owner reviews and merges PRs.
- No hiring-related descriptions in repository documents.
