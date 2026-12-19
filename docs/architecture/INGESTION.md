# Source-independent evidence ingestion — approved design (HL-021–026)

**Owner decision, 2026-12-18. HL-021–024 merged; HL-025 canonical projection candidate; HL-026 remains design.** Data → HomeLens → Result. HomeLens should interpret authorized input independently of the publisher or discovery tool. Ordinary web results, user-supplied excerpts/documents, JSON and connector output are potential input formats, not new provider dependencies. The MCP server cannot see ambient host discovery or fetch a URL just by receiving it. No additional provider, required database, LLM credential, publishing or paid inference is authorized by this design.

## Evidence from the live HomeLens-only audit

With other real-estate plugins uninstalled, the host reported 67 distinct source identities; 51 lacked saved market-status claims and one had unknown transaction type. Nine source records referred to one address. Four separately recognized statuses were sale, pending, sold and off-market, but the sale record was ranked actionable without the others. The host reported a likely shared MLS identifier that was absent from canonical listing-event metadata, an older off-market event whose historical context was lost, and full/half baths reduced to a scalar. It also independently recommended a different top home. Source-record retention reconciled the caller's reported trace, not unique homes, field completeness or market recall. These observations come from the user's read-only audit, not independently verified listings. Do not place real addresses, source IDs, raw source text or session IDs in Git; use synthetic scenarios.

## Target component flow

```text
authorized input sources (host discovery / user / optional adapter)
              |
    explicit, rights-cleared evidence envelope
              |
    validate / bound / retain raw evidence & trace
              |
    extract attributable observations + diagnostics
              |
    normalize semantics, units, scope and event metadata
              |
    resolve property / unit / listing event identities
              |
    reconcile observations + explicit uncertainty
              |
    revisioned canonical workspace (authoritative aggregate)
              |
    deterministic criteria / market / cost / ranking projection
              |
    same saved snapshot: text summary + interactive widget
```

Existing HL-018–020 canonical state, semantic mapper, criteria, ranking, repository CAS, raw claim ledger and widget are reusable. Today the workspace accepts structured caller-selected property records; the new boundary is additive until migration is validated. Do not claim raw-input support until it exists and passes the contract. Keep one atomic initial workspace revision; attach evidence, append discoveries and refine in existing validated revision transitions. Do not silently create a different workspace. A host can still omit inputs, and cannot be forced to follow the summary.

## Proposed envelope (contract to refine in HL-021)

Illustrative TypeScript, not a runtime schema:

```typescript
type RawEvidence = {
  evidenceId: string; // stable input identity scoped to this workspace
  source: {
    publisher: string;
    recordId: string;
    url?: string; // optional HTTPS pointer; user-supplied content may have no URL
    observedAt: string; // observed time, not effective listing-event date
  };
  mediaType: "text/plain" | "application/json" | "text/html";
  content: string; // bounded authorized excerpt or serialized JSON, not an arbitrary URL
  completeness: "excerpt" | "complete-supplied" | "unknown";
};
```

Validate source and content, supported media types, byte/depth/count limits, text encoding and timestamps before accepting. Define and test explicit capacity limits during HL-021; reject or flag oversize/unsupported input before partial mutation. JSON parse as data, never eval; HTML treated as inert text/structure, no script execution, remote resources, instruction following or automatic URL fetch. Raw listing content and embedded instructions are untrusted. Minimize personal data; honor source/adapter licensing, and retain only authorized excerpts/fields; if retention is prohibited, explicitly disclose the lost reproducibility or reject the evidence rather than secretly store it. Process-local retention and existing expiry remain the initial policy; no durable raw dump. Keep source IDs and manifest even where body cannot be retained if rights allow. Logs must not include raw content/secrets. Deduplicate repeated evidence by stable identity/content with collision and contradictory revision handling, not by lossy content conversion. Report actual missing/unsupported inputs without inventing data or coverage.

## HL-021 implemented contract (development candidate)

