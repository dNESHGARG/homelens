# Intended workspace structure

```text
apps/mcp-server/              MCP transport, tools and hosted UI resources
clients/chatgpt/             canonical adapter, widget entry and host-specific behavior
clients/claude/              isolated secondary host module (not implemented yet)
packages/domain/             Property, Listing, Criterion and evidence definitions
packages/application/        search, compare and explore use cases
packages/data/               repository contracts; initial live implementation; later aggregation
packages/providers/          authorized data sources, beginning with RentCast
packages/ranking/            eligibility, evaluation, weights and relaxation
packages/finance/            mortgage and housing-cost estimates
packages/ui/                 shared React presentation
tests/fixtures/              synthetic fixtures only
docs/                         product, architecture, research, delivery, quality, decisions
.github/                      issue/PR templates and workflows
```

Directories represent intended ownership boundaries; placeholders do not imply implementation complete.