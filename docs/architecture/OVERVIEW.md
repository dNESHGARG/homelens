# HomeLens architecture — unified, extensible

**Decision (2026-12-18, HL-019):** One HomeLens plugin containing skills and one MCP connection. The same search contract is loaded by the server and the skill. Text fallback does not require a separate plugin or RentCast. This supersedes the December 15 standalone-skill deployment decision.

## Dependency direction

```text
plugins/homelens/skills/home-search (authoritative behavior)
               |                         (same rules)
        Authorized host discovery    HomeLens MCP tools + widget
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

The ChatGPT host may access web results and user-authorized connector outputs. The independently hosted MCP service **cannot** inspect those results unless the host/user explicitly supplies them. Build an input contract for dated, attributed claims and source URLs, validate on ingestion and retain unknown/conflicts; do not equate ChatGPT search results with automatically shared provider records. See [differentiation](../product/DIFFERENTIATION.md) and [baseline protocol](../quality/BASELINE-BENCHMARK.md).

## Component ownership

- `plugins/homelens/`: one installable HomeLens package, skill, shared search contract and MCP connection descriptor.
- `clients/chatgpt/`: P0 **custom** interactive HomeLens widget; high-quality editable criteria, matching, map and comparisons.
- `apps/mcp-server/`: MCP HTTP transport; thin wrappers around the same typed use cases; provider not required for supplied-evidence evaluation.
- `packages/domain/`: canonical criteria, listing, evidence and provenance models.
- `packages/application/`: search/refinement/compare orchestration for HomeLens.
- `packages/data/` and `packages/providers/`: optional live APIs and repository implementations.
- `packages/ranking/`: deterministic evaluation and matching, with explicit unknowns.
- `packages/ui/`: reusable UI components (host-specific adapters remain in `clients/`).
- `tests/evals/`: shared behavioral scenarios for HomeLens vs ordinary ChatGPT.

## Capabilities, not hard dependencies
- Authorized discovery uses available host tools; does not require RentCast or a separate plugin.
- HomeLens provides custom interactive UI through a reachable MCP Apps connection. This **does require an MCP service** when enabled, even if no RentCast provider is installed.
- Additional listing providers are plugged into the repository through interfaces; they are opt-in and can be left disabled.
- One product, one repo and one unified skill + MCP package. The direct tunnel connection also serves the shared search contract, without a separate skill installation. A plugin connection may require user authorization.

## Design invariants
Hard vs soft criteria, confirmed/near/needs verification partition, buy/rent separation, provenance, unknown evidence and non-discriminatory neighborhood evaluation remain the same across widget and source-attributed text. No fictional inventory, credentials in client output, or blind reliance on generative scoring.

## Acceptance
A single plugin delivers the workflow and UI without requiring RentCast. Source-attributed text is a graceful fallback, not a second product. Do not mark the unified package installed/host-validated until actual ChatGPT and Codex sessions are tested.

### Canonical state and presentation boundary (HL-018)
Authorized discovery -> staged begin/append -> pure validated reducer -> atomic workspace repository -> canonical revision snapshot -> host prose and widget. `begin_home_workspace` is non-rendering; `complete-discovery` marks a known handoff ready or explicitly partial; `show_home_workspace` renders once after staging. Legacy start is not exposed in the MCP tool registry. Reads do not revise user data. Host prose must use the snapshot order and evidence; it cannot be programmatically prevented from diverging. Later refresh is explicit, not a cross-message push guarantee.
