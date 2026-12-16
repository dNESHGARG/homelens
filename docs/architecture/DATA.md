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
