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

### Canonical state and presentation boundary (HL-018 + HL-020)
Authorized discovery → submit_home_search → normalize and validate, evaluate canonical state, derive ready/partial status → publish one revision and widget payload atomically. Initial submission accepts the existing 100 saved source identity capacity rather than 12; missing manifest/trace, missing discovered fields, metadata-only candidates, unaccounted identities, evidence warnings, limited passes or caller limitation prevent a ready handoff. Outcome still does not prove market coverage. Legacy staged entrypoints are not exposed; their internal reducer and revision-checked append/refine remain for later enrichment. The host can choose not to call the tool or independently write inaccurate prose; it cannot be programmatically forced to use the widget. Later refresh is explicit.

## Source-independent data pipeline (owner-approved next increment, HL-021–026)
The existing supplied-record pathway remains the implemented compatibility boundary. The target is Data → HomeLens → Result: explicitly supplied raw evidence → validated retained envelope → provenance-linked extraction → semantic normalization → property/unit/listing-event identity → reconciliation → canonical decision projection. Discovery providers and host connectors are replaceable inputs, not the intelligence layer. The host may omit source content; the server has no ambient discovery access. Read the [ingestion architecture](INGESTION.md) for approved boundaries, security, migration, and acceptance; no new adapter or server-side model access approved.
