# HomeLens — reviewer handoff

**Hiring Cafe take-home · Dinesh Garg · Release candidate 0.2.126 (main merged; hosted runtime verified; owner-recorded walkthrough observed; independent reviewer acceptance pending)**

## Product synopsis

HomeLens is a ChatGPT-native property research and decision workspace. Discover homes
with ChatGPT or explicitly selected property providers, then retain and evaluate those
source-attributed results in a single workspace. The product is not an inventory
broker or a replacement for listing sites. Its differentiation is cumulative
context, evidence, consistent evaluation and an interactive decision surface.

The motivating earlier owner-observed conversation grew from 7 to 28 to 43 saved source
records using ChatGPT, Redfin and Zillow, then added schools, accessibility and
a 15-mile limit without a new discovery. Records are not necessarily unique homes.
That hosted session exposed a separate conversational radius calculation while
canonical recommendations remained zero. Earlier releases addressed that gap with
typed straight-line radius evaluation and shared research findings, tested using a
synthetic 7→28→43 fixture rather than the private live listing payload.

The final stabilization aligns listing badges and availability criteria, normalizes explicit whole-property room counts and garage capacity, and keeps partial support of a compound requirement unconfirmed. Fullscreen-preferred presentation opens the saved workspace in the ChatGPT side panel on supported hosts. Commute context and criteria read-back now preserve explicit limit direction and traffic conditions; route verification is not implemented. Direct widget filter changes, favorites and comparison operate on saved state; unreliable auto-sent chat actions were removed. Conversational verification remains available when HomeLens is explicitly selected. The discovery handoff contract now reconciles saved addresses against attributable encountered leads and permits one additive repair from existing context, without another search or silent workspace replacement.

See the [README](../../README.md) for the reviewer-first product overview and [UX design](../product/EXPLORER_UX.md) for the interaction model.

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

1. Connect the hosted HomeLens app as an authorized custom MCP connection in ChatGPT. The read-only `get_homelens_runtime` tool should report **0.2.126**. Public ChatGPT review has not yet been submitted.
2. Start a fresh conversation and select HomeLens:
   > Find houses in Marin County with at least 3 bedrooms, 3 bathrooms, sunset water views, outdoor entertaining space, and a two-car garage.
3. Inspect the side-panel widget, then select HomeLens in the same conversation:
   > We can remove the sunset view criterion. Keep my saved homes and other requirements.
   This re-evaluates existing saved homes without a new search.
4. Select HomeLens again to explicitly request discovery:
   > Perform another search using my updated criteria and add the results to the existing workspace.
5. In the widget, change a remaining requirement from Required to Not needed (for example, a separately retained water-view criterion). Inspect how homes move between recommendation groups. Favorite two homes, then select HomeLens and ask:
   > Compare my favorited homes.
   Only favorites should be compared, without a new search. Refresh the widget if needed.

Simpler standalone example: **Find homes for sale in Oakland under $1.2 million with at least three bedrooms and a patio.**

Optional advanced follow-ups include schools, accessibility preferences, a specified straight-line radius, and permitted attributable results from a separately selected property app.

Explicitly select HomeLens for actions that need fresh data or saved-state changes.
For criteria-only changes, read the lightweight workspace state if the current revision or criteria are uncertain, then refine the existing session. Detailed property evidence remains available through the full workspace read.
The host may automatically invoke an installed plugin when relevant; neither
automatic selection nor presentation compliance is guaranteed. Previous chat
results remain discussable without another action.

## Release / QA gate

- [x] Synthetic multi-provider 7→28→43 in-process MCP fixture, preserved records,
  preferences, favorites, exact revision and report, canonical radius outcomes,
  attributable partial research.
