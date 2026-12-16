# Data architecture & provider governance

## Principle
**Data can come from anywhere authorized.** RentCast is the initial provider because it is accessible. HomeLens owns the normalized model and repository contract, not the provider's response shape.

## Canonical entities
- `Property`: physical home/unit identity, address/coordinates and physical characteristics.
- `Listing`: transaction (sale/rental), price with units, availability, source references and observation times.
- `FeatureObservation`: feature/attribute, evidence state (verified, contradicted, unknown), source and timestamp.
- `Media`: licensed image reference with provider and usage restrictions.
- `SearchCriteria`: immutable transaction intent, required criteria, weighted preferences, explicit relaxations.

## V1 data path
`ListingProvider.search()` -> validate raw payload -> `ProviderMapper` -> canonical Property/Listing -> `LivePropertyRepository` -> ranking. **No persistent provider dumps.** One live adapter enabled to start.

## Future
`AggregatedPropertyRepository` merges multiple authorized providers, deduplicates conservatively by property/unit identity, resolves conflicting observations with provenance and recency, and may use cache/persistence only where allowed. Never merge units on address alone; retain source IDs. Absence in one query does not imply delisting.

## Capability and rights policy
Each provider declares transaction support, supported filters, pagination, coordinates, imagery, freshness, geographic coverage, retention/caching, redistribution and attribution permissions. Rights are a gate, not a comment. Verify actual provider contracts before shipping specific implementations.

## Reliability
Validate external JSON. Reject wrong transaction and inactive listings from active result pools. Use paging/candidate limits transparently, retries with bounds, rate limits, error messages, and prevent provider API keys from reaching client code.

## Performance
Measure first. Mapping is generally cheaper than network I/O; do not bypass HomeLens canonical models for speed. Enrich only top candidates with places/routes and comparable coverage.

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
