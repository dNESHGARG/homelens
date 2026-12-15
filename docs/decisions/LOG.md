# Architecture & Product Decision Log

## 2026-12-15 — D001: ChatGPT-first delivery
**Approved.** ChatGPT is the default and canonical client. MCP enables secondary hosts. Claude has a separate adapter and entry point, initially sharing UI primitives; no requirement to weaken ChatGPT for parity.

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

## 2026-12-15 — D008: Owner-reviewed PRs without hosted CI
**Approved.** No GitHub Actions or CI gating. Agents perform applicable local checks, document limits, open PRs and leave review/merge to the repository owner.

## 2026-12-15 — D009: Public repository independent of hiring context
**Approved.** Product docs, roadmap, and README describe HomeLens as a standalone project with no hiring assignment, named interviewer, or take-home deadline.

## Open
Map provider/runtime choice, real-estate API media coverage, actual listing rights, hosting and host capability verification, precise P0/P1 limits based on spike results.