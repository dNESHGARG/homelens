# HL-003 — RentCast provider investigation

**Research date:** 2026-12-15 · **Status:** Official documentation reviewed; authenticated integration unverified.

## Decision
RentCast is a viable **initial** live listings source for HomeLens, not the HomeLens data model. Implement one provider adapter behind `ListingProvider` and `PropertyRepository`. Use live requests, bounded pagination, server-side credentials, source observations and a hard application-level request budget. Do not store raw listing snapshots in v1.

## API endpoints and contract
- **Sales:** `GET https://api.rentcast.io/v1/listings/sale`.
- **Long-term rentals:** `GET https://api.rentcast.io/v1/listings/rental/long-term`.
- **Authentication:** `X-Api-Key` request header; never send the key to ChatGPT's widget.
- **Location:** `city` + `state` (case-sensitive), ZIP, or `latitude` + `longitude` + `radius` (miles, maximum 100). Avoid guessing a state when user only says a city name.
- **Search filters:** `propertyType`, `bedrooms`, `bathrooms`, `squareFootage`, `lotSize`, `yearBuilt`, `status`, `price`, `daysOld`.
- **Ranges:** inclusive `min:max`, open ranges such as `3:*` or `*:900000`; multiple values use `|`.
- **Status:** `Active` and `Inactive`. Explicitly send `status=Active` AND recheck normalized results; do not interpret an inactive listing as a near match.
- **Pagination:** `limit` 1–500 and `offset`; data returned newest-`lastSeenDate` first. Begin with small bounded pages (e.g. 10–20) and use explicit follow-up pagination rather than walking the entire city inventory.
- **Typical response:** property identifier, formatted street/unit address, lat/long, type, beds, baths, interior area, lot area, year, HOA information, listing status, listing price/rent, dates, last-seen time, days on market, MLS number/contacts and history.
- **Identity caveat:** RentCast `id` is documented as a **property ID**, not necessarily a globally unique active offer. The canonical model must distinguish property from sale/rent listing and retain endpoint/transaction and source identifiers.
- **Units:** Sale `price` is transaction price; rental `price` is listed rent. HomeLens must enforce price period semantics by endpoint and validation.
- **Photos:** No image/photo field in the published standard listing response schema. Images require a separately authorized provider or source. Never invent or scrape photos.
- **Features not evidenced by standard schema:** patios, garden, bridge view, pets, transit proximity, schools, reported crime, walkability, commute. Mark these unknown until independent valid evidence is found; do not use free-text guesses as confirmed filters.

## Limitations / quality
- The endpoint indicates market listing status, but `Active` does not guarantee availability at the instant a user clicks. Show source-observed timestamp and links when licensed/available.
- Field coverage can vary. Missing bedrooms, HOA, square footage, map coordinates or features remain **unknown**, never implicitly satisfied.
- Results reflect what RentCast has indexed, not guaranteed full MLS/portal inventory. Do not equate zero results with zero homes on the market.
- A source-specific `id` and address may include units; never collapse units by street address.

## Usage controls
- **Rate limit:** 20 requests/sec per API key, HTTP 429 if exceeded.
- **Developer plan:** 50 included API requests/month; overage fees after quota. **No vendor-side hard stop** at the included amount.
- All successful API calls count, including agent/MCP-driven calls. A single broad tool call should not silently trigger many provider requests.
- **Proposed v1 hard cap:** require a configured monthly budget (default **0**, fail closed until configured), with server-side usage counter and cross-request coordination once hosting architecture is chosen. This is a HomeLens policy proposal, not a RentCast-provided limit. Prevent unbounded retries and automatic deep pagination. A process-local counter is insufficient for multiple Workers/instances; coordinate storage or serialize requests.
- Rate limiting and monetary budget are different controls: implement both.
- Keep the API key only server-side, ideally restricted to authorized endpoint(s) and deployed origin/IP where supported.

## Rights and provenance
RentCast API Terms of Use currently grant broad licensed use, display, storage, derivative work, distribution and AI usage, generally without mandatory RentCast attribution. These permissions do **not** override separate third-party software/data licenses. Their terms prohibit unauthorized scraping through applications, quota circumvention and unreasonable load. Display the source and observation timestamp in HomeLens anyway for trust. Recheck terms and any third-party rights before enabling redistribution, archival storage or images. This is engineering interpretation, not legal advice.

## Source register (official, checked 2026-12-15)
- Sale API: https://developers.rentcast.io/reference/sale-listings
- Rental API: https://developers.rentcast.io/reference/rental-listings-long-term
- Search syntax: https://developers.rentcast.io/reference/search-queries
- Listing response schema: https://developers.rentcast.io/reference/property-listings-schema
- Rate limit: https://developers.rentcast.io/reference/rate-limits
- Billing: https://developers.rentcast.io/reference/billing-and-pricing
- API license: https://www.rentcast.io/terms-api
- API setup: https://developers.rentcast.io/reference/getting-started-guide

## Not yet verified
No RentCast credential is connected. Therefore **no authenticated request**, returned inventory count, per-field completeness sample, behavior for a specific city, exact rate header, listing images or live price has been verified. Actual HTTP smoke requires key provisioned securely at deployment, never in Git or chat.

## Handoff to HL-004
1. Define `ListingProvider` and `PropertyRepository` interfaces in HomeLens packages, independently of RentCast.
2. Implement typed `RentCastProvider` with endpoint-specific buy/rent query builder, validation and canonical mapper.
3. Enforce `status=Active`, source provenance, listing-price period, limited pagination and budget before network calls.
4. Build synthetic tests for active/inactive/wrong-mode, partial fields, fractional baths, unit addresses, pagination, errors and 429/403.
5. Document credential injection with `RENTCAST_API_KEY` as a secret (never a populated example).
6. Execute **one bounded** real sale and one bounded real rental smoke search once credentials and budget controls exist; record only sanitized metadata, not provider dumps.
7. Keep photos and lifestyle claims unknown until independently sourced.
