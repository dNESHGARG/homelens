# Data architecture & provider governance

## Principle
**Data can come from several authorized providers in parallel.** HomeLens Core does not require RentCast or a custom listing API. The Enhanced experience uses the same evidence rules and can optionally invoke a provider-neutral data layer. RentCast is the researched **initial optional adapter**, not the application model or a prerequisite.

## All-property discovery (new)
HomeLens searches physical **property records**, not just listings. A home may be on-market, off-market, or historically sold; property-record lookup alone **does not prove** any current availability. The `PropertyRecordProvider` contract, RentCast adapter and `ParallelPropertyRepository` are under `packages/data/src` and `packages/providers/src`. ATTOM and Regrid can be enabled concurrently as future adapters, rather than being mutually exclusive options. Each result retains provider + field provenance, and possible duplicate homes are flagged without automatic cross-source merging. Live billable calls remain disabled until an explicit shared budget is configured. See [HL-004](../research/HL-004-PROPERTY-RECORDS.md).

## Property intelligence versus listing feed

Use sources according to evidence gaps. Start with available ChatGPT discovery in Core; selectively augment with separately authorized APIs when the answer needs structured physical attributes. Missing garage/sale history in the first successful live RentCast response remains unknown. Do not spend further calls for UI development. Explicitly handed-off ChatGPT data should include its original source link and observed date; source tools may prohibit retention, reuse or redistribution.

## Canonical entities
- `Property`: physical home/unit identity, address/coordinates and physical characteristics.
- `Listing`: transaction (sale/rental), price with units, availability, source references and observation times.
- `FeatureObservation`: feature/attribute, evidence state (confirmed, contradicted, unknown), source and timestamp.
- `Media`: licensed image reference with provider and usage restrictions.
- `SearchCriteria`: transaction intent, required criteria, weighted preferences and explicit relaxations.

## Retrieval modes
- **Core:** use currently available, authorized ChatGPT search and real-estate tools. Interpret, verify and compare source-backed results in a conversational format. No HomeLens-hosted API or credentials.
- **Enhanced:** optional MCP adapter hosts custom interactive UI and domain use cases. Retrieval can use host-authorized tools where exposed or separately connected, authorized provider adapters; do not imply that a remote MCP server automatically has access to ChatGPT's other tools.
- **RentCast adapter when enabled:** `ListingProvider.search()` -> raw response validation -> RentCast mapper -> canonical Property/Listing -> `LivePropertyRepository` -> eligibility/ranking -> ChatGPT UI. No persistent raw provider dump by default.

## Identities and provenance
Distinguish physical property/unit from an individual sale/rental listing. Include provider ID and observation timestamp. RentCast's published `id` denotes a **property** identity; do not deduplicate apartment units by address alone. Missing amenities, locations, photographs, and other features remain unknown, never confirmed.

## Capabilities, rights and reliability
Each provider declares supported transaction types, filters, pagination, images, geographic coverage, freshness, storage and attribution rights. Honor third-party license conditions; never scrape unavailable photos. Reject inactive and wrong-mode listings from active pools. Set bounded paging/candidate limits, bounded retries, relevant errors, and keep provider API keys away from the client.

The [RentCast research](RENTCAST-CAPABILITIES.md) and [HL-003 investigation](../research/HL-003-RENTCAST.md) document actual public contract findings and unverified live behavior.

## Cost protection
RentCast documentation describes a 20 requests/sec API limit and 50 included Developer requests/month with paid overages and no vendor hard stop. Before enabling live calls, add an explicit application request budget and throttle. Multi-instance hosting requires coordinated counters rather than a process-local variable.

## Future and tests
Future `AggregatedPropertyRepository` merges authorized providers conservatively, keeps source identities and conflicting provenance, and stores/caches data only when rights and need justify it. Synthetic fixtures cover unknowns, status, buy/rent separation, unit identity, costs, empty results, errors, pagination and quota blocking; a live smoke test runs only with a provisioned key and budget.

## Data quality contract — 2026-12-16
Data quality is a product feature, not a mapper implementation detail. Inspired by the observation that Hiring Cafe differentiates through normalization, freshness and accuracy, HomeLens treats these as separate, measurable dimensions. This is a product hypothesis, not a verified claim about Hiring Cafe's internal systems.

### Ingest and sanitize
- Schema validation, type normalization, unit normalization (monthly rent vs sale price; sqft vs other measures), address parsing, coordinates sanity checks and legal listing status enum mapping.
- Reject malformed/impossible critical values; preserve recoverable partial records with field-level errors. Never silently correct a price, bedroom count or location based on guesses.
- Keep display text escaped/sanitized, remove unsafe markup, and avoid presenting provider descriptions as verified facts.

