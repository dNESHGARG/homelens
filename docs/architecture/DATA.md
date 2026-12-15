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