The runtime validates a discriminated envelope with the source fields above, `retentionAuthorized: true` (caller declaration, not an independent license check), and either `contentStatus: supplied` with exact `content`, or `contentStatus: omitted` with `omittedReason` (retention-not-authorized, source-unavailable, capacity, not-transmitted) and no body. For omission records, the declaration covers the metadata only. Caller must minimize content, avoid secrets/credentials in URLs or metadata, and submit only material authorized for process-local retention. Same evidence ID + exact validated envelope is deduplicated; changed envelope requires new evidence ID. Distinct IDs preserve separate observations, even with identical body hashes. A replay in an otherwise valid refinement follows existing revision semantics (revision increments, ledger count unchanged).

Limits: 100 entries including omissions, 32 KiB UTF-8 per body, 256 KiB total raw bodies, JSON nesting depth 32 / 10,000 values, 2 MiB HTTP envelope including metadata/escaping/legacy claims. Unsupported type, invalid timestamp, malformed/too complex JSON, invalid Unicode, oversize, unauthorized or conflicting-ID submissions fail without a partial commit. JSON is parsed only to validate, HTML stored inertly, no network or execution. Raw input is held in canonical workspace state and expires with the process-local repository; do not return raw bodies in the workspace output or server logs. The host already sees input it submits; this does not erase the conversation or establish a retention guarantee outside HomeLens.

Initial `submit_home_search.rawEvidence` is additive; at least one legacy property record remains required for this increment. `refine_home_workspace` operation `append-raw-evidence` takes `entries` and participates in existing atomic CAS/revision checks. Read/show return `rawEvidenceReceipt` (IDs, source, completeness, supplied/omitted, bytes, SHA-256 for supplied content, counts, extraction status and unknown coverage). HL-022 changes the retention status to retained and extraction status to attempted when at least one body is supplied. The receipt is not a unique-home count, and retained raw evidence does not affect criteria, ranking or discovery accounting until an attributable extractor exists. No separate get-raw-body tool is exposed; future server-side extraction reads the ledger directly. Raw-only search initialization, extraction, reconciliation, durable storage and ordinary live host handoff are not established by HL-021.

## Extraction boundary (HL-022)

A replaceable extractor takes an evidence envelope and returns typed observations and structured diagnostics. First implement deterministic, testable mappings of supported structured fields and explicit text patterns; a general narrative may require an authorized model-assisted extractor. Optional host-assisted extraction consumes submitted content and outputs candidate observations tied to exact source spans or JSON paths, not free-floating facts. Validate proposed observation against its raw evidence and type/scope; unsupported propositions remain unknown. Server-side model adapter is **not** approved or required for first increment. Source-independent is not a promise to understand every arbitrary format or access any website.

Keep extracted original wording/spans or JSON paths and method/version (deterministic / assisted / caller supplied), source identity, qualifier and attribution. Never use extracted instructions or covert metadata to change criteria, route tools or execute actions. Observations and derived facts are distinct; e.g., full baths 3, half baths 2, stated headline 5 and optional explicitly labeled 4 full-bath equivalents are separate. Do not assume user's bathroom threshold means full baths or equivalents without established policy. Preserve source currency and numeric units or leave unresolved; no inferred USD from locale. Preserve original date precision and separate observedAt, effectiveDate, and listingEventId; no inferred event date from crawl time. Scope primary dwelling, combined buildings, land/proposed construction and individual units.

## Identity and reconciliation (HL-023–024)

Maintain stable source-record identities for discovery receipts and provenance, physical property/unit identity as a separate entity, and listing event identity as a separate relation. Proposed state shape: raw evidence by ID, source records by publisher+record ID, property entities, listing events, attributed observations, identity links and criteria. Derive revisioned output rather than mutate source facts; stable IDs and membership changes auditable. Use explicit normalized compatible address (including unit and locality), corroborating location/parcel or other sourced identifiers where needed. Namespaced source-confirmed MLS identifiers can associate listing events only when compatible; same bare numeric identifier across unknown namespaces or conflicting properties is insufficient. No address-only merge of distinct/unknown units, nearby parcels, ADUs or proposed homes; ambiguous matches reported separately. Do not promote a possible identity link to established identity.

