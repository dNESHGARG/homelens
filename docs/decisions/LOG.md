# Architecture & Product Decision Log

## 2026-12-15 — D001: ChatGPT-first delivery
**Approved.** ChatGPT is the required assignment client. MCP enables secondary hosts. Claude has a separate adapter and entry point, initially sharing UI primitives; no requirement to weaken ChatGPT for parity.

## 2026-12-15 — D002: One personal-account monorepo
**Approved.** Repository `dNESHGARG/homelens`, not IfLet organization. Source of truth and implementation in one repo.

## 2026-12-15 — D003: Buy and rent are first class
**Approved.** Transaction type explicit; separate listings and price semantics.

## 2026-12-15 — D004: Explainable preferences
**Approved direction.** Editable criteria, hard invariants, weights, near matches, unknown evidence and bounded opt-in relaxation.

## 2026-12-15 — D005: Source-agnostic data, live first
**Approved.** Normalize RentCast via adapter and unified repository interface without permanent storage. Future authorized providers and legally compliant aggregation remain possible.

## 2026-12-15 — D006: Research integrity
**Approved.** Simulated personas are not actual customer interviews. All hypotheses have provenance.

## 2026-12-15 — D007: Lightweight spec-driven engineering
**Approved direction.** `AGENTS.md` + `INDEX.md` + focused docs + issues + PRs + tests + decision log. Do not adopt full BMAD/AgentOS machinery until a concrete productivity gain is established.

## Open
Map provider/runtime choice, real-estate API media coverage, actual listing rights, hosting and host capability verification, precise P0/P1 limits based on spike results.

## 2026-12-16 — D008: Compete on decisions, not listing retrieval
**Approved direction.** Signed-out ChatGPT already provides a useful natural-language home search baseline. HomeLens' wedge is a traceable decision workflow: inspectable criteria and edits, evidence-backed property fit, side-by-side comparison, explicit unknowns and counterfactual trade-offs. Property cards, map and conversational parsing are table stakes. No superiority claim until a repeatable baseline comparison establishes it.

## 2026-12-16 — D009: Honest source limitations
**Approved direction.** A successful RentCast one-request smoke test establishes connectivity only. A one-item response, missing garage/history fields, unknown availability or possible truncation cannot support comprehensive inventory or active-listing claims. Fixture demonstration must be visibly labeled, never conflated with live listings. Prioritize confidence/provenance over artificially complete results.

## 2026-12-16 — D010: Data trust precedes decision intelligence
**Approved direction.** Treat listing sanitization, provenance, conservative deduplication, conflict detection and source-freshness visibility as P0 product capabilities. A new fetch is not a source update or independent activity confirmation. Distinguish quality, completeness, freshness and factual accuracy; measure what is observable and explicitly acknowledge unknowns. Authorized multi-source reconciliation is future scope. Do not portray impressions about Hiring Cafe as verified knowledge of its proprietary data pipeline.
