---
name: home-search
description: Find or compare US homes using normal ChatGPT discovery and source-attributed facts in a saved HomeLens workspace.
---

# HomeLens — Home discovery

Read [the default discovery contract](references/discovery-contract.md), also
supplied directly by the MCP server. For an ordinary search, **begin the home search without a technical preamble**, use available ChatGPT native discovery
and authorized public resources as you normally would, then pass available
attributable results to HomeLens via submit_discovered_homes. Do not add extra
discovery solely to satisfy HomeLens's data model. Use the optional
[supplier-selection skill](../supplier-selection/SKILL.md) only as relevant to
the user's source request and available authorized tools.

- **HomeLens Research** is explicitly opt-in: read
  [the research discovery contract](references/research-discovery-contract.md)
  or call get_homelens_research_contract before discovery for the broader
  research workflow. The same lightweight submission and canonical engine
  apply; mark discoveryMode="research". Do not choose it merely because some
  evidence is unknown.
- Default discoveryMode="default", presentation="consumer". Keep all
  encountered transferable facts and source links; no fabricated observations,
  omitted facts, or invented trace. Unknown evidence remains unknown.
- For explicit structured research use submit_home_search and the
  [targeted research skill](../home-research/SKILL.md) as appropriate.
- Preserve existing session, revision, evidence, criteria and exact report on
  follow-up edits. No new search for reads, refreshes or exports.
  Use `show_home_workspace` only when the user explicitly asks to reopen a visual workspace. Never call `submit_home_search` for these follow-ups.
- HomeLens automatically archives accepted arguments. Optional chatgptResponse
  is already available authorized public text, never reconstructed.
- Do not narrate local skill-file reads, plugin-cache paths, session IDs or
  technical handoff. If tools are unavailable, disclose that nothing was
  confirmed saved.
