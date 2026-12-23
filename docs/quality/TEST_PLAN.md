# HomeLens Test Plan

## Competitive baseline

Use [baseline benchmark](BASELINE-BENCHMARK.md) to compare 20 controlled search/decision tasks with ordinary ChatGPT. The user-observed incognito response is a capability baseline, not proof of accuracy or an evaluated HomeLens advantage.

## Unit
- Canonical mappings and validators with synthetic, rights-safe fixtures.
- Claim-level positive/negative attribution, conflicts, inference vs verification, dated provenance, mismatch vs unknown, stable evidence coverage and deterministic outputs.
- Sale/rent filtering; active vs sold/pending exclusion.
- Criteria state deltas and hard/soft preference logic.
- Ranking deterministic across ties/unknown/missing data/zero weights.
- Mortgage amortization and recurring-cost components including edge cases.

## Contract
- Provider failure, missing fields, pagination, quota limits, stale listings, duplicate IDs.
- MCP input/output schema, client-independent tool contracts.
- Provider mappings from sanitized synthetic responses; no unauthorized raw live datasets.

## Integration
- RentCast sandbox/live smoke checks only with authorized key and bounded calls.
- End-to-end ChatGPT tool invocation and widget actions; UI pin/card/filter sync.
- Claude checks only after ChatGPT flow passes and capability support verified.
- Provider failures should return useful partial/error state, never fictitious listings.

## UX and accessibility
Keyboard navigation, responsive/narrow ChatGPT pane, readable match/unknown states, map fallback, loading and zero-results states. Maps and photos must not be sole information carriers.

## Data integrity / security
- No keys in output or repo.
- Source attribution and permissions.
- No wrong transaction types, inactive listings, or fabricated neighborhood/crime/school claims.
- No storing licensed API response dumps by default.

## Local testing and release readiness
Run applicable local tests when feasible, validate journeys J1–J5, review source rights, and document reproduction instructions and known limitations. Record actual results and any untested cases in PR descriptions. Do not configure or require hosted CI or automated GitHub checks.

## Data quality release checks (2026-12-16)
- Current fetch with stale source update must remain labeled stale / unconfirmed.
- No updated timestamp must remain unknown; no synthetic timestamp from fetch date.
- Duplicate sale/rental records, distinct units at same address, and conflicting statuses must not be merged or silently resolved incorrectly.
- Missing garage, view, garden or patio must not be treated as absent or present.
- Invalid units, implausible coordinates, negative prices and injected markup must be rejected, quarantined or safely sanitized as appropriate.
- Truncated and quota-constrained search must not claim market completeness.
- Quarantined/wrong-mode/inactive candidates never enter verified-active results.
- Regression reporting includes validation pass rate, field completeness and status-confidence coverage over labeled fixtures; do not claim real-world accuracy based on synthetic data.

### HL-018 canonical workspace regression
Run `npm run check` and `npm run build:widget` without vendor calls. Validate normalized round-trip, exact tuple identity, CAS, isolated snapshots, TTL renewal, 29 identities / 25 full records / four metadata-only, rejection of premature staged display and false completion, explicit partial display at current revision, feature reports vs deck/compound/negative/conflicting and downstream recommendation consistency. On actual Codex/ChatGPT host, verify begin/append/complete/show sequence and compare widget revision to narrative; check all source-reported claims and unaccounted identities. Do not treat synthetic tests as host coverage proof.

HL-018 live audit follow-up: test live tool registry has begin (non-widget) and show (widget) and no immediate-display start. Premature show rejects. Numeric missing currency remains visible but not comparable; exact-observation enrichment and duplicate rejection; text feature wording correction preserves original claim; combined room scope unknown; proposed project only excluded from existing-home recommendations. Re-run original Oakland prompt after refreshing installed Core 0.1.9 and server tool registry. Confirm one final initial widget at current revision with explicit partial coverage if needed; check host prose against canonical amounts, scope and recommended count.

