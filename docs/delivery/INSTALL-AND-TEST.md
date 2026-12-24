# Install and test HomeLens

One product, one selectable name: **HomeLens**. The skill, workspace MCP API and widget are parts of the same plugin. Do not install a separate skills-only plugin alongside it.

## A. Existing Secure MCP Tunnel (recommended for current ChatGPT/Codex live tests)

1. Update to the ticket branch and run `npm run check`, then `npm run dev`.
2. Reconnect the existing authorized tunnel (local endpoint `http://127.0.0.1:8787/mcp`). In ChatGPT Plugins, add a custom MCP server using that same tunnel; set the display name **HomeLens**. If the existing connection can be renamed, rename it instead and refresh its tool metadata.
3. Select the new **HomeLens** connection in a fresh chat. Disable the previous standalone skill and old Enhanced connection for the test (do not delete working connections until verified). There is no separate skill update required: MCP initialization and the submit tool description carry the same shared search contract. Supported host behavior must be tested; metadata alone does not prove compliance.
4. Use the Oakland prompt from HL-018, check that the host discovers and invokes submit_home_search once, returning one ready/partial revision and widget, and that prose, widget and audit agree. Test a focused follow-up and an edit/refresh without a new widget. Check rent and missing evidence behavior. No billable provider smoke tests.

## B. Local desktop marketplace package

For a supported desktop client, open the repository as a workspace, run `npm run dev`, and install **HomeLens** from **HomeLens (Local)**. The one package declares its loopback MCP connection and skill. Refresh/reinstall that one package as supported by the client; a repository update alone does not update installed files. Local loopback connectivity and skill/tool loading must be tested in the actual client. Do not additionally register a duplicate tunnel plugin for this test.

## C. Remote unified package

Once a real HTTPS endpoint and appropriate authentication/security are established, run:

```sh
npm run package:plugin -- --endpoint https://YOUR_ACTUAL_HOST/mcp
```

Use the actual URL, not the example placeholder. Output: `dist/plugin/homelens/` containing `plugin.json`, `mcp.json`, and `skills/`. The packaging tool is offline and does not deploy, publish or verify the endpoint. Current manifest declares no authentication, matching the existing development server; review access control and session data handling before any public deployment. The local default `npm run package:plugin` is for local development only. Registering via a custom Secure MCP Tunnel does not itself upload the packaged skill, and is not evidence of a public combined plugin installation.

Official references: https://developers.openai.com/plugins/build/plugins and https://developers.openai.com/plugins/deploy/connect-chatgpt.

## Limits and acceptance

Host discovery and source observation are still caller-supplied; no direct Zillow/Redfin access or current listing verification is implied. If the workspace is not available, disclose that no results were saved and provide source-attributed text if authorized sources exist. All current acceptance tests remain pending actual host validation. No CI, auto-merge or paid provider requests.
