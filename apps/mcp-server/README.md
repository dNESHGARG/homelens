# HomeLens MCP server

## Local development
Requires Node.js 22+.

```sh
npm install
npm run dev
```

The dev command bundles the ChatGPT widget and starts the MCP server at `http://localhost:8787/mcp`. `GET /health` should respond with `{"status":"ok","service":"homelens-mcp"}`.

For an MCP protocol smoke test, connect an MCP Inspector to `http://localhost:8787/mcp` (Streamable HTTP). List tools; invoke `preview_home_search` with `{"transaction":"buy","city":"Oakland"}`; read `ui://homelens/search.html`.

## ChatGPT host check
Expose port 8787 behind a temporary HTTPS tunnel and connect the resulting `https://.../mcp` URL in ChatGPT developer plugin setup. Ask ChatGPT to preview buying or renting in a US city, then edit the criteria inside the widget.

This is a **preview integration**. It does not retrieve or synthesize actual property listings.

No hosted CI or automatic merge is required. Production hosting requires a separate security/deployment review.
