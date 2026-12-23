---
name: supplier-selection
description: Select optional authorized connected property-data suppliers for HomeLens discovery or enrichment; fall back to ChatGPT native discovery when no suitable supplier is accessible. Use when a home search or evidence gap may benefit from a connected supplier or a user explicitly requests one.
---

# HomeLens — optional supplier selection

This skill selects a discovery route, not a property ranking. The [home-search contract](../home-search/references/search-contract.md) controls handoff, identity, evidence, revisions and presentation. Native ChatGPT discovery is the baseline and complete fallback; HomeLens does not require a connected supplier, a paid API or a separate install.

## Select capabilities, not brands

1. Respect the user's explicitly requested source and scope. If the request is supplier-only, do not silently broaden it; if the supplier cannot be used, explain that and offer a permitted alternative.
2. Consider only capabilities actually exposed to the host for this task and authorized for use. Do not infer access from a plugin name, public website, prior installation, or a publisher mentioned in results. Do not attempt to discover credentials, invoke hidden tools, or install/enable anything. A public web result is native discovery, not proof of a connected supplier.
3. Select relevant read-only supplier capabilities according to transaction, geographic coverage, supported fields, source attribution, permissions and ability to return transferable data. Prefer complementary coverage or a material evidence gap over redundant calls. No fixed publisher list or order. Restrict queries to necessary, user-authorized search information.
4. Reuse authorized relevant results already present in the conversation without another search. For ordinary discovery combine native ChatGPT discovery and each suitable authorized exposed connected supplier in a single cumulative inventory, unless source-restricted. One bounded batch per route, parallel when supported; do not repeat already available data. Comprehensive research may expand scope. If no supplier is suited, accessible or authorized, or an invocation fails or yields no results, continue with native discovery (unless the user restricted the scope). Do not require installation, signup, payment or credentials. If no permitted route works, report that no live results could be retrieved.
5. Retain all plausible leads within the workspace capacity, including metadata-only candidates and conflicts. For each actual discovery pass record the actual route/source label, outcome, distinct encountered identities and genuine limitations. Never invent calls, publisher independence, coverage, evidence or permissions. Preserve permitted raw evidence or explicit authorized omission metadata, precise source wording, timestamps, price/currency and identity scope. Follow the shared search contract for atomic handoff or append to the existing revision.
6. HomeLens receives explicitly submitted evidence, not ambient host tool output. A supplier widget may appear separately in chat; do not present it or its ranking as the HomeLens result. Do not copy private tool metadata or restricted content. Only submit source-attributed facts with permitted transfer and retention; imagery requires separate authorization. Use the single canonical workspace and decision snapshot.

## Routing examples

| Actual capabilities and request | Action |
| --- | --- |
| Ordinary home search; native discovery only | Run native discovery; no supplier requirement or install prompt. |
| Native discovery and suitable authorized connected supplier | Combine native and all suitable authorized supplier results; one batch per route, no redundant re-search. |
| User already has supplier results in the same chat | Reuse permitted attributed facts; no new discovery. |
| User explicitly asks for multiple suppliers | Combine permitted source-attributed facts from those available; preserve source distinctions. |
| Supplier unavailable, unsuitable, denied or failed | Native fallback; record only actual attempted routes and limitations. |
| Native discovery unavailable; suitable authorized supplier accessible | Use supplier only; disclose limited coverage. |
| Explicit supplier-only request | Respect source restriction; do not substitute silently. |
| Neither permitted route available | Disclose unavailable live results; do not invent a workspace. |

These are host instructions, not a guarantee of tool availability or execution. Do not claim that HomeLens MCP itself enumerates, selects or calls connected suppliers.
