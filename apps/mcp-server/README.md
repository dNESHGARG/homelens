# HomeLens MCP server

## Local development
Requires Node 22+.

```sh
npm install
npm run dev
```

The server uses validated `HOST` and `PORT` environment variables from `src/config.ts`. Defaults are `127.0.0.1` (loopback only) and `8787`. `PORT` must be an integer from 1 to 65535. Invalid values fail at startup. [.env.example](../../.env.example) documents defaults; this file is **not automatically loaded**.

Override from the shell:

```sh
HOST=127.0.0.1 PORT=9000 npm run dev
```

The dev command bundles the ChatGPT widget and starts the MCP server. Check `http://127.0.0.1:8787/health` with defaults; `/mcp` expects an MCP JSON-RPC request.

For the protocol smoke test, connect MCP Inspector with Streamable HTTP to `/mcp`, list tools, call `preview_home_search` with `{"transaction":"buy","city":"Oakland"}`, and read `ui://homelens/search.html`.

To expose the server through a trusted HTTPS tunnel or container, explicitly configure the appropriate HOST (such as `0.0.0.0`) and review security. Connect the resulting HTTPS `/mcp` URL to ChatGPT developer setup.

This tool currently returns **no live listings**. No CI or automatic merge is required.
