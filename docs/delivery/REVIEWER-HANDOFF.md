# HomeLens — reviewer handoff

**Hiring Cafe take-home · Dinesh Garg · Release candidate 0.2.114 (isolated new-search context; hosted acceptance pending)**

## Product synopsis

HomeLens is a ChatGPT-native property research and decision workspace. Discover homes
with ChatGPT or explicitly selected property providers, then retain and evaluate those
source-attributed results in a single workspace. The product is not an inventory
broker or a replacement for listing sites. Its differentiation is cumulative
context, evidence, consistent evaluation and an interactive decision surface.

The motivating owner-observed conversation grew from 7 to 28 to 43 saved source
records using ChatGPT, Redfin and Zillow, then added schools, accessibility and
a 15-mile limit without a new discovery. Records are not necessarily unique homes.
That hosted session exposed a separate conversational radius calculation while
canonical recommendations remained zero. The candidate addresses that gap with
typed straight-line radius evaluation and shared research findings, tested using a
synthetic 7→28→43 fixture rather than the private live listing payload.

## Architecture

```mermaid
flowchart TD
    U[User] --> H[ChatGPT host]
    H --> D[Public web or explicitly selected discovery app]
    D --> H
    H -->|Attributed records and criteria| MCP[HomeLens MCP server]
    MCP --> A[Application: workspace, identity, evidence]
    A <-->|Revisioned state| R[Workspace repository]
    R --> P[Process-local default or optional Redis]
    A --> E[Deterministic evaluation and ranking]
    E --> C[Canonical decision snapshot]
    C --> W[Interactive widget]
    C --> T[Compact receipt and comparison report]
    T --> H
    W --> U
    H --> U
```

```mermaid
sequenceDiagram
    actor User
    participant Host as ChatGPT
    participant Server as HomeLens MCP
    participant Repo as Workspace repository
    participant Widget
    User->>Host: Refine saved requirements
    Host->>Server: Edit existing session with expected revision
    Server->>Repo: Load and validate current state
    Server->>Server: Apply edits and evaluate existing evidence
    Server->>Repo: Persist new revision
    Server-->>Host: Canonical receipt and revision
    Host-->>User: Brief explanation from receipt
    Widget->>Server: Refresh existing session
    Server-->>Widget: Same canonical revision and findings
```

Core application logic is provider-independent. Transaction intent and strict
mandatory constraints are distinct from preferences. Missing, partial or
conflicting evidence remains visible and is not promoted to full support.
The host does discovery and source handoff; HomeLens does not inherit other
plugins' credentials or call their private APIs. Maps, listing imagery and schools
are shown only with available evidence and permissions. Straight-line radius is
relative to the identified reference point, not a driving or commute guarantee.

## Reviewer walkthrough (after release validation)

1. Connect the reviewer-authorized hosted HomeLens plugin, using instructions
   provided privately to the reviewer (not this document as an access grant).
   ChatGPT may display custom plugin version 1.0.0; confirm the actual server
   with `get_homelens_runtime` (no discovery or workspace required). Expected
   HomeLens 0.2.114 after candidate deployment. Do not continue if tools cannot
   be invoked; verify connection and host permissions first.
2. Start a new conversation: find houses in Northern California at or below
   $1.75M with 3+ bedrooms and bathrooms, preferring front and rear gardens.
3. Inspect the widget, evidence, listing links and overview map. Add an explicitly
   selected provider's returned homes to the same HomeLens workspace.
   Use the Redfin or Zillow app separately in the same conversation, where permitted:
   ask it to find listings matching the existing criteria. Then explicitly select
   HomeLens and ask it to add permitted source-attributed results already returned,
   preserve the workspace, and evaluate using current requirements. HomeLens must
   not invoke the connected provider or invent inaccessible data.
4. Add school and accessibility preferences, then require a 15-mile straight-line
   radius from San Francisco. Ask HomeLens to update the existing workspace
   without a fresh search. Inspect partial evidence, eligibility and revision.
