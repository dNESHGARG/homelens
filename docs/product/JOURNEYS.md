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

## J7 — Demonstrable improvement over baseline ChatGPT
User searches for Oakland bay-view homes, 3+ beds, 3+ baths, 2,000+ sqft, patio and garden; then says, "Prioritize the bridge view over the third bathroom."
- Initial parsed criteria are visible; view and outdoor-space attributes are unknown until evidenced.
- The follow-up changes *only* the named priorities; transaction, location, other constraints and budget are unchanged.
- Before/after ranking and exact/near/needs-verification groups show which criteria drove the movement.
- The interface does not invent a bridge view or treat property photos as proof without valid attribution.
- This scenario is compared with a signed-out ChatGPT baseline using the same input; differences are recorded as observations, not marketing claims.

## J8 — Shortlist decision
User compares two or three eligible candidates and asks, "What would I give up if I chose each?"
- Side-by-side criteria are evaluated against the *same* search state and evidence snapshot.
- Show verified wins, known misses, unknowns and recurring cost assumptions separately.
- State when data cannot support a clear recommendation; no subjective neighborhood claim presented as measured fact.

## J9 — One-record provider / API quota
Live provider returns one property and unverified availability.
- UI states that result set may be incomplete and availability is unconfirmed.
- No "best of market" / comprehensive ranking language.
- A clearly marked fixture may demonstrate UX mechanics, never passed off as live inventory.
- No home lacking appropriate listing status is represented as actively for sale or rent.
