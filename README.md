# HomeLens

**A ChatGPT-first, MCP-powered US home-discovery application.** Find homes to **buy or rent**, understand the criteria ChatGPT interpreted, explore meaningful near matches, and evaluate what living there would actually mean.

> Traditional real-estate search shows you where homes are. HomeLens helps you understand what living there would actually mean.

## Status
**Foundation / pre-implementation.** The repository currently establishes product, engineering, research, testing, and delivery contracts. No live property lookup, deployed MCP service, or validated client UI is claimed yet.

## Quick links
- [Navigation](INDEX.md)
- [Product spec](docs/product/SPEC.md)
- [Architecture](docs/architecture/OVERVIEW.md)
- [Milestones](docs/delivery/MILESTONES.md)
- [Roadmap](docs/delivery/ROADMAP.md)
- [Testing plan](docs/quality/TEST_PLAN.md)
- [Discovery evidence](docs/research/INDEX.md)
- [Agent working contract](AGENTS.md)
- [Decision log](docs/decisions/LOG.md)

## Product pillars
1. **Conversational discovery:** natural language with visible, editable criteria.
2. **Explainable trade-offs:** hard constraints, weighted preferences, exact/near/unknown distinctions.
3. **Location intelligence:** synchronized maps, nearby places, verified routes and provenance.
4. **Financial clarity:** rental total cost and illustrative purchase monthly payment.
5. **Provider-independent data:** RentCast first; authorized additional sources later.

## Delivery
Hamed Nilforoshan's Hiring Cafe take-home is due **2026-12-27**. A complete **ChatGPT** experience is the acceptance target. Claude support is an architectural extension, not a substitute for ChatGPT functionality.

## Tech direction
TypeScript, MCP, React, pnpm workspaces, Zod, Vitest. Actual runtime/host-specific integration is subject to a short spike and verification.

## Contributing
See [CONTRIBUTING.md](CONTRIBUTING.md). Do not commit API secrets, copyrighted listing datasets, or fabricated customer interviews.

## License
See [LICENSE](LICENSE). Provider data, imagery and external datasets are governed by their own licenses.