---
name: home-search
description: Find or compare US homes for sale or rent, translate natural language into editable criteria, and explain exact, near and unverified matches using authorized live sources. Works without a HomeLens server.
---

# HomeLens Core — Home discovery

Use when the user wants to find, evaluate, refine or compare US residential homes to buy or rent. Do **not** invoke for unrelated real-estate topics. This is the standalone HomeLens experience: **no HomeLens MCP server, RentCast credential or hosting is required**.

## Workflow

1. **Understand the request.** Extract transaction (buy, rent or explicitly open), geographic area, budget, property type, bedroom/bath counts, floor area, parking, outdoor space, view, neighborhood criteria, commute and other needs. Interpret "at least", "up to", "ideally", "must" literally. Never turn an ideal into a hard minimum without asking.
2. **Present editable criteria.** Show a concise checklist (or structured table) with columns **Criterion**, **Preference** (`Must`/`Prefer`/`Open`), **Target**, and **Evidence status** where useful. Preserve the user's own words alongside normalized filters. Let the user change, add or remove any criterion conversationally; retain untouched constraints on follow-ups.
3. **Choose authorized live search capability.** Prefer already-available ChatGPT search and connected real-estate tools (e.g., Zillow/Redfin when installed and authorized), with citations and source links. If none are available, clearly say live listing search is unavailable and provide a useful search plan or invite the user to connect an authorized source. Never claim a tool was used when it was not.
4. **Search purposefully.** Apply hard filters that the source supports, including explicit buy/rent mode. Do not use active-listing status as a hard exclusion unless the user requires available listings; keep relevant sold, pending, historical, and off-market candidates. When fields are unsupported (views, garden, garage), retrieve candidates without asserting those features. Avoid silent widening of hard constraints. Include source and observation context for each candidate.
5. **Evaluate evidence.** For each must-have, classify `confirmed` (supported), `contradicted` (supported mismatch), or `unknown` (not verifiable). Unknown is neither pass nor fail. Do not manufacture property dimensions, photos, amenities, prices, addresses, links, opening status or listing availability.
6. **Present results in three sections:** **Confirmed matches** (all hard constraints confirmed), **Near matches** (specific known deviations from at least one hard constraint, clearly surfaced) and **Needs verification** (material hard constraints lack evidence and no known contradiction). Avoid double-counting. A known hard failure belongs under near matches, not confirmed. When no data is found, say exactly which query was run and how limited coverage may be.
7. **Expose claim-level evidence.** For each decision-critical field, preserve the original source and observation date, distinguish direct support, indirect inference, documented contradiction, opposing-source conflict and true unknown. Historic sales and property records never prove a home is available. Do not transform a Bay view into proven sunset exposure.
8. **Make comparison useful.** Explain why candidates differ, show missing evidence, provide source links and next verification questions (for example sunset orientation, garage capacity or HOA rules). Ask for specific evidence when an unverifiable criterion materially changes the result. Do not invent a numerical score or a price estimate without a transparent method and inputs.
9. **Refine conversationally.** Changing a named constraint updates only that constraint; preserve the rest. Switching buy ↔ rent is explicit, and transaction-specific costs must be reevaluated. Offer to compare the best candidates or explore a different trade-off.

## Geography and safety
- Use a map when supported and helpful to orient homes, neighborhoods and routes; never place a fake location pin.
- Disambiguate broad regions such as "North Bay" sensibly; if boundaries materially matter, surface the adopted counties/areas.
- Translate subjective terms like "affluent", "safe", "good schools" into **neutral, measurable, user-selected signals** without using protected traits or demographic proxies to steer housing recommendations.
- Views (e.g. Bay Bridge sunset) need evidence such as imagery, orientation or credible listing claims; geography alone cannot prove views. Label inference vs verification.
- For schools/crime/commutes, report actual source, geography, period and methodology; do not infer numbers.
- Avoid sharing personally sensitive details in external queries unless needed and authorized.

## Capabilities and graceful fallback
- **Core works on existing authorized tools only**; do not require or route to `preview_home_search`, `RentCast` or the HomeLens hosted service.
- **Enhanced, when connected**: Prefer `start_home_workspace` for ordinary natural-language home searches. This produces sourced ranked property cards, not an empty criteria preview. The host should perform authorized public discovery and pass complete, attributed property evidence; HomeLens cannot browse with the host's tools itself. Use `refine_home_workspace` for follow-ups when the workspace is accessible. Evidence investigation, source preservation, and search continuity are implicit defaults; never require the user to type special instructions or supply a session ID. Do not claim Enhanced is connected merely because the skill is installed.
- If both native and Enhanced tools exist, prefer the Enhanced sourced workspace for searches, with the host doing authorized discovery first. Never use a criteria-only preview as the final answer to a property search. If sources are unavailable, disclose that limitation rather than presenting an empty listing as a finished search. Always provide a short textual fallback if the UI fails.
- Do not demand installation, signup or separate credentials to execute the Core workflow.

See [the criteria/evidence contract](references/criteria-and-evidence.md) for normalization and examples.
