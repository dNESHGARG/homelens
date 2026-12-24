# HomeLens

**A ChatGPT-native home discovery and decision workspace**

Hiring Cafe take-home · Dinesh Garg · Release candidate **0.2.120** · December 24, 2026

[Product specification](docs/product/SPEC.md) · [Architecture](docs/architecture/OVERVIEW.md) · [Interaction design](docs/product/EXPLORER_UX.md) · [Reviewer handoff](docs/delivery/REVIEWER-HANDOFF.md) · [Roadmap](docs/delivery/ROADMAP.md)

## The product

**Assignment:** Build a ChatGPT plugin that helps users find US homes using arbitrary criteria, including properties that may not be for sale. Prioritize the experience inside ChatGPT.

A conventional listing search returns a set of filters and addresses. A conversation can express more: a patio with a particular view, room counts within the same main residence, proximity to family, or uncertain trade-offs. HomeLens brings that conversation into a saved, explorable decision workspace. Users can inspect what supports a result, change their requirements without restarting the search, and verify missing facts before deciding.

ChatGPT already discovers homes. HomeLens adds a source-attributed evidence ledger, explicit required versus preferred criteria, deterministic decision rules, revisioned saved state and a reusable interactive comparison surface. This differentiation is a product hypothesis, not a measured superiority claim; see [positioning](docs/product/DIFFERENTIATION.md) and [controlled benchmark](docs/quality/BASELINE-BENCHMARK.md).

### Current release

- Natural-language purchase, rental and historical/off-market research, using ChatGPT-hosted authorized discovery. Explicit user-selected external app results can be imported when source data is available and permitted.
- Interactive saved workspace with price, beds, baths, living area, market status, match groups, property links, favorites, source details, map and comparable criteria. Listing photos appear only when authorized data is available.
- Required versus preferred criteria, numeric thresholds, attributed qualitative evidence, known mismatches and unresolved requirements. Eligible homes meet mandatory requirements and have compatible actionable availability; preference-complete homes additionally meet every active preference.
- Conversational refinement, price-range controls, additive discovery and saved-result refresh. Re-evaluation preserves existing source observations, favorites and untouched criteria.
- User-triggered **Verify availability** and **Check missing requirements** actions for individual properties or up to four saved homes; use saved observations first, revisit existing listing sources only as needed, then attach attributed corrections and re-evaluate.
- Optional bounded nearby-school and straight-line radius research; source limitations and approximate distances are disclosed.

HomeLens does not own a listing database, scrape listing websites independently, inherit another app's credentials or guarantee real-time availability, comprehensive market coverage or physical verification. A source-attributed claim is not an independently verified claim.

## Try the reviewer demo

Reviewer connection details are provided privately to authorized reviewers. Follow [install and test](docs/delivery/INSTALL-AND-TEST.md) and [hosted deployment](docs/delivery/RENDER-DEPLOYMENT.md) for developer setup. Public directory publication is separate from reviewer connection and is not claimed.

1. Connect the hosted HomeLens app in ChatGPT and check the server version (expected **0.2.120**) with the read-only `get_homelens_runtime` tool.
2. In a fresh conversation, explicitly select HomeLens:
   > Find houses in Northern California under $1.75 million with at least 3 bedrooms and 3 bathrooms. Front and rear gardens and proximity to San Francisco are preferred.
3. Inspect the widget: matching requirements, missing evidence, status, source links, map and saved homes. Compare two homes or verify an unresolved requirement.
4. Explicitly select HomeLens for a follow-up:
   > Change my maximum budget to $1.5 million. Make a 15-mile straight-line radius from San Francisco mandatory, and prefer accessibility features. Preserve all saved properties and other criteria. Do not perform another property search.
5. Refresh the existing widget if needed. Check that the session is unchanged, revision advanced, saved homes are preserved and eligibility has been recalculated. If desired, use a separately selected property app to find additional homes and explicitly ask HomeLens to import the permitted attributed results to that workspace; this is optional, not required for the demo.

A new standalone search starts fresh; an explicit continuation preserves the selected workspace. Live inventory varies. Do not expect a fixed property count or assume every source supplies all fields. The host may choose not to invoke an app automatically; select HomeLens for state mutations and verification actions. See [reviewer handoff](docs/delivery/REVIEWER-HANDOFF.md) for the full QA gate.

