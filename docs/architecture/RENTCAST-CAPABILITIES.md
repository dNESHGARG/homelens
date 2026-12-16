# RentCast capabilities — initial provider contract

**Verified against official API documentation on 2026-12-15**, not authenticated live traffic. See [HL-003 investigation](../research/HL-003-RENTCAST.md).

| Capability | Official contract | HomeLens decision |
| --- | --- | --- |
| Buy/sale | `/v1/listings/sale` | supported |
| Rent/long term | `/v1/listings/rental/long-term` | supported |
| Geolocation | City/state, ZIP, coordinates + circular radius | supported; no native bounding box |
| Filters | Price, beds, baths, floor area, lot, type, year, age | supported with syntax adaptation |
| Listing availability | Active / Inactive | explicit active filtering + recheck |
| Pagination | limit/offset, up to 500 results/request | bounded pages |
| Coordinates | latitude/longitude fields | nullable; map fallback required |
| Photos | no documented photo field | unsupported, source separately |
| Detailed lifestyle attributes | patio, view, garden etc. absent from published schema | unknown without enrichment |
| Recency | listedDate, removedDate, lastSeenDate | observation provenance and stale warning |
| Property identity | RentCast property ID | source qualified, not listing identity alone |
| Additional details | HOA, MLS, listing contacts, history | optional; never assert field completeness |
| Usage budget | 20 req/sec, paid overages after free 50/month | require hard app budget and throttle |
| Retention | broad rights under API license, subject to third-party terms | no DB in v1; reassess before persistence |

## Query examples (illustrative, not live)
Sale: `GET /v1/listings/sale?city=Oakland&state=CA&status=Active&bedrooms=3:*&bathrooms=3:*&squareFootage=2000:*&limit=10&offset=0`

Rent: `GET /v1/listings/rental/long-term?city=Oakland&state=CA&status=Active&bedrooms=3:*&price=*:5000&limit=10&offset=0`

Never put API keys in the query URL or client-side widget. Send `X-Api-Key` only from the server. These requests cost quota when successful.

## Deliberate non-capabilities
RentCast's published listing schema is insufficient to verify a Bay Bridge view, outdoor garden, patio, transit commute or property photography. The matching engine must return **unknown evidence** for these requirements unless supplied by another authorized data source.

## Follow-on
HL-004 delivers a real adapter with synthetic tests, usage budget and strict normalization; HL-005 owns scoring/explanations; HL-006 owns cards/maps/UI. Maintain these boundaries.
