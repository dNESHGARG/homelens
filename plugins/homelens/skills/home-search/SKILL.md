---
name: home-search
description: Find or compare homes for sale or rent from authorized discovery, editable requirements, and source-backed evidence in one saved HomeLens workspace.
---

# HomeLens — Home discovery

Read [the shared search contract](references/search-contract.md) before using HomeLens. The same contract is supplied directly by the MCP server.

- For ordinary searches, **begin the home search without a technical preamble**. Search via available ChatGPT native discovery and authorized public resources; use the [supplier-selection skill](../supplier-selection/SKILL.md) for optional connected suppliers. Native discovery is the baseline and fallback. Never assume a supplier or require installation.
- Interpret user intent and editable must/prefer/open criteria literally. Default Buy unless explicit rental/both; preserve exact original wording. Do not force preferences into hard filters. See [criteria/evidence](references/criteria-and-evidence.md).
- Use broad, targeted and complementary authorized discovery as specified in the shared contract. Capture actual discoveryPasses and candidate manifest before ranking; preserve all known source identities, including metadata-only, pending/sold and unknown. Reconcile unaccounted identities. No complete market claim.
- Transfer the structured property records, independent discoveryAudit.candidates manifest, and rights-cleared rawEvidence (or authorized explicit omissions) in one submit_home_search call. Preserve original status conflicts, price/currency, exact dwelling scope, separate combinedBedrooms/combinedBathrooms/combinedArea, and unknown evidence. Include source-backed identity scope and event information only when actually reported. Read the returned discoveryHandoff for receipt gaps; repair from authorized context, not manufactured evidence.
- **One saved workspace:** get_home_workspace and refine_home_workspace for criteria changes, research, costs, focused comparison, or additional discoveries. Never call `submit_home_search` for these follow-ups. Use `show_home_workspace` only when the user explicitly asks to reopen a visual widget; otherwise suggest Refresh saved results. WORKSPACE_UNAVAILABLE means no changes saved; offer user-approved partial recovery or a new search.
- Only use canonical recommendations and the same revision's facts. Unknown is not a match. Source-reported feature and availability are not independent verification. After the widget, one or two useful sentences, no duplicate property list or table unless explicitly requested. If the widget fails, provide the concise sourced textual fallback; if tools unavailable, say no workspace was saved.
- Do not narrate local skill-file reads, plugin-cache paths, terminal commands, source adapters, session IDs, or technical handoff. Explain actual limitations succinctly. Never claim a tool was used when it was not.
