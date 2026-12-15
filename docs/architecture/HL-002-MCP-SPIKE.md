# HL-002 — ChatGPT MCP integration spike

Status: **Source implementation ready for owner testing. Actual ChatGPT-host verification not yet performed.**

## Verified upstream pattern
MCP Apps uses a registered tool with `_meta.ui.resourceUri`, a registered HTML resource, an HTTPS-exposed MCP endpoint and a host bridge for widget interactions.

References:
- https://developers.openai.com/plugins/build/app-quickstart
- https://github.com/modelcontextprotocol/ext-apps/blob/main/docs/quickstart.md

## Implemented
- `preview_home_search`: valid buy/rent intent + nonempty city; structured result and plain-language message.
- `clients/chatgpt/widget.html`: criteria preview, host initialization, and tool call via MCP Apps message bridge.
- `/health` and stateless `/mcp`.
- No actual listing search or provider persistence.

## Local and host verification
Run `npm install`, `npm run dev`, check `/health`, inspect `tools/list`, call `preview_home_search`, and read `ui://homelens/search.html`. Then expose `/mcp` over HTTPS, connect in ChatGPT developer setup and exercise buy/rent widget interaction.

## Constraints and next work
Agent environment lacks npm registry access and a connected ChatGPT developer host, so dependency compilation, full MCP protocol smoke and embedded widget render remain **unverified**. No claim that this is already working in ChatGPT. Next: provider capability/rights spike HL-003 and canonical live repository HL-004.

## Technical choices
The current ext-apps 1.x SDK targets MCP SDK v2 packages. Use `@modelcontextprotocol/server`, `@modelcontextprotocol/node` and `@modelcontextprotocol/express` rather than mixing it with the legacy `@modelcontextprotocol/sdk` v1 package. A true ChatGPT-first React UI remains a later feature, but the host tool/resource seam is established here.