## Architecture

```mermaid
flowchart TD
    U[User in ChatGPT] --> H[ChatGPT host]
    H --> D[Authorized public discovery]
    D --> H
    H -->|Attributed observations and criteria| M[HomeLens MCP server]
    M --> A[Application: identity, evidence, workspace]
    A <-->|Revisioned state| R[Workspace repository]
    R --> P[Process-local or optional Redis]
    A --> E[Deterministic reconciliation and ranking]
    E --> C[Canonical decision projection]
    C --> W[Interactive widget]
    C --> T[Compact receipt and comparison report]
    W --> U
    T --> H
```

The LLM handles natural-language interpretation, discovery and bounded review of attributable qualitative evidence. HomeLens validates supplied observations, reconciles property identities, handles explicit contradictions and computes canonical eligibility/ranking. The same projection drives cards, ranking, criteria results and saved comparison. Chat prose is guided by the canonical receipt but the host cannot be forced to conform.

Refinement follows a revision-checked read → edit → re-evaluate → persist → refresh loop. Both evidence corrections and criteria changes use the existing workspace; missing acknowledgement is resolved by reading back before retrying. The visible widget checks for newer saved revisions and manual Refresh is a fallback. Neither refresh nor criteria-only edits initiate discovery.

| Layer | Location | Responsibility |
| --- | --- | --- |
| Host contract | `plugins/homelens/` | Skill, shared search/verification contract, plugin manifest |
| MCP transport | `apps/mcp-server/` | Tool validation, runtime/state receipts, resource delivery |
| Application | `packages/application/` | Workspace, ingestion, identity, evidence reconciliation, canonical projections |
| Domain and ranking | `packages/domain/`, `packages/ranking/` | Typed criteria, matching, deterministic evaluation |
| Provider adapters | `packages/data/`, `packages/providers/` | Optional independent integrations and bounded public enrichment |
| ChatGPT widget | `clients/chatgpt/` | Responsive cards, galleries, filters, evidence, map, favorites, user actions |

See [architecture overview](docs/architecture/OVERVIEW.md), [ingestion architecture](docs/architecture/INGESTION.md), [data architecture](docs/architecture/DATA.md), [ranking](docs/architecture/RANKING.md) and [client architecture](docs/architecture/CLIENTS.md).

## Design principles

- **Conversation first:** search with natural language; refine without starting over. Avoid duplicating a full property list in chat when the widget is available.
- **Evidence first:** separate source-supported, unconfirmed, conflicted and failed criteria. A current sale badge and the availability criterion use the same reconciled listing status. An explicit current sale banner is not a historical sale; bare Active alone does not prove a purchase opportunity.
- **Explainable decisions:** visible must-haves, preferences, price differences and source details. Unknowns do not count as matches. Detached alone does not establish single-family; related features and multi-dwelling counts are not silently combined.
- **Small-screen browse:** concise property cards, navigable sections, coordinated map/selection and expandable evidence. Show known alternatives rather than invent exact matches.
- **Targeted actions:** verify an unresolved requirement or availability on the saved home; no automatic promotion and no hidden new discovery.

See [property explorer UX/design](docs/product/EXPLORER_UX.md) and [user journeys](docs/product/JOURNEYS.md).

## Release and validation

