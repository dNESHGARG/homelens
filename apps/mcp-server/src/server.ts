import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const WIDGET_URI = "ui://homelens/search.html";
const widgetPath = fileURLToPath(new URL("../../../dist/chatgpt/index.html", import.meta.url));

/** Create a separate stateless MCP instance for each incoming HTTP request. */
export function createHomeLensServer(): McpServer {
  const server = new McpServer({ name: "homelens", version: "0.1.0" });

  registerAppResource(server, WIDGET_URI, WIDGET_URI, { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{
        uri: WIDGET_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: readFileSync(widgetPath, "utf8")
      }]
    }));

  registerAppTool(server, "preview_home_search", {
    title: "Preview HomeLens home search",
    description: "Show an interactive preview of buy/rent home criteria for a US city. No real listings are retrieved.",
    inputSchema: z.object({
      transaction: z.enum(["buy", "rent"]),
      city: z.string().trim().min(2).max(100)
    }),
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async ({ transaction, city }) => ({
    content: [{
      type: "text" as const,
      text: `HomeLens preview: ${transaction} in ${city}. No listing provider is connected; no properties were searched.`
    }],
    structuredContent: {
      criteria: { transaction, city },
      listings: [],
      dataStatus: "provider-not-connected",
      message: "No listing provider is connected yet. No homes have been searched."
    }
  }));
  return server;
}
