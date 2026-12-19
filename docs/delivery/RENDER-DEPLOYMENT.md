# HomeLens hosted reviewer demo (HL-002 / #2)

This release uses a single Render Node web service, separate from all other projects. No Cloudflare changes, provider credentials, database, or automatic CI. The owner creates and pays for the hosting service; the repository alone does not deploy anything.

## Create the service

1. On https://dashboard.render.com/ choose New > Web Service, connect only the HomeLens GitHub repository, and select the owner-approved branch (test the review branch before switching to develop). Root directory: blank (repository root).
2. Use Node runtime, build command `npm ci --include=dev && npm run build:widget`, start command `npm start`, health check `/health`, one instance, and auto-deploy off. Choose an always-on plan only after reviewing the displayed price; free instances can sleep and lose workspaces.
3. Set `NODE_VERSION=24.24.0`, `HOST=0.0.0.0`, `HOMELENS_PUBLIC_DEMO=1`. Render supplies PORT and RENDER_EXTERNAL_HOSTNAME. Do not add the local RentCast or Redis credentials, or upload .env. Use the provider-assigned onrender.com hostname; no custom domain is needed for the reviewer connection.
4. After deployment, take the exact HTTPS URL from the dashboard. Verify the actual `/health`, MCP initialize, tools/list, and UI resource (not just a successful build), then connect ChatGPT as a custom MCP server and test a fresh search, refinements, and original listing links.
5. Package using `npm run package:plugin -- --endpoint https://ACTUAL_HOST/mcp`. Do not publish the loopback package.

## Public access limitations

The reviewer demo is intentionally anonymous and accepts caller-supplied source data only. No paid or outbound provider calls; no customer accounts, auth or durable storage. Workspace UUIDs are bearer capabilities; never share them or log payloads. The process keeps at most 20 workspaces for up to six hours of inactivity and eviction/restart/deploy can lose them. A single process-wide request/concurrency ceiling rejects overload; it is not identity, DDoS protection or a billing cap. Do not market this as production-scale or durable user storage. Review service metrics and disable the endpoint if abused. Add account isolation and an explicit retention/deletion policy before broad rollout.

If a public directory submission is independently pursued, put the exact portal challenge in `OPENAI_APPS_CHALLENGE` (Render environment; no commit) and check that the HTTPS `/.well-known/openai-apps-challenge` returns only the token. Complete identity, scans, policy and submission fields separately. Current task is reviewer-accessible deployment, not a claim of public approval.

References: https://render.com/docs/deploy-node-express-app ; https://render.com/docs/health-checks ; https://developers.openai.com/plugins/deploy/submission

## Local verification (Dec 19)
`npm run check`: 251/251 passed, TypeScript passed. Widget build and local packaging succeeded. Local simulated Render environment: HTTP health, exact synthetic challenge body, MCP initialize (server 0.2.30), eight tools, UI resource read (318,301 characters), invalid Host and foreign Origin both 403. This did not access Render or deploy a remote service; public TLS/proxy headers, actual browser connection, and end-to-end use remain untested.