- [x] Release 0.2.126 merged to develop ([PR #148](https://github.com/dNESHGARG/homelens/pull/148)) and main ([PR #149](https://github.com/dNESHGARG/homelens/pull/149)).
- [x] Hosted runtime read confirmed version 0.2.126, application release commit `f6230a09662c4308b2423247f0296ee5e37f1a72`, and Redis persistence; no search or workspace required.
- [x] Owner recorded the Bay Area flow described below; this is a focused demo, not exhaustive acceptance.
- [ ] Release-branch full typecheck, deterministic tests, build, package, and recorded offline replay.
- [ ] Controlled restart/concurrent-write checks where needed and approved; do not reset the working demo.
- [ ] Verify complete MCP/resource health using `npm run smoke:hosted` if not already checked on the approved release.
- [ ] Limited Instant host check: actual widget mount, gallery navigation, map/card
  synchronization, automatic and explicit follow-up invocation, revision parity and
  access from an independently authorized reviewer account.
- [ ] Send reviewer connection instructions and demo limitations privately after
  successful verification. Public listing submission is a separate decision.

The working release is frozen for submission. This is a time-boxed, working prototype; not all scenarios and bugs have been tested or fixed. No new features or tests are planned before handoff unless a submission blocker is discovered. Independent reviewer acceptance, a complete release suite and broader live host coverage remain future work. The reviewer demo uses a custom MCP connection, not a public ChatGPT directory listing; public review has not been submitted.

A new chat or standalone search starts an independent workspace with only the requested criteria. An explicit continuation may reuse a workspace. HL-053 clarifies this host routing contract; the server does not independently receive the original user prompt or an authenticated conversation identity. New-chat host behavior remains a live acceptance check.

### Owner-recorded Bay Area walkthrough (v0.2.126)

- Started with 3+ bedrooms, 3+ bathrooms and a $1.5M cap; no unsolicited property-type filter appeared in the final widget.
- Conversationally added a 45-minute drive to San Francisco in traffic, clarified a 10 AM departure and changed the commute to a must-have (chat acknowledged revision 3). Increased budget to $2.5M (revision 4), requested additional discovery (revision 5), and clarified downtown San Francisco (revision 6).
- Chat receipts reported 8 → 12 → 20 saved properties, including eight additional Oakland candidates at revision 9, with the original two favorites retained. The final widget showed 20 saved homes and two favorites.
- With the commute mandatory, chat reported zero fully confirmed matches: city-level commute estimates were not treated as address-specific traffic evidence. After the owner disabled the commute requirement directly in the widget, the widget showed 15 eligible, three needing verification and two with unclear availability. This was an intended re-evaluation, not an inventory search.
- Initial discovery was geographically concentrated; the owner explicitly requested more Oakland/Emeryville leads. Only five of 20 homes were mapped at the captured point. Some follow-up prose repeated unstated garage/outdoor suggestions; host presentation and invocation remain imperfect.

These are owner-observed screenshots/recorded demo outcomes, not a controlled acceptance suite or independent audit of the saved revisions. Traffic-aware routing and comprehensive inventory discovery remain future work. Prioritize source coverage through authorized listing feeds, brokerage/builder inventories and off-market research; track coverage by geography and source, de-duplicate, and distinguish unknown coverage from a complete search.

## Known limitations and improvement roadmap

| Priority | Next improvement | Measure |
| --- | --- | --- |
| Release | Host reliability, durable workspace retention and reviewer access | Reopen same revision after refresh and controlled restart; verified independent reviewer access |
| P1 | Broader authorized discovery and cross-provider identity | No dropped source records; explicit ambiguous duplicates; preserve contradictory facts |
| P1 | Source quality and authorized imagery | Attributable observations, clear missing-image fallback, no fabricated photos |
| P1 | Host latency and payload | First usable widget time and receipt size against recorded baselines |
| P2 | User identity, consent, workspace lifecycle and data rights | Access isolation, retention/deletion tests and approved provider agreements |
| P2 | Broader providers, geography and research criteria | Independent adapter contracts, benchmarked evidence quality and no unsupported eligibility claims |

The current 100-source-identity limit is disclosed in the widget and receipt.
Eligible homes meet mandatory requirements; preference-complete homes additionally
support every active preference. Candidates needing mandatory verification are
not recommendations. Owner screenshots confirmed a same-version 0.2.108 restart preserved the session,
revision 11, 100 saved entries and 88 eligible entries. Hosted 0.2.109 runtime verified;
we have not compared every individual evidence field. The 0.2.126 hosted runtime and exact release commit are verified; independent reviewer access remains pending. Host app selection/permissions and complete discovery handoff are not guaranteed. HomeLens cannot recover source identities that were never submitted; missing leads must be disclosed rather than reconstructed.

No claim of comprehensive inventory, current availability, confirmed school
assignment, accessibility certification, production privacy/security or public
directory approval is made. An anonymous demo is not a production account system.
See [deployment guide](RENDER-DEPLOYMENT.md), [install guide](INSTALL-AND-TEST.md),
[architecture](../architecture/OVERVIEW.md) and [product spec](../product/SPEC.md).
