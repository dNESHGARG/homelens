# HL-002 — ChatGPT MCP foundation

Status: **source implemented; host verification outstanding**.

## Verified contract basis
Official OpenAI Apps quickstart documents `registerAppTool`, `registerAppResource`, a Streamable HTTP `/mcp` endpoint, MCP Apps UI bridge, and HTTPS connection setup: https://developers.openai.com/plugins/build/app-quickstart

## Prototype
- `preview_home_search` accepts `transaction: buy|rent` and US city.
- MCP tool returns text + structuredContent for UI; no fabricated listings.
- Host-independent domain packages are untouched.
- Canonical ChatGPT widget lives in `clients/chatgpt/`; the secondary Claude boundary remains isolated.

## Manual verification steps
1. Node 22.6+: `npm install`; `npm run dev`.
2. GET `http://localhost:8787/health` should show `{status:"ok",service:"homelens"}`.
3. With MCP Inspector or MCP client, list tools and call `preview_home_search` for `buy` and `rent`; read resource `ui://homelens/search.html`.
4. Expose the `/mcp` endpoint over HTTPS using a trusted tunnel/deployment.
5. Connect HomeLens in ChatGPT developer app setup; request a home-search preview, verify the widget and changes from buy to rent.

## Remaining blockers
Package installation and actual MCP/ChatGPT session smoke test have not run in the agent environment; a deployed HTTPS endpoint is not configured. Do not mark HL-002 fully validated until the user runs the ChatGPT check.

## Security hardening after local connectivity
Review allowed hosts, origin policy and exposure before production. No caching or persistence and no real listing API yet.