### HL-019 — Unified plugin regression
Verify one marketplace entry and identity, bundled manifest + skill path, local and explicit remote package output, invalid endpoints fail, MCP initialization and begin description share the exact contract, prior tools unchanged, no Enhanced preview badge. Manual: direct tunnel HomeLens with separate skill disabled; then supported desktop combined package standalone; check staged completion and widget/prose consistency, no duplicate install needed. Do not claim host compliance from unit tests.

### HL-020
Synthetic 30 identities / 2 full: 28 unaccounted or metadata-only, not evaluated; no trace means totals unknown; 30 full trace/manifest yields ready but market coverage unknown; omitted known fields trigger partial. Inspect real MCP registry (submit widget, no begin), canonical revision parity on first call and explicit later show, follow-up no duplicate widget. Live repeat same prompt with authorized other providers on/off; record exact actions, compare reported manifest, widget, prose; no paid calls.

HL-020 Test A regression: two unknown/conflicting listing statuses and unverified qualitative criteria yield zero recommendations, nonempty unknown-status fallback, exact per-record reasons, three synthetic warning details, same revision text/structured snapshot, explicit partial. User-selected nonempty filter retained; all-saved fallback for sold-only. Recommended source-reported opportunities with unresolved mandatory checks are not fully supported matches. Inspect rendered widget and prose in fresh host, then read-only audit of original warning values if available.

## Source-independent pipeline regression gate (HL-021–026)
Use authorized synthetic equivalent structured JSON, natural text and inert HTML excerpt fixtures. Assert same defensible canonical decisions for supported equivalent evidence; unsupported content must become an explicit diagnostic, not an invented claim. Validate bounded input, provenance/span/JSON path, unit/currency/scope, explicit full and half bathroom components, event IDs and dates, unsupported/hostile text, rights and no network. Reproduce nine source records matched to one synthetic home with sale/pending/sold/off-market evidence and missing event links; retain records, prevent actionable unresolved current conflict, allow demonstrably unrelated historical event, distinguish separate apartments/ADUs and ambiguous identities. Assert source vs home counts, no best-case composite facts, unchanged legacy input, CAS/revision rollback/idempotency and canonical widget/text parity. Benchmark source identity retention separately from adjudicated property recall; live host delivery or market coverage cannot be inferred from deterministic fixtures. Every ticket adds tests; #53 runs and documents full gate. No raw live listing data in Git.

HL-025/026 explorer gate: compare canonical facet counts and visible subsets, sort, requirement edits/restore and revision; ensure no source data lost. Exercise narrow inline and expanded widths, light/dark, keyboard navigation, no unintended clipped cards/criteria, no-photo fallback, conflict and unknown visibility, source drilldown and dense inventory. See [explorer UX](../product/EXPLORER_UX.md). Design not yet rendered.

## Offline release replay gate

Run `npm run check` and `npm run replay:offline -- <private-input-or-debug-json> ...`
before requesting any new live search. In-memory MCP replays validate exact
accepted values, archive/fact lineage, record counts, all report observations,
resource parity and digests. Keep real captures local; commit synthetic positive
and negative controls. Missing discovery traces/manifest or incomplete coverage
are a distinct quality gap, not a normalized-data failure. Live discovery and
host rendering remain separate acceptance checks; no automatic searches on
read, export, diagnosis, or replay.

For visual review, `npm run preview:offline -- <actual-private-capture.json>`
opens the actual widget snapshot immediately in a clean local HTML preview. Check counts and decision groups, select All saved and inspect criteria/evidence. For full QA comparison, canonical text, report, and original input tabs, add `--qa` to the same command. The simulator is read-only and not a host integration
test. No production networking or private fixtures in Git.

Active-inventory regression (#40): replay a captured discovery input without
provider access. Assert that active and non-active entries partition evaluated
entries, that supported/failed/unresolved numeric counts partition active
entries when numeric must-haves exist, that recommendations are separate from
numeric fits, and that a criteria-only edit preserves source records while
recomputing counts. Check the exact report and actual widget projection. Live
acceptance separately repeats a broad search and inspects active numeric-fit
count, trace and source coverage; the goal is advisory, not a test requiring
invented matches. Overall market recall remains unknown.
