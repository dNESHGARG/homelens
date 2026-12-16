# Milestones — Core first, Enhanced layered

## M0 — Foundation
Repository, docs, agent workflow and canonical entities. Done in develop.

## M1 — Standalone installable HomeLens Core (P0)
Portable Agent Plugins manifest + working search skill, buy/rent classification, criteria edits, confirmed/near/unknown distinctions, credible source/citation fallback, evaluation corpus. Exit: install into eligible ChatGPT host and run North Bay and Oakland scenarios with and without existing search tools. **No MCP, RentCast or hosting requirement.**

## M2 — Exceptional ChatGPT Enhanced UI (P0)
Reuse Core behavior to implement stateful checklist, source-backed listing cards, maps, evidence and comparison UI. Use existing optional MCP service without binding its domain logic to any provider. Exit: edit criteria in widget and receive consistent model-readable results. **MCP connectivity needed to run custom widget; RentCast optional.**

## M3 — Optional live provider and trust
Integrate an authorized live source such as RentCast only if it improves experience/coverage; enforce cost budget, data provenance and source terms. Add transparent financial estimates and sharpen error/recovery UX.

## Verification and release
Core and Enhanced must be evaluated against ordinary ChatGPT on identical scenarios. Document the tool availability used, listing sources, evidence accuracy, workflow steps and value added. Do not claim public publication, host integration or benchmark wins without running the scenario. PR author opens, owner reviews/merges; no CI.
