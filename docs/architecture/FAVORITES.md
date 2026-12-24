# Favorites and durable storage extension

## Shipped design

The existing `WorkspaceRepository<T extends Revisioned>` (packages/data/src/workspace-repository.ts) is the persistence contract. Favorite IDs are part of the workspace, not a second independent store. This makes a single compare-and-swap commit cover favorites, criteria and the canonical snapshot. `favorites.ts` implements pure explicit membership and projection. The MCP refinement operation takes session ID, expected revision, canonical ID and desired membership, validates against that session's current property results, and allows favorites-only batches. No searches, external APIs, or ranking changes.

- Process-local repository: 100 workspaces, six-hour inactivity TTL, eviction or restart loses the shortlist; no cross-device or cross-session access promise. Opaque session ID is a capability, not authenticated identity.
- A favorite is a canonical ID, never a copied listing or user identity. If identity resolution replaces an unresolved ID, remove that stale favorite rather than silently transfer it. Same canonical ID remains valid across sort, filters and refinements.
- Report contains a revision-bound favorites list. A duplicate add/remove has the same membership but may advance the revision. Stale mutations fail atomically; UI refreshes instead of claiming a save on errors.
- Existing source retention restrictions still apply to the workspace; favorites do not extend permission to retain third-party data.

## Extension design (not implemented)

A durable adapter must maintain atomic CAS, snapshot isolation, expiry and tenant ownership; a database alone is not authentication. For a production asynchronous persistence adapter, introduce an async repository contract and migrate application/MCP call sites with concurrency tests; do not hide network I/O behind the existing synchronous in-memory interface.

Example relational model:
- users(id, external_auth_subject unique)
- workspaces(id, owner_id FK, revision, expires_at)
- favorites(owner_id FK, property_id, created_at, primary key(owner_id, property_id))
- properties(id, canonical_identity) with separate licensed source observations, provenance, display/retention permission and expirations

Evaluate authentication/authorization, row isolation, deletion/export, rate limits, retries and backups before storing user data. Never use a guessed ChatGPT identity or a shared global favorite list. Add source-specific retention and removal checks; only persist licensed or otherwise authorized observations. No bulk capture of third-party search output. User notes and favorites need clear privacy and deletion policies. A durable store must not silently promote an unresolved source record to an unrelated property.

Implementation estimate: 1–2 days for authenticated favorites and storage adapter; additional time for licensing, security review and migration. Small managed Postgres deployments can start around $0–25/month before usage and licensing costs (provider pricing changes); data acquisition is separate. No purchase or infrastructure commitment made for the interview build.

## Verification

Regression tests exercise real MCP submission/refinement/read/export, duplicate membership, stale revisions, unknown and cross-workspace IDs, transaction/criteria edits, identity projection and preservation of ranking/evidence. Repository contract already tests expiry/CAS/isolation. Hosted widget interaction requires owner smoke validation.

## Widget delivery hardening (0.2.61)

Live owner test reported two favorites at revision 3 with 38 saved properties retained, but the visual workspace remained at its loading screen. The exact host failure is unknown. Opening now returns a small session/revision bootstrap; the connected widget reads the same session with a widget-only projection, retaining all source records, decisions, favorites and displayed diagnostics but excluding duplicate report text and unused server audit models. Full canonical reads and revision-bound exports remain unchanged. A 15-second loading deadline and visible same-session retry (when the bootstrap arrived) replace indefinite loading; if the host connection or bootstrap is unavailable, reopen the saved workspace through ChatGPT. No property search, provider call or persistence migration is triggered. This is a mitigation, not proof of the host root cause.

## Cache-safe widget releases (0.2.62)

Owner screenshot showed the 49-entry bootstrap receipt in chat but an empty criteria-only view, consistent with an older cached bundle interpreting the new protocol. The exact host cache state is not observable. Version the resource URI from the runtime release, embed the build version in HTML and app initialization, reject mismatched server-side assets, and expose the widget version in the loading/help and diagnostics UI. Hosted smoke checks the versioned binding and actual HTML marker. Unsupported results no longer expose an empty search as a valid workspace. Refresh the host app's tool registration after updating the MCP server. Live host acceptance remains required.

## Responsive favorites (0.2.63)

The owner confirmed live widget Favorites but observed several seconds of delay. The widget now overlays pending desired membership on the last acknowledged revision immediately, patches heart/count/status elements without rebuilding the browse gallery, and uses a compact favorites-only mutation receipt from the existing revision-checked tool. The Favorites filter reflects optimistic removals; a failed or timed-out mutation restores acknowledged membership and instructs the user to refresh before retrying. One revision-changing request may be in flight; hearts are disabled during that request rather than queueing or silently applying repeated taps. Receipt validation checks session, exact next revision and the complete expected membership set. The full canonical state, input archive, ranking and exports are preserved; conversational refinements keep their existing full output. Network/host confirmation latency is not eliminated and live perceived responsiveness still needs testing.
