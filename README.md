# HomeLens

**Evidence-aware real-estate decisions inside ChatGPT.** HomeLens evaluates source-attributed property observations supplied by its host against explicit must-have and preferred criteria. Its primary interface is ChatGPT's native response UI.

> ChatGPT can already find and compare homes. HomeLens aims to make each decision reproducible, source-attributed, and explicit about what remains unknown. A measurable advantage over ordinary ChatGPT has **not yet been established**.

## Reviewer quick start — 0.2.63

HomeLens is a ChatGPT-first decision layer, not a separate property marketplace.
Connect the reviewer-provided HTTPS MCP endpoint as a custom app in a
ChatGPT environment that supports custom MCP connections. Select **HomeLens**
in a new conversation. No local server or provider API key is needed for the
hosted demo. See the [deployment and acceptance runbook](docs/delivery/RENDER-DEPLOYMENT.md).

Try this conversation:

1. Find houses in Northern California under $1.75 million with at least 3
   bedrooms and 3 bathrooms. Front and rear gardens, good elementary schools
   and proximity to San Francisco are preferred.
2. Open the saved interactive HomeLens workspace. Do not search again.
   Inspect recommended homes, evidence, trade-offs and unavailable homes.
3. Favorite one property using its heart control; open Favorites and refresh
   the saved workspace. Favorites should retain membership within the same
   session. You can also ask ChatGPT to add, list or remove a favorite by address.
4. Make the front garden mandatory, keeping all other criteria unchanged.
   Reevaluate the existing saved properties without another property search.
5. Ask for nearby school research for the next eligible saved homes, if any,
   and retrieve the exact updated comparison report without searching again.

The actual properties and number of results vary with host discovery.
HomeLens does not guarantee inventory completeness, host narrative fidelity,
widget invocation or that the host will attach a downloadable file. The
canonical saved workspace and revision-bound comparison are the decision
record. If the host omits an interactive widget or download, explicitly
request the saved workspace or exact comparison rather than a new search.

Favorites are session-only. A restart, expiration or eviction can lose the
workspace; the heart shows pending membership immediately where possible, but
server acknowledgment can take a few seconds. See [Favorites architecture and
durable-storage extension](docs/architecture/FAVORITES.md). Nearby school
research distinguishes reported ratings, independent school locations and
academic measures from enrollment. Distance to a city is approximate and
does not represent commute time.

## Product direction

HomeLens is an interactive, evidence-aware US home finder inside ChatGPT. Users can describe unusual criteria, classify them as Must have / Good to have / Not needed, inspect source-supported versus unresolved facts, and adjust priorities for explainable property rankings. See [product spec](docs/product/SPEC.md) and [baseline research](docs/product/DIFFERENTIATION.md).

**Important:** HomeLens is not yet a complete independent listing search. The current HomeLens MCP path requires ChatGPT or another authorized caller to pass sourced property observations explicitly; a source URL is not independent proof that the service inspected the page.

## Current capabilities

- **HomeLens plugin (skills + MCP)** — `plugins/homelens/` contains the portable behavioral workflow for natural-language home discovery and evidence-aware assessment using the host's authorized tools. Its bundled MCP manifest points at the local development server; the same search contract is delivered by the server for direct tunnel connections.
- **MCP server** — `apps/mcp-server/` exposes `submit_discovered_homes`, `submit_home_search`, `get_home_workspace`, `refine_home_workspace`, `rank_sourced_properties`, `review_sourced_properties`, `evaluate_property_evidence`, and `compare_property_evidence`. The primary user-facing search starts with `submit_discovered_homes`; the structured `submit_home_search` remains available for advanced research. These tools deterministically evaluate property records **supplied by the caller**. The source-linked review accepts an HTTPS URL and observation metadata but **does not fetch the URL, verify its contents, inspect photographs, or establish current listing activity**.
- **HomeLens widget** — `clients/chatgpt/` presents a source-backed ranked workspace with editable constraints, transparent evidence, Buy/Rent/Both views and expandable source details. The old criteria-only `preview_home_search` entry point was removed from the live MCP registry because it could be selected instead of searching. Do not use the standalone empty widget as a substitute for source-backed results.
- **Optional provider integration** — RentCast adapter code and a quota-gated smoke test exist, but live provider-backed discovery is **not connected to the public HomeLens MCP workflow**. Do not run the paid smoke test just to evaluate the repository.

