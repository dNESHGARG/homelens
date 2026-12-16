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

## J6 — Evidence conflict

User sees 2-car garage in an active listing but a second source claims one garage space. HomeLens presents both dated sources, marks the requirement as disputed and asks for targeted confirmation; it cannot silently mark verified or invent garage capacity.

## J7 — Sunset views

A home is advertised with a Bay view, but the user's requirement is actual sunset exposure. HomeLens marks the sunset requirement inferred or unknown unless direct evidence establishes it. Orientation from a map alone does not verify visibility.

## J8 — Historical/off-market

User asks for houses not currently listed. HomeLens may show documented former sales and physical properties, but marks availability unknown and never calls them actionable private-sale opportunities.

## J9 — Explicit host handoff

Core discovers a property through authorized tools. Enhanced receives data only through a deliberate handoff with citations/field observations, or an independent authorized provider query; the MCP server cannot access host results by default.

## J10 — Decision continuity

A user rejects a house because the garage is too small. When persisted saved decisions become available, the reason and evidence must be preserved with consent, and reused without asserting updated listing status from old evidence.

## J11 — Portability
Same domain and MCP search contracts work without ChatGPT-only business logic. Claude adapter is independently replaceable; not a required second-client release proof.