# HomeLens plugin

One installable plugin: `plugin.json`, `mcp.json`, and `skills/`. The bundled HomeLens MCP server exposes the canonical workspace and widget; the skill explains when to use the tools. The default discovery contract in `skills/home-search/references/discovery-contract.md` is delivered during MCP initialization and in the submit_discovered_homes tool metadata. The separate home-research skill retains the advanced structured search contract and submit_home_search tool. Both use the same saved workspace. Ordinary searches save with widget-preparation, complete any bounded saved-description review and automatically open the existing widget in the same turn. Explicit text, comparison and research requests retain canonical reports. Developer diagnostics are hidden by default; add ?debug=1 to the local preview URL when debugging. The offline preview opens the actual widget immediately; add --qa to the preview command for the developer report and evidence tabs. The model still must use permitted discovery sources; tool instructions are not a guarantee of host compliance.

The checked-in MCP configuration targets the repository's local server (`http://127.0.0.1:8787/mcp`), for supported local desktop clients. Run `npm run dev` from the repository before installing from the local marketplace. No separate skills-only installation is needed.

For ChatGPT via Secure MCP Tunnel, register the running server directly as **HomeLens**. This uses the same search contract without needing the local plugin installed. Disable the prior standalone and Enhanced connections before testing the new one; keep the prior connection until the new one has been validated. See the [installation runbook](../../docs/delivery/INSTALL-AND-TEST.md) in the repository.

For a deployment package with an actual remote endpoint, run from the repository:

`npm run package:plugin -- --endpoint https://YOUR_ACTUAL_HOST/mcp`

This generates `dist/plugin/homelens/` with the skill and MCP manifest together, without modifying source. The checked-in server is anonymous; remote publication requires a separately reviewed real HTTPS endpoint, access controls and data lifecycle, not merely generating the package. The packaging command does not deploy or register anything, and does not validate reachability.

The package includes the home-search onboarding skill and a separate optional supplier-selection skill. Native ChatGPT discovery is the standalone baseline. Third-party property apps must be independently invoked by the user; HomeLens only imports permitted attributed results already produced in chat. Direct MCP connections receive the fallback policy in the shared search contract. A skill does not grant supplier access or guarantee host tool use.