## Verified and unverified claims

The 0.2.63 feature candidate passed 325 automated tests, TypeScript, widget build,
plugin packaging and a loopback MCP smoke check. The owner exercised local
host Favorites and refresh; some lag remains after the responsiveness fix.
The exact hosted commit, reviewer connection and hosted end-to-end run are
separate release gates; they are not established by this local evidence.

The developer tested HomeLens Enhanced through a connected ChatGPT Desktop MCP session, including a successful reported invocation of `review_sourced_properties` with real Oakland property source references. That demonstrates the host-to-tool handoff, **not** independent source verification or market-wide listing accuracy. Historical source-reported claims are not the same as physical inspection or verified active listings.

The HL-008 benchmark ([clean-history PR #28](https://github.com/dNESHGARG/homelens/pull/28)) contains fixed scenarios, a historical source-packet example, a scoring script and tests under `benchmarks/`, `scripts/`, and `tests/`. These are **benchmark-only artifacts, never runtime inventory**. Full chat transcripts were deliberately omitted from the replacement branch. Early unassisted ChatGPT responses performed well; no head-to-head superiority result is claimed.

## Avoiding legacy preview routing

HomeLens must not advertise `preview_home_search` through the MCP server or call it from the embedded widget. Ordinary prompts (such as "Find a 3-bedroom home in Oakland") should use an authorized host search followed by `submit_discovered_homes`, which finalizes the initial revision and returns organized plain text in one call. Use show_home_workspace only when the user explicitly requests the widget. The widget itself does not crawl property websites; it presents caller-supplied source claims.

HomeLens is a single user-facing plugin. Direct custom-MCP tunnel registration as HomeLens receives the same shared initial-search contract as the packaged skill, without a second install. Refresh the connection after server changes. The local package bundles the skill and loopback MCP server configuration; a remote package can be generated once a real endpoint exists. See the [installation runbook](docs/delivery/INSTALL-AND-TEST.md).

## Run locally

Requires Node.js and package dependencies installed.

```bash
npm install
npm run check
npm run build:widget
npm run dev
```

The MCP endpoint defaults to `http://127.0.0.1:8787/mcp`. Connect via an appropriate authorized local tunnel/client to test in ChatGPT. A running server alone does not imply the plugin is installed or published.

## Architecture and project references

- [HomeLens plugin and installation notes](plugins/homelens/README.md)
- [Product spec](docs/product/SPEC.md)
- [Architecture and evidence boundaries](docs/architecture/OVERVIEW.md)
- [Delivery roadmap](docs/delivery/ROADMAP.md)
- [Benchmark protocol](docs/quality/BASELINE-BENCHMARK.md)
- [Agent working contract](AGENTS.md)

## Engineering standards

- Production paths are driven by caller inputs or explicitly authorized sources. **No hardcoded locations, property listings, synthetic source timestamps, matches, rankings or scores in production output.**
- Missing evidence stays unknown. Source-attributed does not mean independently verified. Listing status is not inferred from property attributes or HTTP success.
- Test fixtures and benchmark transcripts stay separate from runtime code and are clearly labeled. Never copy private user content or access tokens into public fixtures.
- Keep code and documentation proportional to delivered functionality. Every public capability claim must be demonstrable from a concrete tool invocation and tests.
- No hosted CI or auto-merge. The maintainer validates checks locally before merging.

## License

MIT for HomeLens source. External listing data and images are subject to their original owners' terms and rights.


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

The running MCP server automatically checks up to five promising saved homes
when relevant listing-reported school information is missing or below the
screening threshold (8/10 unless explicitly higher). US Census Geocoder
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
Google Maps links are not a Google Maps API integration. Route/tiles services
are not implemented. Any new external provider requires its own licensing,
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

