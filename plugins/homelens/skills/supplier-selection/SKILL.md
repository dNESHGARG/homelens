---
name: supplier-selection
description: Import permitted property facts from user-invoked connected apps into HomeLens without initiating supplier calls. Native discovery is the standalone search route.
---

# HomeLens — optional supplier result import

**Routing:** Use HomeLens MCP tools for requested workspace operations and runtime checks. For new property discovery and research, use built-in ChatGPT public web search only. Do not call, offer to call, or request permission for connected third-party property apps, connectors or supplier search tools. Public listing webpages found through web search are fine; an installed supplier app is not a web search tool. If built-in web search is unavailable, report the limitation and ask for source links or independently obtained results; do not substitute an app. Import only permitted results already produced by an independently user-invoked app.

Native discovery is the default and complete fallback. HomeLens does not require a connected supplier, paid API or separate install. The [home-search contract](../home-search/references/search-contract.md) controls handoff, identity, evidence, revisions and presentation.

## User controls connected apps

- Never invoke connected third-party property apps on behalf of HomeLens, including for enrichment, gaps, comprehensive research, fallback, or when the apps are installed or available. The user must independently select/invoke them. If asked to run a supplier, explain the user must invoke it directly.
- Import relevant authorized source-attributed facts already returned in the conversation. Do not repeat their search, inspect private tool metadata, copy restricted content, or infer permission from installation. Imagery needs separate authorization.
- Native discovery and user-invoked results for the current search may be combined in one cumulative workspace. Never carry another chat’s criteria or listings into a new search unless the user explicitly requests reuse. Preserve every relevant transferable source record, listing URL, conflicts, timestamps and genuine limitations. Deduplicate compatible property cards, not evidence; retain previous criteria and favorites on append.
- Record actual discoveryPasses only where known. Never invent provider calls, evidence, permissions or market coverage.

| User action | HomeLens behavior |
| --- | --- |
| Ordinary home search | Native discovery. No supplier invocation or installation prompt. |
| User independently invokes a supplier in chat, then asks HomeLens to compare | Import permitted attributed results, append and rank; no duplicate search. |
| User invokes several suppliers | Combine their already-produced permitted source facts with saved inventory. |
| Supplier-only request without returned facts | Ask the user to invoke the app themselves; do not broaden scope. |
| Supplier data unavailable | Native fallback unless supplier-only; if neither route works, disclose unavailable results. |

The app does not grant supplier access or rights to store data. HomeLens receives explicitly submitted evidence, not ambient host output; it never calls connected suppliers itself or directs the host to do so.
