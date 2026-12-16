# Start using HomeLens in ChatGPT

HomeLens has **two capabilities**, not two independent plugins.

## Core — local plugin installation (no server, no key)

The repo includes the official marketplace catalog at `.agents/plugins/marketplace.json`. It points to `plugins/homelens` and installs only the standalone skill. This works in ChatGPT **desktop app** where local marketplace plugins are supported. Simply being in GitHub does **not** install it in a ChatGPT web conversation.

1. Clone or pull `develop` locally so that `.agents/plugins/marketplace.json` and `plugins/homelens` exist in the same repository root.
2. Open the HomeLens repository in the ChatGPT desktop app (supported local workspace).
3. Restart the desktop app to refresh repo marketplaces. Open **Plugins Directory**, choose **HomeLens (Local)**, and install **HomeLens**.
4. In a new chat use `@HomeLens` and enter the North Bay scenario from `tests/evals/home-search-cases.json`.
5. Test buy/rent switching, modifying only bathrooms, and reporting unknown garage/view evidence. Check whether real-estate search providers are available in the host; Core may have no source and must not invent homes.

Alternatively, where the Codex CLI is available, add the repository marketplace source with `codex plugin marketplace add ./` from repo root, then use the supported plugin installation flow. The desktop installer is the primary route for inspecting the user-facing plugin.

**Verification required:** We have committed the marketplace metadata but have not installed the plugin in your actual desktop ChatGPT session. Account/workspace features may differ. Core does not provide the custom iframe widget.

## Enhanced — optional custom UI

Enhanced uses `apps/mcp-server` plus the ChatGPT widget from `clients/chatgpt`. A real MCP endpoint is required for the widget, but **RentCast and provider API keys are not**.

1. On a Node 22 development machine, install dependencies and run `npm run dev`.
2. Test the local MCP transport at `http://127.0.0.1:8787/mcp` using the MCP Inspector.
3. Connect it to ChatGPT via a supported secure MCP tunnel or HTTPS forwarding, then in ChatGPT Plugins select **Add custom MCP server** with the actual endpoint.
4. Run `preview_home_search`, edit criteria in the widget and press **Review my search**; verify that importance and targets survive the full tool call.
5. The currently packaged Core plugin does **not** contain an invented `mcp.json` or registered app ID. Once the MCP endpoint is real and linked, package the optional connection in the same HomeLens plugin.

No hosted MCP service exists yet, and no live listing provider is configured. Production hosting is not required for the **first local integration test**; it is required for the enhanced experience to remain available when the development machine is off.

Official references:
- https://developers.openai.com/plugins/build/plugins
- https://developers.openai.com/plugins/deploy/connect-chatgpt

## Current limits
- No host installation tested yet.
- Enhanced preview now round-trips criteria but does **not** execute live property searches or maintain durable cross-session state.
- Provider results, cards and real map pins require a licensed data source or authorized host tools; do not fabricate them.
- No CI or auto-merge. The owner controls each PR.
