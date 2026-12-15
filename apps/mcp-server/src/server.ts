import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const WIDGET_URI = "ui://homelens/search.html";
const widgetHtml = readFileSync(fileURLToPath(new URL("../../../clients/chatgpt/widget.html", import.meta.url)), "utf8");

export function createHomeLensServer() {
  const server = new McpServer({ name: "homelens", version: "0.1.0" });
  registerAppResource(server, "HomeLens Search", WIDGET_URI, { mimeType: RESOURCE_MIME_TYPE },
    async () => ({ contents: [{ uri: WIDGET_URI, mimeType: RESOURCE_MIME_TYPE, text: widgetHtml }] }));
  registerAppTool(server, "preview_home_search", {
    title: "Preview HomeLens home search",
    description: "Preview a US home search by buying/renting intent and city. Does not access real listings yet.",
    inputSchema: { transaction: z.enum(["buy", "rent"]), city: z.string().trim().min(2).max(100) },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } },
  }, async ({ transaction, city }) => ({
    content: [{ type: "text" as const, text: "HomeLens search preview: " + transaction + " in " + city + ". No live listing provider is connected. Do not claim listings were found." }],
    structuredContent: {
      criteria: { transaction, city }, listings: [],
      dataStatus: "provider-not-connected",
      message: "Live listing data is not connected yet. No properties were searched."
    }
  }));
  return server;
}

const port = Number(process.env.PORT ?? 8787);
const httpServer = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://" + (req.headers.host ?? "localhost"));
  if (url.pathname === "/health" && req.method === "GET") {
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ status: "ok", service: "homelens" }));
    return;
  }
  if (url.pathname === "/mcp" && req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, mcp-session-id, mcp-protocol-version",
      "Access-Control-Expose-Headers": "Mcp-Session-Id"
    }).end();
    return;
  }
  if (url.pathname !== "/mcp" || !["GET", "POST", "DELETE"].includes(req.method ?? "")) {
    res.writeHead(404).end("Not found"); return;
  }
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
  const server = createHomeLensServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => { void transport.close(); void server.close(); });
  try { await server.connect(transport); await transport.handleRequest(req, res); }
  catch (error) {
    console.error("MCP request failed", error);
    if (!res.headersSent) res.writeHead(500).end("MCP request failed");
  }
});
httpServer.listen(port, () => console.log("HomeLens MCP listening at http://localhost:" + port + "/mcp"));
