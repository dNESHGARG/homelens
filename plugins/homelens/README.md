# HomeLens portable plugin (Core)

The installable Core plugin is **self-contained** in this directory:
- `plugin.json`: portable Agent Plugins identity and OpenAI metadata.
- `skills/home-search/SKILL.md`: buyer/renter discovery workflow.
- `skills/home-search/references/`: core criteria and evidence semantics.

It operates through **authorized tools already available in the ChatGPT environment**; no HomeLens server or RentCast key required. If a user has no live listing search capability, the plugin communicates that gap and does not invent homes.

## Local installation/testing

See https://developers.openai.com/plugins/build/plugins for marketplace and installation procedures. Repo or personal marketplace installs are supported in eligible local ChatGPT/Codex surfaces; **adding this directory to a Git repository is not itself installing the plugin**.

For desktop test, create a marketplace entry whose source points at this directory, install from the Plugins Directory and exercise the scenarios in `tests/evals/home-search-cases.json`. Verify actual availability for your client/account. Do not claim installation success until an installed-host test is run.

## Enhanced mode

Optional MCP tools and the custom interactive UI are developed separately under `apps/mcp-server/` and `clients/chatgpt/`. When a real HTTPS endpoint and registered connection are available, an Enhanced distribution configuration can add the MCP server to this same plugin via an optional connection; never hardcode an unverified URL.

**Do not put a placeholder `mcp.json` in the installable Core package:** a declared server must have a real endpoint. The current public submission workflow also prohibits package app references (`.app.json`), so use documented MCP server configuration rather than embedding a fabricated registered app.

Core and Enhanced are operating capabilities of one HomeLens product, not two separately maintained sets of requirements.
