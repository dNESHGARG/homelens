# HomeLens — product definition and competitive positioning

**Updated:** 2026-12-17 · **Status:** target experience, incremental delivery

## Assignment

Build a ChatGPT plugin that finds US homes fitting arbitrary user criteria. Homes need not currently be for sale. The user experience inside ChatGPT is the principal evaluation target.

## Product definition

**HomeLens is an interactive, evidence-aware US home finder inside ChatGPT.** It translates the user's requirements into editable priorities, uses authorized discovery sources, reconciles sourced property observations into comparable records, computes transparent eligibility and preference fit, and presents consistent, refinable results. A property may be sold, rented, historical or off-market, but market status must not be guessed.

**Value hypothesis:** users can arrive at a trustworthy shortlist with fewer factual inconsistencies and fewer repeated corrections than with generic ChatGPT searches. This claim is not yet validated.

## What we learned from baseline experiments

- **P01, Oakland Bay Bridge search:** plain ChatGPT provided photos, maps, off-market candidates and a requirement matrix. A logged-in response resolved a sale status that appeared stale in an incognito response. Specific view-from-patio requirements remained unresolved.
- **P02, Sacramento single-story/accessibility:** both baselines found real candidates and separated some missing evidence. Single-story marketing text did not prove a step-free route to the primary bedroom and bathroom. Logged-in mode also produced a checklist.
- **P04, Chicago rental true cost:** both baselines displayed fees and unknowns. Differences between source-reported upfront subtotals and the sum of fee components, and between a known monthly subtotal and annualized charges, highlighted the need for a single calculation definition.
- **Conclusion:** ChatGPT already handles generic search, maps, narrative comparisons and interface presentation well. These three paired, user-observed scenarios are exploratory evidence—not measured HomeLens superiority.

## Product pillars

1. **Arbitrary criteria, clearly prioritized.** Preserve the user's original phrasing; must / prefer / open (not needed); numerical targets where possible; unresolved qualitative requirements stay open questions, never silently satisfied.
2. **Sourced property integrity.** Normalize identity and fields, retain provenance and observation times, isolate conflicting/missing claims, and avoid mixing source reports with independent verification. Distinguish property existence from sale/rent availability.
3. **Deterministic eligibility and explainable scoring.** A hard miss cannot be outweighed by preferred amenities. Preference weight supported / possible preference weight is a transparent preference-fit measure, not a probability, market accuracy metric, or complete-home-quality score. Unknowns receive zero positive credit and remain visible.
4. **Interactive consistency.** Changing a criterion or priority re-evaluates the same immutable observations without unnecessary rediscovery. Conversational edits and widget edits should use a shared versioned search state; do not claim that synchronization exists until demonstrated.
5. **Useful, consistent presentation.** Property links, criteria evidence, location context where supported, separate known/unknown cost components, and actionable verification next steps. Prefer native ChatGPT UI where it is already effective; custom UI only when it provides meaningful linked filtering and recalculation.

## Distinction from ChatGPT High

HomeLens does **not** control the host's thinking mode. It aims to reduce source/attribute mix-ups, scoring drift and contradictory representations across cards, tables and filters. Those improvements require controlled comparative tests, not attractive visuals or a high internal test count.

## Data boundaries

The MCP service has no ambient access to the host's web or third-party connector outputs. ChatGPT or another authorized caller must explicitly pass source observations to HomeLens, or the service must query its own licensed provider. A source link is not proof that HomeLens opened or checked that page; a fetched provider response is not proof a home is actively available.

## Success gate

Demonstrate a real-US-property request -> explicit source handoff -> validated and ranked candidates -> change one user priority -> deterministic new ranking with unchanged original evidence. Compare its correctness, unsupported claims and user effort against the same task in ordinary ChatGPT. Do not describe the project as complete discovery until the host-to-tool search journey is verified.

## Future extensions (not release promises)

Provider adapters, property/unit identity reconciliation, user-controlled persistence, periodic source refresh, maps/commutes, neighborhood enrichment, financial estimation and additional host clients. Preserve interfaces that allow later additions; do not build speculative infrastructure now.

## Multi-source decision workflow

Use Zillow or Redfin separately (where the user's account and provider permissions
allow) to discover additional homes; select HomeLens on the next message to
import permitted previously returned facts into the same workspace. HomeLens does
not call connected property apps, inherit credentials, or reconstruct missing
data. Preserve source records, duplicates/conflicts and the 100-source-identity
capacity boundary. A portal supplies inventory and its own search experience;
ordinary ChatGPT can synthesize listings and revise its answers. HomeLens adds a
canonical versioned state, deterministic mandatory eligibility and preference
evaluation, attributable retained observations and synchronized comparison UI.
These are workflow differences, not claims that competitors lack features or
that HomeLens has better inventory or measured decision quality.
