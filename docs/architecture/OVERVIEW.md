# Architecture Overview
**Status:** proposed reference, implementation pending.

## Dependency direction
Clients (ChatGPT canonical, Claude independent) -> MCP server/host adapters -> application use cases -> domain contracts -> provider/repository interfaces. Infrastructure and source adapters implement interfaces, not vice versa.

## Search pipeline
Natural-language request -> typed MCP input -> criteria state -> search use case -> unified PropertyRepository -> provider query planning -> RentCast adapter -> validation/normalization -> eligibility + criteria evaluation -> weighted rank + near matches -> selective geo enrichment -> structured result -> ChatGPT UI.

## Boundaries
- `apps/mcp-server`: transport, tool discovery, UI resources; thin.
- `clients/chatgpt`: canonical host integration and UI composition.
- `clients/claude`: independent entry point; initially shares components.
- `packages/domain`: canonical entities and criterion/evidence contracts.
- `packages/application`: search, compare, alternatives orchestration.
- `packages/data`: repository contract and live aggregator abstractions.
- `packages/providers`: external APIs and their adapters.
- `packages/ranking`: pure, deterministic decisions.
- `packages/finance`: pure calculators.
- `packages/ui`: reusable presentation components, no provider-specific logic.

## Engineering decisions
TypeScript/pnpm, Zod validation, Vitest. No required database in v1. No premature duplicate hosts or implementation of stubbed adapters. Use server-side secret storage. Instrument API latency, normalization time, ranking time and data coverage.

Read [Data](DATA.md), [Ranking](RANKING.md), [Clients](CLIENTS.md) and the [Decision log](../decisions/LOG.md).