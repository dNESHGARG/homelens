# HL-004: Nationwide property records and parallel-provider design

**Scope:** Homes across the US, regardless of listing status. **Not** a claim of complete national coverage.

## Verified RentCast endpoints (public docs, not authenticated)
- `GET https://api.rentcast.io/v1/properties` searches records by city/state, ZIP, coordinates/radius, or address. Optional bedrooms, bathrooms, square footage, lot size and year filters; pagination limit/offset. https://developers.rentcast.io/reference/property-records
- Published schema includes `id`, address, coordinates, beds, baths, square footage, `features.garageSpaces`, `features.viewType`, last-sale history and other attributes. Missing fields vary by county. https://developers.rentcast.io/reference/property-data-schema
- Rates: 20 requests/second; Developer tier documents 50 included monthly calls with billable overages. https://developers.rentcast.io/reference/billing-and-pricing
- Record results do **not** establish present sale/rent status, sunset visibility, willingness to sell, or photograph licenses.

## Design
- `PropertyRecordProvider` interface supports multiple simultaneously enabled sources. `ParallelPropertyRepository` queries all registered providers concurrently and returns combined **separate** records, with per-provider successes, failures and possible duplicates.
- **Do not auto-merge fields by address.** Apartment units and conflicting evidence require explicit entity reconciliation. Preserve source ID and timestamp on each attribute; distinguish property identity, parcel identity, and listing identity.
- RentCast adapter is implemented for first-page searches with bounded limit (max 50), structural filters and response validation. It includes garage spaces and public record view category when present. Unverified views must not become verified sunset claims.
- ATTOM and Regrid are **parallel sources**, not replacement choices. Later each implements `PropertyRecordProvider`; Regrid is parcel-centered and may serve boundary enrichment rather than the same coverage/field set.
- No default outbound requests. `DenyAllBudget` blocks all calls unless server owner injects an explicitly authorized budget. Do not use process-local quota in multi-instance deployments; use an **atomic shared grant**. Authentication must remain server-side. No API key in GitHub.
- No live authenticated RentCast call performed: no accessible secret or validated shared budget. Tests use synthetic fetch and records. No claim of external API success.

## Next increments
1. Configure the API key on the server secret store; implement an atomic monthly budget (explicit max), account-level quota observability, and consent to the paid-overage risk.
2. Run **one bounded live smoke query** once key + budget are authorized. Validate actual response fields, latency and regional coverage; don't commit raw payloads/owner personal data.
3. Implement ATTOM and Regrid adapters behind the same interface once access/rights are available; handle provider-specific cost semantics (Regrid bills by returned records).
4. Add an evidence-aware entity-resolution layer, then enrich and display results in HomeLens Enhanced. Integrate with ChatGPT only after real endpoint and rights checks.

## Source references
- RentCast property records: https://developers.rentcast.io/reference/property-records
- RentCast schema: https://developers.rentcast.io/reference/property-data-schema
- ATTOM docs: https://api.developer.attomdata.com/docs
- Regrid API: https://regrid.com/api
- Regrid cost guidance: https://support.regrid.com/docs/api-best-practices
