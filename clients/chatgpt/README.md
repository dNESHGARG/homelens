# ChatGPT UI — canonical client

HomeLens's default UI is built as a single HTML file using Vite and the official MCP Apps `App` class. The `src.ts` module handles the host bridge, tool results, and read-only search previews. ChatGPT-specific behavior stays here, not in the domain or ranking packages.

Run `npm run build:widget` from the repository root; the result is `dist/chatgpt/index.html`. The MCP server exposes this as `ui://homelens/search.html`.

This widget intentionally shows **no actual homes** until a live source is connected. Claude can later receive its own client entry point while sharing reusable UI components.