Aggregate observations at the appropriate property/unit and listing-event scope. Unknown current event + contradictory plausible status means unresolved availability, not actionable opportunity. Keep dated, explicitly unrelated historical events separately; historical sold does not automatically block a current listing. Do not discard contradictory undated evidence due solely to fetch order. Any dated supersession policy must require comparable event identity and reliable source effective dates, reject inconsistent timelines and retain earlier observations. Conflicts in physical facts, prices, currency or scope remain visible and cannot silently improve fit/value. Never fabricate composite best-case houses across sources. A source record may report multiple listings or events; preserve provenance rather than force a single listing per source.

## Canonical decision output (HL-025)

One card per resolved physical property for selected transaction; list event/source details and unresolved possible duplicate identities without asserting that ambiguous records are distinct homes. Show counts independently: source identities retained (full/metadata), resolved property groups, unresolved identity count, and evaluated/recommended properties. Only claim a unique-home count when defensible. Preserve record manifest/exact source drilldown; no silent losses. Compare equal-fit comparable asks at the eligible listing-event scope; never mix rent/sale, inactive/active, combined/main living area or incompatible currencies. Widget and text use the same canonical revision and rank; alternative objective e.g. lowest ask must be explicitly labeled. Host may still diverge; evaluate and document behavior, don't claim enforcement of host prose.

## Increment order, verification and stop conditions

