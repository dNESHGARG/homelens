# HomeLens architecture — Core-first, extensible

**Decision (2026-12-15):** One plugin/product, standalone Core and opt-in Enhanced capability. Enhanced **depends on** the Core behavioral contract; Core **never depends on** the HomeLens MCP server or RentCast.

## Dependency direction

```text
plugins/homelens/skills/home-search (authoritative behavior)
               |                         (same rules)
        Core ChatGPT native          Enhanced MCP tools + widget
        tools/response UI                    |
               |                       Host adapter
               |                            |
               +------ core criteria/evidence/use cases ------+
                                            |
                                  optional ListingProvider
                                            |
                              authorized sources (RentCast later)
```

A skill is portable guidance executed by the ChatGPT host, not a callable TypeScript package. Deterministic TypeScript types/evaluators in `packages/domain`, `packages/ranking` and `packages/application` implement/test the **same normative contract**; they cannot be directly invoked by an unhosted skill. Keep behavioral parity with shared evaluation fixtures rather than falsely claiming shared executable runtime.

## Evidence handoff boundary

ChatGPT Core may access web results and user-authorized connector outputs. The independently hosted MCP service **cannot** inspect those results unless the host/user explicitly supplies them. Build an input contract for dated, attributed claims and source URLs, validate on ingestion and retain unknown/conflicts; do not equate ChatGPT search results with automatically shared provider records. See [differentiation](../product/DIFFERENTIATION.md) and [baseline protocol](../quality/BASELINE-BENCHMARK.md).

## Component ownership

- `plugins/homelens/`: portable installable plugin, Core skill, evidence rules, eventual optional Enhanced connection descriptor.
- `clients/chatgpt/`: P0 **custom** interactive widget for Enhanced; high-quality editable criteria, matching, map and comparisons.
- `apps/mcp-server/`: optional MCP HTTP transport; thin wrappers around the same typed use cases; provider not required for preview.
- `packages/domain/`: canonical criteria, listing, evidence and provenance models.
- `packages/application/`: search/refinement/compare orchestration for Enhanced.
- `packages/data/` and `packages/providers/`: optional live APIs and repository implementations.
- `packages/ranking/`: deterministic evaluation and matching, with explicit unknowns.
- `packages/ui/`: reusable UI components (host-specific adapters remain in `clients/`).
- `tests/evals/`: shared behavioral scenarios for Core vs ordinary ChatGPT and Enhanced.

## Capabilities, not hard dependencies
- Core uses available authorized ChatGPT tools; does not require RentCast, a secret, an MCP connection or a separate HomeLens server.
- Enhanced provides custom interactive UI through a reachable MCP Apps connection. This **does require an MCP service** when enabled, even if no RentCast provider is installed.
- Additional listing providers are plugged into the repository through interfaces; they are opt-in and can be left disabled.
- One product, one repo and a **single installable skills-only Core package now**; upgrade to combined package when the MCP endpoint is real and supported. A plugin connection may require separate user authorization.

## Design invariants
Hard vs soft criteria, confirmed/near/needs verification partition, buy/rent separation, provenance, unknown evidence and non-discriminatory neighborhood evaluation remain the same across both modes. No fictional inventory, credentials in client output, or blind reliance on generative scoring.

## Acceptance
Core can be packaged and exercised independently. Enhanced can layer a working custom UI using the same behavior without requiring RentCast. Do not mark either installed/host-validated until an actual ChatGPT plugin session is tested.

### Canonical state and presentation boundary (HL-018)
Authorized discovery -> staged begin/append -> pure validated reducer -> atomic workspace repository -> canonical revision snapshot -> host prose and widget. `begin_home_workspace` is non-rendering; `complete-discovery` marks a known handoff ready or explicitly partial; `show_home_workspace` renders once after staging. Legacy start remains supported and explicitly partial. Reads do not revise user data. Host prose must use the snapshot order and evidence; it cannot be programmatically prevented from diverging. Later refresh is explicit, not a cross-message push guarantee.