### Deduplication and conflict resolution
- Retain provider listing IDs and original source references. Distinguish a physical property, its unit, and separate sale/rental listing events.
- Conservatively deduplicate using multiple identity signals; address-only matches are insufficient, especially for multifamily properties.
- Record conflicting source observations rather than overwriting inconvenient values. Do not merge until supporting evidence and rights allow.

### Freshness is evidence, not request time
- Track separately `provider_observed_at`, `provider_updated_at` (when supplied), `fetched_at`, and `last_verified_active_at` (only after an actual status verification). Missing timestamps stay unknown.
- A fresh API fetch does not mean the provider listing has been updated recently. `fetched_at` must never be displayed as proof the listing is active.
- Define policy thresholds by listing mode, provider capability and actual data rights; do not invent a universal 24-hour guarantee. When stale or status-unverifiable, label as unconfirmed and exclude from verified-active claims.
- Query omissions do not prove off-market; no invented delisting events.

### Confidence and display contract
For each listing expose: `quality_status` (usable / partial / quarantined), `availability_confidence` (verified / provider-reported / unknown / contradictory), `observed_at` if supplied, `fetched_at`, `missing_critical_fields`, `conflicts`, `provider`, and `coverage_limits`. Do not conflate syntactic validity, freshness, completeness and factual accuracy into a single unjustified score.
- Present only justified assertions; missing garden, patio, bridge view, HOA or garage is UNKNOWN, not false or true.
- Quarantined or wrong-mode records never enter active recommendations; user-facing errors and coverage warnings explain when inventory may be incomplete.
- Provider licensing and rate limits apply to validation, media, storage and recheck; no unlicensed scraping or permanent raw record retention.

### Measured quality
Track validity rate, critical-field completeness, duplicate/conflict incidence, provider status verification coverage, share of records with source update timestamps, age-of-observation distribution, and mismatch rate on a labeled test fixture. Report per provider and query scope; do not label a one-record smoke test a measured accuracy or freshness rate.

### Testing gate
Fixtures: malformed amounts/units, impossible coordinates, duplicate unit/listing, contradictory status, missing updated_at, old update with new fetched_at, wrong transaction, stale/unknown status, and provider truncation. Expected outcomes and UI labels must be deterministic.

## HL-018 canonical workspace (first increment)
Enhanced owns a single revisioned process-local workspace. Normalize incoming source records into a keyed record table, separate source observation collections and ordered criteria; source identity is the exact publisher/record-ID tuple. A corresponding property entity spanning publishers is **not** assumed merely because addresses look alike. Cross-publisher identity resolution remains a separate increment. Physical numeric fields remain attributed record fields in this version; listing and descriptive observations retain their original sources in the observation table.

`packages/application/src/workspace-state.ts` normalizes state and projects input for existing evaluators. `packages/data/src/workspace-repository.ts` provides clone isolation, CAS revision checks, LRU capacity and inactivity expiry. The pure workspace reducer applies typed operations to the compatibility projection, validates, and normalizes the next state. Derive the decision snapshot once before atomically saving that revision; it is a read-only cached projection, never a second mutable business-state store. All get/show/refine responses consume the same projection. Redux-inspired, no Redux dependency or new database.

Feature evidence is associated through exact claim keys and simple presence criteria; no generic Boolean resolves a compound requirement. Positive/negative Boolean reports are attributed, not independently verified; text reports remain descriptive; conflicting reports stay conflicting. Preserve source wording when supplied. A deck is not a patio. Listing availability remains source-reported separately from physical fit.

HL-018 audit follow-up: normalize reported amount independently from its currency; incomplete currency makes the ask noncomparable but does not discard the amount. Only exact-source/record/URL/observation/date/event/amount enrichment may resolve a missing currency; preserve prior claims and reject duplicates/conflicts. Preserve exact original wording when accessible. Explicit proposed-project/land-only condition evidence separates those records from existing-home recommendations; combined physical counts are a separate derived disclosure. No inference of independent source verification, current listing availability, or missing hidden discovery identities.

## Claim semantics at the evidence boundary — HL-020
The immutable canonical workspace preserves raw observations. The pure category-scoped `claim-semantics.ts` mapper interprets supported asking-price, base-rent, market-status and physical/combined-field aliases; ordinary simple feature identity remains exact and category-scoped. Unknown status-shaped keys and unrecognized status values produce handoff warnings, not invented facts. An explicit statusConflict observation or qualifier, or opposing current statuses, blocks actionable ranking regardless of physical fit. Observation time is not an effective listing date; unresolved contradictions are conservatively retained, not overwritten by a later crawl. The canonical opportunity projection provides status, transaction hints (not availability), original status reports and diagnostics to the client. Missing status is a market-evidence gap, not proof of omitted discovery or a failed handoff. The workspace reports completeness separately and prioritizes bounded status investigation for fully supported homes; no server browsing.