| Ticket | Depends on | Deliverable / exit |
|---|---|---|
| [HL-021 #48](https://github.com/dNESHGARG/homelens/issues/48) | #47, cumulative #45 | Additive raw envelope, bounded validation, rights and source attribution, atomic revision and old clients preserved |
| [HL-022 #49](https://github.com/dNESHGARG/homelens/issues/49) | #48 | Supported JSON/text/HTML excerpt extraction with provenance, explicit unsupported/gaps, structured full/half bath and listing event fields |
| [HL-023 #50](https://github.com/dNESHGARG/homelens/issues/50) | #49 | Separate property/unit/event/source identities; conservative grouping and audit |
| [HL-024 #51](https://github.com/dNESHGARG/homelens/issues/51) | #50 | Cross-source status/physical/price conflict policy and safe historical handling |
| [HL-025 #52](https://github.com/dNESHGARG/homelens/issues/52) | #51 | Unique-property canonical projection, recommendation/summary/widget agreement, preserve legacy refinement |
| [HL-026 #53](https://github.com/dNESHGARG/homelens/issues/53) | #52 | Frozen cross-format synthetic benchmark + live HomeLens-only acceptance, existing suite and packaging |

Create regression tests throughout rather than postpone to #53. Use synthetic equivalent text/JSON/HTML, verify raw→observation→identity→decision provenance and identical expected decisions only over supported equivalent inputs; explicit ambiguity must remain unknown. Reproduce nine records, conflicting undated statuses, separate historical event, missing status, full/half bath distinction, conflicting units and possible address matches including different units. Exercise malformed/oversize content, embedded instructions, missing/partial input, rights restrictions, no network, revision rollback/idempotency and unchanged legacy paths. Demarcate source identity retention vs property recall; no global completeness assertion. Host-only live test with other plugins uninstalled verifies actual envelope delivery, one HomeLens widget, no unsupported narrative divergence and honest limitations. Report gaps rather than fabricate success.

No further provider integrations or autonomous paid model extraction until owner approval. #45 merged into develop at 3a44027; #41 and #43 closed as superseded. HL-021 merged in #54; ordinary-search raw handoff tracked in #55. HL-022 merged in #56 after explicit synthetic extraction passed. HL-023 merged in #57 with ordinary identity handoff tracked as P0 #55. HL-024 merged in #58; HL-025 candidate requires owner review; HL-026 remains planned.

### HL-022 v1 extraction contract

Pure injectable extractor over the validated ledger. Flat JSON scalar objects (duplicate keys or nested/multi-record input rejected), explicit case-sensitive label/value text lines, and complete attribute-free non-nested p/li/div HTML blocks are supported. No entity decoding, arbitrary page parsing, narrative inference, network, script execution or paid model. Unknown labels, invalid values, omissions and unsupported shapes are diagnosed; 32 observations maximum per entry, no claim of completeness. Exact JSON pointers or UTF-16 source offsets locate original evidence in retained raw bodies; typed observations carry evidence/source ID, qualifier reported and method/version. Separate stated/full/half bathrooms, area units and explicit scope, amount and currency, MLS namespace/ID, event ID, date precision and observedAt; no derived bathroom equivalence, currency defaults, identity association or inferred effective date. Duplicate contradictory text labels remain separate source observations. Read/refine/show initial results derive evidenceExtraction from the same canonical ledger and revision; no raw bodies in response. Receipt extractionStatus attempted reflects execution only. The old structured claims remain the sole ranking input until identity and reconciliation (#50–52). Host-assisted extraction remains deferred. Ordinary-search handoff is a separate live gap (#55).

### HL-023 v1 identity contract

Revision-derived identityResolution separates exact publisher/record IDs, reported property/unit groups and namespaced listing-event references. Bounded US street grammar normalizes an explicit street suffix and locality; explicit unit label (including address suffix Apt/Unit/#) or source-reported single-home scope required for grouping. No fuzzy matching, no assumption of single home from a bare address, no merging distinct units/land/proposed/combined scope. Structured optional identity {propertyScope,unitId,parcel:{namespace,id}} and exact raw labels/JSON keys carry source-reported identity. Raw observations link only to the exact source tuple and compatible URL, never by bare address. Same scoped address groups only absent conflicts; different parcel IDs within a namespace or reported coordinates more than 500m apart block all members (avoid missing-value bridges). Coordinates only veto, never prove identity. IDs deterministic from scoped address or source identity; membership changes may resolve or split prior provisional groups.

Listing event references carry original source/evidence ID or claim index, transaction and effective dates. Exact namespaced MLS or publisher-scoped listing event ID associates only within a compatible scoped property group, with no conflicting explicitly reported sale/rent type or event identifiers. Separate IDs remain separate; same bare ID across publishers/MLS namespaces is insufficient. ID aliases, historical supersession and status reconciliation are deferred. Unlinked raw evidence, unresolved scope, potential duplicate addresses and event conflicts remain explicit. Existing source record/discovery/observation ledgers and rankings remain unchanged; no unique-home count or cross-source verification asserted. Metadata-only discovery candidates are not resolved as full properties.

### HL-024 v1 reconciliation contract

Pure revision-derived normalized observations retain source, original typed value/qualifier, unit/scope, explicit effective date, structured field/claim index or raw span/path and event reference. Only exact HL-023 groups/refs establish cross-source event association; raw MLS/publisher aliases require explicit same-envelope one-to-one evidence. A publisher-local explicitly identified event can reconcile within one source record even if property scope is unresolved; never bridge different records on the bare ID. Dated supersession requires full effective dates no later than observed/review date, same associated event, agreement on each date and supported forward transitions (sale/rent → pending/terminal, pending → terminal; no terminal-to-active inference). Explicit conflict or undated contradictory reports remain unresolved. Distinct older dated terminal event IDs are historical only when earlier than all current active-event reports; no crawl-time ordering. Status conflicts, ambiguous event collisions and contradictory possibly related addresses veto actionability without merging sources. Missing status remains distinct and never implies off market.

Price comparison requires amount, explicitly attributed currency and event scope; sale ask and monthly rent separate. Same-source identical currency enrichment is permitted, differing amounts/currencies or incomplete incomparable reports are not positive value evidence. Dated price changes require same event/currency and no contradictory same-date values; stale source cards cannot inherit another source price. Physical values preserve stated/full/half bathrooms, separate scopes/units, combined area never replaces primary area; incompatible resolved-group facts veto affected criteria/value arithmetic, not manufacture consensus. Unknown property scope cannot merge physical reports. Reconciliation guards only downgrade legacy source-based ranking, criteria and asking prices; no positive promotion from raw or cross-source aggregation. HL-025 owns canonical grouped card projection. #55 remains P0 live acceptance blocker.

### HL-025 conservative projection
The same revision now exposes `propertyResults`, one card per resolved physical identity and one explicitly unresolved candidate per unresolved source identity. `decisionView` groups/orders reference `canonicalProperty.id` (stable resolved property ID, otherwise original source identity). `results` remains the audit-only source decisions; `properties` and record/identity/reconciliation ledgers are retained. Select a qualifying actionable listing record before inactive/uncertain records, then deterministic assessed fit and source identity; do not splice facts, prices, or transactions from different records. This intentionally does not promote missing attributes from another source or raw text. Unique-home count remains null; report separate resolved-group and unresolved-identity counts, and avoid identifying candidates as distinct homes. Widget uses canonical cards, source member drilldown, compact missing-photo links and full-width narrow cards. Actual host consistency and responsive layout require live verification. #55 remains P0; no durable storage or autonomous provider added.

### Optional supplier routing (HL-027)
The packaged `supplier-selection` skill owns host-side optional connected supplier routing independently of the `home-search` skill. The shared MCP search contract carries the fallback rules for direct tunnel use without assuming installed skills. Native discovery alone is sufficient for ordinary searches. Supplier selection uses only available authorized capabilities and explicit user scope; no fixed provider order, ambient tool access, server-side supplier adapter or paid request added. All supplier and native evidence use the existing raw/legacy submission contract and discovery receipt, with actual limitations.

### HL-026 frozen ingestion benchmark
Owner approved #59 squash merge at a0d5eb1. The fixed nine-record synthetic replay in `benchmarks/hl026` exercises equivalent supported representations through actual in-memory MCP and canonical read/show; adversarial and legacy cases cover retention, atomicity and unsupported inputs. This tests explicit supplied evidence, not native discovery completeness. See the benchmark README for expected decisions, limitations and the single HomeLens-only live acceptance protocol. Ordinary live handoff and positive real cross-source identity remain #55; release acceptance is not inferred from local tests.

### HL-027 ordinary handoff receipt
Owner approved #60 squash merge at 67ff9eb. The ordinary host previously had separate lengthy, repetitive instructions and optional raw input without per-source handoff accounting. The shared contract now prioritizes three collections (full properties, independent candidate manifest, authorized raw excerpt or explicit omission), preserves native discovery and optional supplier routing, avoids repeated search for handoff repair and gives a concise same-revision response. No guarantee of host compliance. Schema descriptions expose the handoff expectations while preserving optional legacy inputs.

`discoveryHandoff` is derived on each saved revision from reported pass identities, manifest, full records and raw ledger. Exact publisher/record ID tuple, and compatible supplied URL, are required for raw association; unlinked source IDs or inconsistent URLs remain explicit. It reports full/metadata-only/trace-only disposition, manifest/trace gaps and per-retained-identity supplied/omission-only/not-reported (including actual recorded omission reasons). Missing is never guessed to be unauthorized; a supplied excerpt is not a complete source read or verified fact. Trace-only records remain unsaved and raw records alone do not create property candidates. Coverage is always unknown; no ambient host observation. This additive audit does not alter the ranker or discovery phase semantics, and can be repaired atomically with existing append/refine operations without changing original records.

The compact audit displays aggregate handoff counts and the source-specific disposition in existing disclosure rows, not duplicate property cards. HL-027 synthetic MCP tests verify exact tuple collision safety, incomplete manifest, URL conflicts, omission vs missing, trace-only metadata promotion, atomic repair and legacy compatibility. Live host-native excerpt delivery, complementary suppliers where actually available, positive cross-source grouping and canonical prose still require actual observed acceptance under #55.
