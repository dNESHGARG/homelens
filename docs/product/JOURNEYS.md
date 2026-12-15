# User journeys and acceptance criteria

## J1 — Rent
User: “Find a 2-bed Oakland rental below $3,500 with parking, in-unit laundry and BART access.”
- Search has `transaction=rent`, proper monthly price units, location and bedroom filter.
- Criteria appear visibly and are independently editable.
- Near matches explain every known mismatch; BART access is unverified until supported by route/place data.
- Map pin and selected listing remain synchronized.

## J2 — Buy
User: “Find a 3-bedroom Fremont house under $900k with a garage, preferably no HOA.”
- Only active sale listings included.
- HOA unknown never means “no HOA”.
- Monthly cost calculations show down-payment, rate, term, tax, insurance and HOA assumptions.

## J3 — Refinement
“Parking is optional; make laundry required.” The delta changes structured state and results; unaffected constraints remain unchanged.

## J4 — Scarce inventory
No exact matches. The app preserves requirements, surfaces bounded near matches, explains trade-offs, and proposes optional relaxations.

## J5 — Trust
A provider returns inactive, wrong-mode or missing-coordinates data. The app excludes ineligible results from active matches and degrades map UI gracefully.

## J6 — Portability
Same domain and MCP search contracts work without ChatGPT-only business logic. Claude adapter is independently replaceable; not a required second-client release proof.