## Approved source-independent target (HL-021–026)
[Ingestion architecture](INGESTION.md) supersedes the assumption that caller-selected structured claims suffice as the only input surface. Current supplied-record compatibility remains; future raw evidence is explicitly submitted and rights-cleared, then extracted/normalized with provenance. Raw source identity, physical property/unit identity and listing-event identity are distinct. Reconciliation must operate at correct scope before ranking, preserving all attributed observations and unknowns. Source counts are not home counts. No ambient web access, automatic provider integration or durable raw-data storage.

## Composable location and school research (HL-031)

The server composition root uses `createPublicSchoolProvider`, which wires
the Census `Geocoder`, NCES `SchoolDirectoryProvider`, and optional CDE
`SchoolAcademicProvider` into `createSchoolLookup`. The generic geocoding
contract can also be reused by future map or routing features; it has no
school-specific inputs. Each capability accepts up to four distinct adapters.
No specific paid vendor is required.

- Geocoding: exact saved coordinates first, then ordered exact-address adapters;
  stop at the first accepted match. Never average coordinates.
- School discovery: parallel directory calls; validate record geometry and grade,
  cap each response at 200 records, group only matching normalized school
  name/address, preserve each retained source observation; provider-local IDs
  are not universal IDs. A group with conflicting IDs in the same namespace
  does not receive academic joins. A disputed radius boundary is not a match.
- Academic: separate batch adapter per provider over source-linked school
  identities. Keep individual ratings and 2026 CDE metrics; never normalize
  incompatible scales to a single score. CDE sorting requires agreeing values
  for both subjects; grades and proximity use the first retained directory
  observation, not averaged geometry. Ten result schools per property;
  bounded evidence caps are disclosed as incomplete coverage.
- Failure isolation: directory or academic errors are partial outcomes;
  no surviving results with incomplete coverage is not proof of absence.
  Existing five-property/50-per-day limits remain property limits. Each newly
  enabled external adapter must implement its own vendor-specific request,
  cost, timeout and retention constraints.
- Widget map links accept a small separate `MapLinkProvider` abstraction;
  Google is the default outbound link, not a billable API. Route, tile and
  travel-time adapter implementation is deferred until that feature exists.

No provider changes listing facts, ranking, or school assignment/enrollment.
All replay and report paths remain network-free.

### Grade-specific school coverage (0.2.54)
When school criteria are relevant, report elementary, middle and high
school groups without adding mandatory criteria. Explicit school focus
determines research priority and the explicit threshold; supplementary
groups use the default 8/10 screening trigger. Parse each self-contained
listing school observation independently, including listing-style
name + rating + grade span + distance. A free-standing rating is linked
only to a single unambiguous school in the same source snapshot. Preserve
original facts. Conflicting evidence or out-of-radius reported distances
do not suppress lookup. Each property task contains only uninvestigated,
unsatisfied grade groups. Reserve representation from each returned
requested group within the ten-school cap. Missing groups remain unknown.
Listing-reported and provider-discovered observations appear separately
in the canonical tool response, widget and comparison. No enrollment,
criterion satisfaction or ranking inference from school proximity.

### Canonical K–12 comparison (0.2.55)
A pure projection of the school research plan renders grade-specific listing
and independent findings, retaining source links and detailed observations.
Explicit split school grade/distance facts link only to a unique school name
in the identical source snapshot. Conflicting details do not suppress lookup.
The compact display picks the first retained listing report and first
provider-ranked independent finding per group, not a new school-quality rank.
Missing ratings and distance remain unknown; CDE DFP is separate. Full report,
widget and bounded conversational text derive from the same rows.

Generic School labels also support single-school bullet-delimited records
with explicit grade span, optional assignment, numeric miles and 1–10
rating. Reject ambiguous fields or multiple schools; retain original value
and source. A named elementary K–6 school does not establish middle-school
coverage. Other generic school prose is retained as context only.

### Optional hosted workspace persistence — 0.2.105
The memory and private local-disk defaults are unchanged. Authorized demo operators may explicitly enable the Redis REST adapter; an asynchronous request scope hydrates a single canonical workspace, stages existing synchronous domain operations, then commits via atomic revision CAS before any success receipt. Failed operations do not commit; stale or ambiguous acknowledgements must trigger a read rather than repeating discovery. No new property/provider lookup or AI call is introduced. The canonical state (including authorized archives) is compressed and encrypted, with derived snapshots rebuilt on read. Six-hour sliding expiry, 100 active workspaces, 1.5 MB encoded record bound; full stores reject new sessions. No fallback to process-local storage on Redis errors. The opaque UUID is a bearer capability only; public production requires authenticated tenancy and appropriate source/user rights, retention notices and deletion controls. See README for explicit operator opt-in and secret configuration.
