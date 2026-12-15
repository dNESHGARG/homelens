# HomeLens MCP server

## Local start
1. Install Node.js 22+ and run `npm install` at the repository root.
2. Run `npm run dev`.
3. Check `http://localhost:8787/health` and `http://localhost:8787/mcp` (the latter expects MCP JSON-RPC, not a browser page).
4. Test `preview_home_search` using an MCP-compatible inspector/client. Request either `{ "transaction": "buy", "city": "Oakland" }` or `{ "transaction": "rent", "city": "Oakland" }`.

## ChatGPT manual verification
Expose the server through an HTTPS tunnel or deployment, connect the full URL ending in `/mcp` from ChatGPT's plugin developer setup, and ask to preview a home search. Verify the widget, the editable transaction/city values, and the `provider-not-connected` status.

The server returns **no real listings yet**. Live provider work belongs to HL-003/HL-004.

## Design
- Standard MCP Apps tool + `ui://` HTML resource.
- Canonical ChatGPT widget is in `clients/chatgpt/widget.html`.
- Server is stateless per request; no storage, keys or mock homes.
- No CI or hosted checks required.

Documentation: https://developers.openai.com/plugins/build/app-quickstart