5. Reopen or refresh the workspace; compare the canonical count, property entries,
   and recommendations with the conversational receipt. Do not require a particular
   current listing count; live inventory and discovery vary.

Explicitly select HomeLens for actions that need fresh data or saved-state changes.
For criteria-only changes, read the lightweight workspace state if the current revision or criteria are uncertain, then refine the existing session. Detailed property evidence remains available through the full workspace read.
The host may automatically invoke an installed plugin when relevant; neither
automatic selection nor presentation compliance is guaranteed. Previous chat
results remain discussable without another action.

## Release / QA gate

- [x] Synthetic multi-provider 7→28→43 in-process MCP fixture, preserved records,
  preferences, favorites, exact revision and report, canonical radius outcomes,
  attributable partial research.
- [ ] Owner reviews PR and approves merge/release commit.
- [ ] Release-branch local typecheck, deterministic tests, build, package, and recorded offline replay.
- [ ] Configure dedicated Redis retention only after owner authorization; run
  restart and concurrent-write smoke against approved host; report actual persistence.
- [ ] Verify deployment SHA and MCP/resource health using `npm run smoke:hosted`.
- [ ] Limited Instant host check: actual widget mount, gallery navigation, map/card
  synchronization, automatic and explicit follow-up invocation, revision parity and
  access from an independently authorized reviewer account.
- [ ] Send reviewer connection instructions and demo limitations privately after
  successful verification. Public listing submission is a separate decision.

Do not publish or deploy merely because local tests passed. Hosted 0.2.110 was deployed from main (owner screenshot); the fresh custom MCP
installation did not invoke HomeLens tools. HL-050 clarifies the supplier restriction.
0.2.111 initial custom-plugin discovery subsequently succeeded and the saved workspace was independently recovered in Redis. Conversational revision retrieval still failed. HL-051 adds a compact state read. Owner subsequently confirmed a budget change from $1.75M to $1.7M, six homes retained and the widget re-evaluated, despite the chat acknowledgement failing. HL-052 uses a compact criteria-mutation receipt plus read-back guidance, recognizes explicit full-bath lower bounds, and adds an opt-in saved-address radius check. Live conversational acknowledgement and independent reviewer acceptance remain release gates.

A new chat or standalone search starts an independent workspace with only the requested criteria. An explicit continuation may reuse a workspace. HL-053 clarifies this host routing contract; the server does not independently receive the original user prompt or an authenticated conversation identity. New-chat host behavior remains a live acceptance check.

## Known limitations and improvement roadmap

| Priority | Next improvement | Measure |
| --- | --- | --- |
| Release | Host reliability, durable workspace retention and reviewer access | Reopen same revision after refresh and controlled restart; verified independent reviewer access |
| P1 | Cross-provider identity and additive research | No dropped source records; explicit ambiguous duplicates; preserve contradictory facts |
| P1 | Source quality and authorized imagery | Attributable observations, clear missing-image fallback, no fabricated photos |
| P1 | Host latency and payload | First usable widget time and receipt size against recorded baselines |
| P2 | User identity, consent, workspace lifecycle and data rights | Access isolation, retention/deletion tests and approved provider agreements |
| P2 | Broader providers, geography and research criteria | Independent adapter contracts, benchmarked evidence quality and no unsupported eligibility claims |

The current 100-source-identity limit is disclosed in the widget and receipt.
Eligible homes meet mandatory requirements; preference-complete homes additionally
support every active preference. Candidates needing mandatory verification are
not recommendations. Owner screenshots confirmed a same-version 0.2.108 restart preserved the session,
revision 11, 100 saved entries and 88 eligible entries. Hosted 0.2.109 runtime verified;
we have not compared every individual evidence field or verified the latest runtime.

No claim of comprehensive inventory, current availability, confirmed school
assignment, accessibility certification, production privacy/security or public
directory approval is made. An anonymous demo is not a production account system.
See [deployment guide](RENDER-DEPLOYMENT.md), [install guide](INSTALL-AND-TEST.md),
[architecture](../architecture/OVERVIEW.md) and [product spec](../product/SPEC.md).
