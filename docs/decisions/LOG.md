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
## 2026-12-16 — D010: Decision intelligence is the differentiator
**Approved direction.** A plugin-free anonymous ChatGPT trial produced listing candidates, maps, photos, near matches and sold/off-market exploration. These are baseline host capabilities, not proprietary HomeLens features. Prioritize accountable property decisions: explicit evidence, explainable classifications, user-controlled requirements and continuity. Controlled comparison is required before superiority claims.

## 2026-12-16 — D011: No ambient host-tool access
**Approved.** A HomeLens MCP server has no automatic access to results from ChatGPT's built-in searches or other plugins. Implement explicit source/evidence handoff where supported; use independently authorized APIs as optional enrichment. Protect user data and provider terms.

## 2026-12-16 — D012: Live provider validation is bounded
**Observed.** One successful budget-controlled RentCast property-record request returned one record with coordinates and bedroom data, but no garage or historical-sale fields; record availability remains unknown. Existing 40 local synthetic tests passed. Further live vendor requests require deliberate budget authorization.
