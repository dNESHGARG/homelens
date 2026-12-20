---
name: home-search
description: Find or compare US homes using normal ChatGPT discovery and source-attributed facts in one saved HomeLens workspace.
---

# HomeLens — Home discovery

Read [the default discovery contract](references/discovery-contract.md), also supplied directly by the MCP server.

- For ordinary searches **begin the home search without a technical preamble**. Use available ChatGPT native discovery and authorized public resources; use the [supplier-selection skill](../supplier-selection/SKILL.md) for optional suppliers. Preserve broad, targeted and complementary retrieval and useful information, including missing or contradictory evidence.
- Use submit_discovered_homes by default: listings with source identity and reported facts, optional excerpt, context and authorized visuals. No dossier construction, acquisition ledger or criteria pre-assessment required. Preserve independently encountered identities before selection; report available preselection metadata and omitted fields. Actual discoveryPasses are optional; unaccounted identities and unavailable trace remain unknown, not proof of completeness. Explicit combinedBedrooms / combinedBathrooms remain source facts, not assumed main-residence counts.
- Preserve neighborhood guidance by actual area and direction around a known anchor. Offer optional radius, direction, custom areas or commute refinement after initial results; save only user-confirmed choices as searchContext.geography. Default discovery starts within 30 miles of an explicitly named proximity anchor unless the user specifies another radius/commute/flexible choice; cover plausible directions and explain the default, never impose it as a hard criterion.
- One saved workspace: get_home_workspace and refine_home_workspace for criteria changes, focused questions, and additional lightweight discovery (ingest-discovery). Never call `submit_home_search` for these follow-ups or replace the session with submit_discovered_homes. Use `show_home_workspace` only when the user explicitly asks to reopen a visual widget. WORKSPACE_UNAVAILABLE means no changes saved; offer authorized recovery or a new search.
- For targeted investigation, use [home-research](../home-research/SKILL.md) and the structured evidence contract only as needed. The existing advanced submit_home_search is compatibility/explicit structured initial evidence, not the default.
- Only use canonical facts and recommendation/browse sections. Unknown is not a match. Default output is the canonical organized textPresentation with reported facts, contextual observations, trade-offs and questions. During debug acceptance always include the entire canonical compact inventory table in initial and refined search replies, not just its count or selected rows. The widget is opt-in. Preserve useful facts while clearly distinguishing unknown requirement satisfaction. If tools unavailable, say no workspace was saved.
- Do not narrate local skill-file reads, plugin-cache paths, terminal commands, source adapters, session IDs or technical handoff.
