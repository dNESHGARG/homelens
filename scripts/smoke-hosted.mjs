import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const version = JSON.parse(readFileSync(new URL("../plugins/homelens/plugin.json", import.meta.url), "utf8")).version;
const requiredTools = ["submit_discovered_homes", "get_home_workspace", "refine_home_workspace",
  "check_nearby_schools", "locate_saved_homes", "get_home_comparison", "get_home_input_debug", "get_home_discovery_debug",
  "show_home_workspace", "get_homelens_runtime", "get_homelens_research_contract"];
const timeout = 20_000;
const requireCheck = (condition, message) => { if (!condition) throw new Error(message); };

export function validateEndpoint(endpoint, commit) {
  const url = new URL(endpoint);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  requireCheck(url.protocol === "https:" || (loopback && url.protocol === "http:"), "HTTPS required except on loopback");
  requireCheck(url.pathname === "/mcp" && !url.search && !url.hash && !url.username && !url.password,
    "Use the exact /mcp endpoint without credentials, query or fragment");
  requireCheck((loopback && commit === undefined) || /^[0-9a-f]{40}$/i.test(commit ?? ""), "A full expected build commit is required for hosted verification");
  return url;
}

// Only health, MCP discovery, runtime identification and static resource reads.
// No workspace creation, property discovery, school requests or user data.
export async function verifyEndpoint(endpoint, { commit, expectedVersion = version } = {}, {
  fetchHealth = fetch,
  makeClient = url => {
    const client = new Client({ name: "homelens-release-smoke", version: "1.0.0" });
    return { client, transport: new StreamableHTTPClientTransport(url, { requestInit: { redirect: "error" } }) };
  }
} = {}) {
  const url = validateEndpoint(endpoint, commit);
  const widgetUri = "ui://homelens/search-"+expectedVersion+".html";
  const health = await fetchHealth(new URL("/health", url), { signal: AbortSignal.timeout(timeout), redirect: "error" });
  requireCheck(health.ok, "Health HTTP check failed: " + health.status);
  const body = await health.json();
  requireCheck(body.status === "ok" && body.service === "homelens-mcp", "Unexpected health response");
  const { client, transport } = makeClient(url);
  try {
    await client.connect(transport, { timeout });
    const server = client.getServerVersion();
    requireCheck(server?.name === "homelens" && server.version === expectedVersion, "MCP initialize identity/version mismatch");
    const runtimeResult = await client.callTool({ name: "get_homelens_runtime", arguments: {} }, undefined, { timeout });
    const runtime = runtimeResult.structuredContent;
    requireCheck(!runtimeResult.isError && runtime?.version === expectedVersion && typeof runtime.instanceId === "string" &&
      runtime.instanceId.length > 0 && runtime.persistence === "process-local" && runtime.comparisonFormatVersion === 2,
      "Runtime receipt mismatch");
    if (commit) requireCheck(runtime.buildCommit?.toLowerCase() === commit.toLowerCase(), "Build commit mismatch or missing runtime commit");
    const { tools } = await client.listTools(undefined, { timeout });
    const names = new Set(tools.map(tool => tool.name));
    requireCheck(requiredTools.every(name => names.has(name)), "Missing required MCP tools: " + requiredTools.filter(name => !names.has(name)).join(", "));
    requireCheck(tools.find(tool => tool.name === "show_home_workspace")?._meta?.ui?.resourceUri === widgetUri, "Workspace widget binding missing");
    const resources = await client.listResources(undefined, { timeout });
    requireCheck(resources.resources.some(resource => resource.uri === widgetUri), "Widget resource not listed");
    const widget = await client.readResource({ uri: widgetUri }, { timeout });
    const html = widget.contents.find(content => content.uri === widgetUri);
    requireCheck(typeof html?.text === "string" && /<html[\s>]/i.test(html.text) && /HomeLens/i.test(html.text) && html.mimeType?.startsWith("text/html"), "Widget resource missing or invalid");
    requireCheck(html.text.includes('name="homelens-widget-version" content="'+expectedVersion+'"'),"Widget build version mismatch");
    return { status: "pass", widgetUri, widgetVersion:expectedVersion, endpoint: url.href, version: runtime.version, buildCommit: runtime.buildCommit,
      commitVerified: Boolean(commit), instanceId: runtime.instanceId, persistence: runtime.persistence,
      comparisonFormatVersion: runtime.comparisonFormatVersion, toolCount: names.size,
      widgetBytes: Buffer.byteLength(html.text), scope: "read-only transport and static widget resource; not a ChatGPT UI or discovery test" };
  } finally {
    await client.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const [endpoint, ...args] = process.argv.slice(2);
    requireCheck(endpoint && args.length <= 1 && (!args.length || args[0].startsWith("--commit=")),
      "Usage: npm run smoke:hosted -- https://HOST/mcp --commit=FULL_GIT_SHA");
    console.log(JSON.stringify(await verifyEndpoint(endpoint, { commit: args[0]?.slice(9) }), null, 2));
  } catch (error) {
    console.error("HomeLens smoke failed: " + error.message);
    process.exitCode = 1;
  }
}
