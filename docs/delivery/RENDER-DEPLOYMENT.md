# HomeLens hosted reviewer demo (HL-002 / #2)

This release uses a single Render Node web service, separate from all other projects. No Cloudflare changes, provider credentials, database, or automatic CI. The owner creates and pays for the hosting service; the repository alone does not deploy anything.

## Create the service

1. On https://dashboard.render.com/ choose New > Web Service, connect only the HomeLens GitHub repository, and select the owner-approved branch (test the review branch before switching to develop). Root directory: blank (repository root).
2. Use Node runtime, build command `npm ci --include=dev && npm run build:widget`, start command `npm start`, health check `/health`, one instance, and auto-deploy off. Choose an always-on plan only after reviewing the displayed price; free instances can sleep and lose workspaces.
3. Set `NODE_VERSION=24.24.0`, `HOST=0.0.0.0`, `HOMELENS_PUBLIC_DEMO=1`. Render supplies PORT and RENDER_EXTERNAL_HOSTNAME. Do not add the local RentCast or Redis credentials, or upload .env. Use the provider-assigned onrender.com hostname; no custom domain is needed for the reviewer connection.
4. After deployment, take the exact HTTPS URL from the dashboard. Run the read-only hosted verification below (not just a successful build), then connect ChatGPT as a custom MCP server and test a fresh search, refinements, school research, downloads and original listing links.
5. Package using `npm run package:plugin -- --endpoint https://ACTUAL_HOST/mcp`. Do not publish the loopback package.

## Verify the deployed build before reviewer testing

From a checkout of the exact approved deployment commit, after dependencies are installed, run:

```sh
npm run smoke:hosted -- https://ACTUAL_HOST/mcp --commit="$(git rev-parse HEAD)"
```

Replace ACTUAL_HOST with the assigned Render hostname. Use the full SHA of the commit
actually approved for deployment, not a branch name. The check verifies health,
MCP initialize identity/version, runtime receipt and build commit, required tools,
workspace widget binding, and the static widget resource. A missing or different
commit fails; Render normally provides `RENDER_GIT_COMMIT`. The command creates no
workspace and invokes no search or school provider. A loopback-only development
check may omit the commit; that is not proof of deployed build identity.

A pass establishes transport/resource readiness only. Separately verify a fresh
ChatGPT connection, actual widget rendering, criteria changes and comparison
downloads for the correct revision, school lookup and accurate results. Record the
runtime receipt and any permission prompts. An HTTP health response by itself
cannot validate an MCP connection. Process-local workspaces can disappear on restart.

## Public access limitations

The reviewer demo is intentionally anonymous and accepts caller-supplied source data only. No paid provider calls; no customer accounts, auth or durable storage. If school preferences trigger enrichment, bounded free public lookups may send a listing address to the Census geocoder and coordinates to the public school directory. Optional California academic data is locally prepared; it is not bundled by this deployment. Set `HOMELENS_PUBLIC_SCHOOLS=off` to explicitly disable independent school research. Workspace UUIDs are bearer capabilities; never share them or log payloads. The process keeps at most 20 workspaces for up to six hours of inactivity and eviction/restart/deploy can lose them. A single process-wide request/concurrency ceiling rejects overload; it is not identity, DDoS protection or a billing cap. Do not market this as production-scale or durable user storage. Review service metrics and disable the endpoint if abused. Add account isolation and an explicit retention/deletion policy before broad rollout.

If a public directory submission is independently pursued, put the exact portal challenge in `OPENAI_APPS_CHALLENGE` (Render environment; no commit) and check that the HTTPS `/.well-known/openai-apps-challenge` returns only the token. Complete identity, scans, policy and submission fields separately. Current task is reviewer-accessible deployment, not a claim of public approval.

References: https://render.com/docs/deploy-node-express-app ; https://render.com/docs/health-checks ; https://developers.openai.com/plugins/deploy/submission

## Local verification (Dec 19)
`npm run check`: 251/251 passed, TypeScript passed. Widget build and local packaging succeeded. Local simulated Render environment: HTTP health, exact synthetic challenge body, MCP initialize (server 0.2.30), eight tools, UI resource read (318,301 characters), invalid Host and foreign Origin both 403. This did not access Render or deploy a remote service; public TLS/proxy headers, actual browser connection, and end-to-end use remain untested.
