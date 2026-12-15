# Data architecture & provider governance

## Principle
**Data can come from anywhere authorized.** RentCast is the initial provider, not the application model. HomeLens owns canonical `Property`, `Listing`, observations and repository contracts.

## V1 path
`ListingProvider.search()` -> raw response validation -> RentCast mapper -> canonical entities -> `LivePropertyRepository` -> deterministic eligibility/ranking -> ChatGPT view. Do not require persistent provider data in v1.

## Identities and provenance
Distinguish physical property/unit from sale/rental listing/offer. Include provider ID and observation time. RentCast's published `id` is a **property** identifier. Do not deduplicate distinct apartments by street address. A source may omit amenities, geo fields, images or other attributes; keep those unknown and never mark them verified.

## Provider capability and rights
Provider-specific filters, geographic search, transaction type, pagination, image access, source freshness and permitted data use are declared separately. Honor third-party license conditions; never scrape unavailable photographs. The current RentCast study is [HL-003](RENTCAST-CAPABILITIES.md), with source links and unverified claims.

## Cost protection
Vendor has a 20 req/sec rate limit and a 50-request monthly free allocation with **paid overages** and no automatic hard stop. Implement an explicit HomeLens request budget before making live calls, and bound pages/retries. Multi-instance deployments need coordinated counters, not process-local counters alone.

## Future
An aggregated provider repository can deduplicate cautiously and preserve conflicting source observations and permitted retention. Add storage/cache only with a justified need, legal clearance and clear user benefit. No premature infrastructure.

## Tests
Synthetic fixtures should cover unknown fields, active/inactive and buy/rent invariants, price units, zero inventory, duplicate units, errors, pagination and quota blocking. Validate real provider integration with minimal bounded calls once credentials are configured.
