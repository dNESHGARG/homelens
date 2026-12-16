# Secure RentCast property-record smoke test (HL-004)

This smoke is **not** enabled in the HomeLens MCP UI and never exposes the key to ChatGPT. It makes at most one outbound RentCast `GET /v1/properties` request and returns only non-sensitive aggregate diagnostics.

## Secret storage
- **Cloud / production:** Configure `RENTCAST_API_KEY`, `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` using the hosting provider's protected environment secrets. Keep the runtime separate from the user's personal cloud accounts if desired. Do not put them in GitHub, the MCP widget, public manifests, logs or chat.
- **Local smoke only:** Copy `.env.example` to a gitignored `.env` in the repository root and populate the secrets. Alternatively export the environment variables in your terminal.
- The current MCP server is **not deployed**. Configuring secrets on a future host does not itself deploy it.

## Why shared Redis?
A local counter is not safe when multiple MCP instances run concurrently. A dedicated Upstash Redis instance can atomically reserve a token using one server-side `EVAL` operation. The same quota key (provider + UTC month) is shared across instances and **fails closed** on Redis network, auth or server errors. Each reserved token is consumed even if the vendor request fails, preventing accidental uncounted retries.

Upstash has a free database plan; hosting choice remains independent. This prototype uses a maximum HomeLens budget of 50 monthly API **attempts**; the vendor's own free/paid entitlement and charges are separate. **Set the limit below your remaining vendor quota**; other applications using the same RentCast key can still incur charges. Upstash itself may impose separate usage/billing limits.

## One-request test
1. Review the RentCast API agreement and your remaining quota.
2. Create an Upstash Redis database and obtain its REST URL/token; securely store all credentials.
3. Set `RENTCAST_MONTHLY_REQUEST_LIMIT=1` and make sure the Redis database is not shared with other HomeLens instances using different limits for the same API key.
4. Install dependencies on Node 22 and run:
   ```bash
   npm install
   node --env-file=.env --import tsx scripts/smoke-rentcast-properties.ts
   ```
5. Expect `one-request-smoke` output with counts only. No addresses, source IDs or individual records are printed.

The request budget is intentionally **not reset automatically** between repeated smoke runs; a second request in the same UTC month is denied if the limit is 1. Do not reset counters casually to bypass the cap. For deployment, use the exact same Redis namespace and budget limit for all worker instances and rotate secrets when needed.

## Safety limitations
The Redis counter protects HomeLens traffic only; it is **not** a RentCast account-level hard spending cap. Unauthorized or out-of-band requests may still consume vendor quota. Even if the API responds with data, off-market discoverability depends on geographic coverage. It does not imply willingness to sell.

A live call is not claimed until run and verified. The current PR includes synthetic tests, but no authenticated API test was performed.