| Item | Status at documentation update |
| --- | --- |
| Release source | 0.2.120 merged to main in [PR #134](https://github.com/dNESHGARG/homelens/pull/134); release commit [441188af](https://github.com/dNESHGARG/homelens/commit/441188af7b304fb6f3b77ebf94bdce871a1b52e0) |
| Recent stabilization | [HL-060 PR #133](https://github.com/dNESHGARG/homelens/pull/133): precise listing badges, classification review, bounded verification |
| Owner smoke check | Owner reported latest release appears to work; not an exhaustive recorded acceptance result |
| Automated checks | Changed TypeScript syntax and targeted smoke checks passed for HL-060. Existing suite/build passed on earlier candidates; full 0.2.120 check/build not independently run in the restricted checkout |
| Hosted deployment identity | Verified by hosted runtime read: 0.2.120, exact release commit 441188af, Redis persistence; no workspace or discovery invoked |
| Reviewer access | Verify using an independently authorized account before sending access instructions |
| Public app listing | Not claimed published or approved |

For the final release, run existing checks once on the approved release checkout; no new tests or features required unless a submission-blocking failure is discovered.

```bash
npm ci
npm run check
npm run build:widget
npm run smoke:hosted -- https://ACTUAL_HOST/mcp --commit="<DEPLOYED_COMMIT>"
```

The hosted smoke is read-only: no property search or workspace mutation. Use one focused live host flow in the reviewer walkthrough, not repeated discovery runs. See [test plan](docs/quality/TEST_PLAN.md) and [reviewer handoff](docs/delivery/REVIEWER-HANDOFF.md).

## Known limitations and next steps

| Priority | Improvement | Success measure |
| --- | --- | --- |
| Release | Host reliability, durable workspace continuity, independent reviewer access | Same session/revision restored; correct canonical counts; reviewer can connect |
| P1 | Cross-provider identity and additive research | Retain permitted source records, report uncertain duplicates and contradictions |
| P1 | Source quality and authorized imagery | Better attributable field coverage, clear missing-image behavior |
| P1 | Host latency and payload | First usable widget time and receipt size measured against baselines |
| P2 | Production identity, consent, retention/deletion and data rights | Isolated accounts and validated lifecycle; provider agreements |
| P2 | Broader providers, geography and research criteria | Adapter coverage and benchmarked evidence quality |

The current workspace supports up to 100 source identities, not necessarily 100 distinct homes. Optional Redis continuity is intended for authorized demo use; the anonymous reviewer demo is not a production account system. No guarantee of school assignment, accessibility certification, route/commute times or full inventory. The [roadmap](docs/delivery/ROADMAP.md) contains broader future work.

## Documentation map

| Document | Purpose |
| --- | --- |
| [Reviewer handoff](docs/delivery/REVIEWER-HANDOFF.md) | Product synopsis, diagrams, walkthrough, validation gates and limitations |
| [Product specification](docs/product/SPEC.md) | Assignment, product scope, criteria and functional requirements |
| [Product differentiation](docs/product/DIFFERENTIATION.md) | Why HomeLens beyond ordinary ChatGPT; hypotheses |
| [Design / UX](docs/product/EXPLORER_UX.md) | Interaction model and visual direction |
| [User journeys](docs/product/JOURNEYS.md) | Scenarios and acceptance behavior |
| [Architecture](docs/architecture/OVERVIEW.md) | Components, ownership and evidence boundaries |
| [Ingestion](docs/architecture/INGESTION.md) | Source-independent evidence and lineage |
| [Data](docs/architecture/DATA.md), [ranking](docs/architecture/RANKING.md), [clients](docs/architecture/CLIENTS.md) | Detailed system design |
| [Installation](docs/delivery/INSTALL-AND-TEST.md), [deployment](docs/delivery/RENDER-DEPLOYMENT.md) | Run locally, connect and deploy |
| [Test plan](docs/quality/TEST_PLAN.md), [benchmark](docs/quality/BASELINE-BENCHMARK.md) | Reproducible checks and evaluation boundaries |
| [Roadmap](docs/delivery/ROADMAP.md), [milestones](docs/delivery/MILESTONES.md) | Future priorities |
| [Decision log](docs/decisions/LOG.md), [agent handoff](docs/agents/STATE.md) | Technical evolution and recorded verification |
| [Full index](INDEX.md) | All project documentation |

## Run locally

Requires Node.js 24 and project dependencies. No paid listing provider is required.

```bash
npm ci
npm run check
npm run dev
```

The MCP endpoint defaults to `http://127.0.0.1:8787/mcp`. Connect through the authorized local tunnel/client described in the [installation runbook](docs/delivery/INSTALL-AND-TEST.md). The dev command builds the widget before starting the MCP server. For an authorized remote package, use `npm run package:plugin -- --endpoint https://ACTUAL_HOST/mcp`; packaging does not deploy or publish the app.

### Engineering standards

- No fabricated property facts, locations, scores, test results or photos; retain source lineage and unknowns.
- Keep test/benchmark fixtures separate from runtime. Protect credentials and respect provider rights and permissions.
- Use one canonical decision path. No hosted CI or automatic merge; owner approves release.
- MIT license for HomeLens source. External listing content and imagery remain subject to their original owners' rights.

## Developer reference

<details>
<summary>Offline replay, school enrichment and workspace persistence</summary>

### Offline replay (no search or network)

Replay an authorized local lightweight input JSON against the canonical engine and optionally compare a recovered baseline response:
```bash
node --experimental-strip-types scripts/replay-lightweight.mjs /path/to/arguments-derived.json /path/to/response.json
```
The script asserts exact submitted-fact and presentation-model preservation, prints baseline/replay metrics to stderr and organized consumer text to stdout. It does not redistribute the investigation archive or establish current listing availability.

For the release gate, prefer the actual in-memory MCP replay. It accepts one or
more original lightweight argument JSON files or full revision-1
`get_home_input_debug` exports. No dev server, tunnel, connector refresh,
ChatGPT prompt, or HTTP fetch is needed:

```bash
npm run check
npm run replay:offline -- /path/to/original-arguments.json /path/to/input-debug.json
```

Checks include archive checksum/value equality, full fact lineage, inventory
count, all retained observation rows, exact report/resource parity and report
checksum. Keep actual listing captures outside Git; use synthetic fixtures for
committed tests. Replay validates processing, not live discovery recall,
connector display, or listing freshness. A fresh host search is a separate,
occasional integration acceptance test.

### Inspect captured results visually (no live search)

```bash
npm run preview:offline -- "/absolute/path/to/HomeLens-original-arguments.json"
```

Use an actual existing file path (drag the JSON from Finder into Terminal).
The command builds the current widget, replays the capture via in-memory MCP,
verifies the report and widget snapshot, writes a private temporary HTML
preview and exact Markdown report, and opens the HTML in your default browser
on macOS/Linux/Windows when supported. Add `--no-open` to generate files only.
The terminal prints their actual paths. No dev server, tunnel, ChatGPT prompt,
or provider fetch is required. Do not commit or upload the private output;
delete the printed temporary folder after review.

Tabs expose the full comparison, bundled widget, canonical text, per-source
canonical evidence and decisions, exact report, original JSON and fact
lineage. The widget uses an isolated simulated host and read-only snapshot;
no criterion writes, provider calls, external images or link navigation are
supported. Sorting, section filters and evidence inspection use the widget's
own logic. This is not ChatGPT rendering, nor a live availability check.
The preview does not reconstruct the host's final prose or any later
workspace revisions. A browser/layout acceptance check remains separate from
the automated report and message-wiring test.

To test an explicitly approved preference change on a frozen capture, pass
one or more `--prefer=CRITERION_ID` flags to either offline replay or preview.
Use IDs from the original JSON (not criterion labels). For example:

```sh
npm run preview:offline -- "/absolute/path/to/HomeLens-01.json" --prefer=c5 --prefer=c6 --prefer=c7
```

This creates a new in-memory revision using the actual refinement tool; it
does not rewrite the capture or perform discovery. The original JSON tab
remains revision 1, and the comparison, widget and report reflect the
refined revision. The command fails on unknown or duplicate IDs.

### Free nearby-school enrichment (US)

For an explicitly requested nearby-school check, HomeLens uses a bounded saved-home research flow. Normal initial discovery retains available listing-reported school facts without launching independent research. US Census Geocoder
(address-range estimates) and NCES EDGE public school locations require no API
key. Distances are straight-line estimates, not routes or enrollment evidence.
School source failures do not invalidate the saved search. Read/export/offline
replay never call providers. Set `HOMELENS_PUBLIC_SCHOOLS=off` to disable
external requests, or submit `skipSchoolResearch:true` for a no-research search.

Optional free California academic indicators (run once, then start/restart MCP):

```sh
npm run schools:prepare-ca
npm run dev
```

This downloads public CDE 2026 ELA and Mathematics indicator files and the
official CDE 2025–26 school identity crosswalk. Only school-level all-student
distance-from-proficiency and exact school IDs are retained; no demographics.
The generated `.homelens-data/ca-school-academics.json` is ignored by Git.
Override the file path with `HOMELENS_CA_ACADEMICS_PATH`. The academic snapshot
is optional: absent/corrupt data means directory-only results. Schools with both
CDE measures appear first by the lower subject DFP, then distance. Those
measures are not a 1–10 rating. Coverage/assignment/enrollment are not guaranteed.
No provider keys or paid Google/SchoolDigger plans required.

#### Provider composition

School research is assembled in `packages/providers/src/public-schools.ts`.
`Geocoder`, `SchoolDirectoryProvider` and `SchoolAcademicProvider` are
independent injected contracts. A new adapter can be added to the configured
array without modifying the MCP tools, ranking logic or widget. Geocoders
are ordered fallbacks (saved listing coordinates take precedence); directories
are queried concurrently and merged conservatively by exact school name/address.
Academic adapters receive source-attributed directory identities in a batch.
Ratings retain their original scales and provenance; no blended rating.
A provider failure or truncated result marks coverage incomplete, not zero schools.
The widget's external map links also use an injectable `MapLinkProvider`;
Google Maps links are not a Google Maps API integration. The interactive overview map uses USGS map imagery; driving routes and commute estimates are not implemented. Any new external provider requires its own licensing,
timeouts, quotas and credentials review before enabling it.

### Optional private local restart recovery

The server defaults to process-local, six-hour inactivity-expiring sessions. For single-user development only, when you have permission to retain **all** submitted listing data and source observations locally, use a dedicated private directory:

```bash
mkdir -p .homelens-data/workspaces
chmod 700 .homelens-data/workspaces
HOMELENS_LOCAL_WORKSPACE_DIR=.homelens-data/workspaces npm run dev
```

Use the same directory and session ID after restarting. Canonical observations, criteria, favorites and revision survive local restarts; no duplicate ranked snapshot is stored. Entries expire after six hours of inactivity (pruned on access), with a maximum of 100. The files are private local JSON, not encrypted; delete the dedicated directory to remove them and do not share or commit it. This opt-in is rejected in hosted/public demo mode and does not recover previously lost process-local sessions. Run only one server process against a directory.

### Hosted workspace continuity (optional Redis)
For the authorized hosted demo, use a dedicated Upstash Redis database (free tier if sufficient). This fixes lost sessions after Render restarts or instance changes; no property searches or LLM calls are added. It is disabled by default. Only enable if you have permission to retain **all** submitted source data and have informed demo participants about the retention. The anonymous demo uses an unlisted bearer workspace ID, not authenticated user accounts; do not enable this mode for unrestricted production use or data with incompatible provider terms.

1. Create a dedicated Redis database and obtain its HTTPS REST URL and read/write REST token. Do not paste secrets into chat, commit them, or expose them in widget code.
2. Generate a stable private encryption key locally: `openssl rand -base64 32`.
3. In the Render service's Environment settings, add:

| Variable | Value |
| --- | --- |
| `HOMELENS_WORKSPACE_REDIS` | `1` |
| `HOMELENS_WORKSPACE_RETENTION_AUTHORIZED` | `1` only after the authorization/notice above |
| `HOMELENS_WORKSPACE_REDIS_URL` | Redis REST HTTPS URL |
| `HOMELENS_WORKSPACE_REDIS_TOKEN` | Redis read/write REST token |
| `HOMELENS_WORKSPACE_ENCRYPTION_KEY` | Stable generated key |
| `HOMELENS_WORKSPACE_REDIS_NAMESPACE` | Optional; default `homelens:workspace:v1` |

Keep the same database, namespace and key across Render redeploys. Unset local-directory retention. A configuration error prevents startup rather than silently falling back. Check the runtime receipt for persistence `redis` after redeployment. New sessions survive restarts; already lost process-local sessions cannot be recovered.

The store encrypts and compresses canonical state/authorized archives using AES-256-GCM, omits duplicate derived snapshots, and HMACs IDs in Redis keys. Records expire after six hours of inactivity; max 100 active sessions and 1.5 MB encoded size each, with a 12 MiB decompression bound. Full capacity rejects writes without evicting active sessions. Reads renew expiry; mutations atomically check revision before replacing data. If an acknowledgement is lost, read before retrying; never repeat discovery automatically. Changing the encryption key or namespace makes existing saved sessions inaccessible. Redis service fees/quotas and provider backup retention are governed by the chosen plan; the app does not purchase capacity or enforce a provider-wide billing limit.

Local automated tests exercise the REST protocol with a synthetic in-memory double (including lost acknowledgements, stale revisions, expiry, and new MCP connections). No live Redis call is required for development; actual provider execution and Render restart recovery require a later authorized smoke test.


</details>
