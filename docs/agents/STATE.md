# HomeLens handoff — 2026-12-16

GitHub issues/PRs remain the source of truth.

## Product architecture
- One HomeLens plugin, standalone skill-based Core and optional MCP-powered Enhanced, with matching behavioral criteria/evidence contracts.
- P0 Enhanced UX includes interactive edit of must/prefer/open, cards, match groups, map and comparison. RentCast is **not required** to build Core or the UI. Never invent listings, photos, locations or routes.

## Current work
- PR #13 HL-010 merged into develop: Core plugin package, shared behavior, modular roadmap.
- HL-006 initial interactive UI slice is being delivered from `feature/HL-006-interactive-criteria-ui`. Local criteria edits, buy/rent toggles, summary, matching-state empty views, and honest map placeholder implemented. **No live listing cards/map, server-side criteria persistence, or verified ChatGPT host integration yet**; this is a partial P0 delivery, not the complete ticket.
- HL-003 PR #12 research merged; RentCast integration still optional and no live API call claimed.
- HL-002 existing MCP tool/widget source needs ChatGPT-host smoke test.
- No CI, no automated merging or user secrets in Git.
