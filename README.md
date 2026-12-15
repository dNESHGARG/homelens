# HomeLens

**One installable ChatGPT home-discovery plugin, with standalone Core and optional Enhanced capabilities.** Discover US homes to buy or rent, edit criteria, understand evidence and trade-offs, and eventually use a first-class interactive search UI.

> Traditional real-estate search shows you where homes are. HomeLens helps you understand what living there would actually mean.

## Two capabilities, one product

- **Core (standalone):** Portable plugin under [`plugins/homelens/`](plugins/homelens/), with skills that interpret requests, find homes using available authorized ChatGPT tools, distinguish must-haves from preferences, and surface confirmed, near and unverified candidates. **No HomeLens hosting, RentCast key, or MCP service is required.**
- **Enhanced (optional, P0 UI):** MCP-powered interactive search interface: editable checklist, home cards, map, verified vs unknown requirements and comparisons. It **extends Core** and requires an MCP connection for custom widgets, but can use authorized sources independently of RentCast.

The provider adapter is pluggable; RentCast is optional, not a default requirement. Without access to a live search source, HomeLens does not fabricate property results.

## Status
The Core manifest and skill are authored, with reusable evaluation scenarios. The existing MCP server and preview widget are **source foundations**, not validated live ChatGPT integration. Full custom UI and combined plugin installation remain in progress. Do not mistake source delivery for a successfully installed public plugin.

## Quick links

- [Installable Core package](plugins/homelens/README.md)
- [Product spec](docs/product/SPEC.md)
- [Architecture](docs/architecture/OVERVIEW.md)
- [Milestones](docs/delivery/MILESTONES.md)
- [Roadmap](docs/delivery/ROADMAP.md)
- [Agent working contract](AGENTS.md)
- [Testing plan](docs/quality/TEST_PLAN.md)

## Engineering principles
One normative criteria/evidence contract with parity tests across the skill and typed Enhanced runtime; provider interfaces remain optional. ChatGPT is primary; other clients may add adapters later. No CI or auto merge. Never commit provider credentials or claim sources that were not used.

## License
MIT for HomeLens source; external listing data and images retain their own license restrictions.
