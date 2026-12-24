# HL-002 — MCP widget integration

**Status:** Source implementation prepared for review. Live dependency installation, MCP round-trip and embedded ChatGPT verification remain unverified in the agent environment.

## Design
The MCP server uses the official MCP Apps v2 dependency family (split server/client/node/express packages, ext-apps v2 and Zod v4). The ChatGPT client imports the supported `App` bridge instead of manually sending JSON-RPC from the iframe. The UI is bundled as one HTML file for the MCP resource. The server is stateless with a `/mcp` endpoint and a `/health` endpoint.

The `preview_home_search` tool validates `transaction` (buy/rent) and `city`, then returns explicit no-provider-connected structured output and a linked HTML resource. **No listings are fetched.**

## Verification steps
1. Node 22+: run `npm install`, `npm run typecheck`, `npm run test`, `npm run dev`.
2. Confirm `/health`, `tools/list`, `tools/call` and `resources/read` using MCP Inspector.
3. Expose `/mcp` via a trusted HTTPS tunnel.
4. Connect in ChatGPT developer setup and verify initial widget result and interactive buy/rent updates.

## External sources
- https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/quickstart.md
- https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/migrate-to-2.md
- https://developers.openai.com/plugins/build/app-quickstart

## Not yet verified
No npm registry access or ChatGPT developer host in the agent environment. Do not claim a completed host connection or passing SDK typecheck. No CI or auto-merge.

## Future hardening
Review auth, CORS, allowed hosts, request limits, and client capability handling before production deployment. RentCast integration is tracked separately.
