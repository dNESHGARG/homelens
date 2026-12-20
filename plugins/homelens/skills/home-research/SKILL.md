---
name: home-research
description: Investigate specific unresolved HomeLens property requirements, source conflicts or contextual questions and enrich the existing saved search with structured evidence.
---

# HomeLens — Targeted research

Use this skill for user-requested investigations, explicit structured evidence workflows and corrections to an existing workspace. Ordinary searches use [home-search](../home-search/SKILL.md) and submit_discovered_homes, not the advanced initial tool.

- Get the latest workspace and inspect its existing evidence, exact criterion IDs and investigation plan. Research only the questions requested using authorized sources. Do not invent an observation or make a mandatory preference decision for the user.
- Read the [advanced structured research contract](../home-search/references/search-contract.md) for source attribution, exact criterionAssessment bindings, raw evidence, acquisition declarations and reconciliation. Attach the actual new observations using revision-checked refine_home_workspace operations. Preserve original observations, conflicts, scope and unanswered questions. Attach explicit source-backed visual/context metadata only when authorized.
- If a property is already saved, enrich it rather than creating another workspace. Use ingest-discovery for ordinary additional discovery and append-discovery when a full independently reported structured trace is available. Use submit_home_search only for explicitly structured initial evidence or backward-compatible callers.
- Reevaluate using the same canonical engine. A partial fact is not whole-requirement support. Unknown evidence never establishes a match or absence. Use the returned canonical browse sections and facts; do not independently rank unverified homes. Offer Refresh saved results after saved changes.
