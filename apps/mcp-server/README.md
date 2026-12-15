# HomeLens MCP server

Run `npm install` then `npm run dev` from the monorepo root (Node 22.6+). Check `http://localhost:8787/health`; the MCP endpoint is `http://localhost:8787/mcp`.

This initial spike exposes `preview_home_search` with an interactive UI resource. It returns **no actual listings**. A live RentCast adapter is tracked separately. For ChatGPT host testing, expose `/mcp` with an HTTPS tunnel or deployment and connect it from ChatGPT's developer app setup; do not put API secrets in the widget.

References: https://developers.openai.com/plugins/build/app-quickstart
