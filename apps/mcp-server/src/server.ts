import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  registerAppResource,
  registerAppTool,
  RESOURCE_MIME_TYPE
} from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const WIDGET_URI = "ui://homelens/search.html";
const widgetHtml = readFileSync(
  fileURLToPath(new URL("../../../clients/chatgpt/widget.html", import.meta.url)),
  "utf8"
);

/** New server per HTTP request. Shared domain logic will be injected here. */
export function createHomeLensServer(): McpServer {
  const server = new McpServer({ name: "homelens", version: "0.1.0" });

  registerAppResource(
    server,
    "HomeLens Search",
    WIDGET_URI,
    { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{ uri: WIDGET_URI, mimeType: RESOURCE_MIME_TYPE, text: widgetHtml }]
    })
  );

  registerAppTool(
    server,
    "preview_home_search",
    {
      title: "Preview HomeLens home search",
      description: "Show an interactive preview of a buy/rent home search in a US city. Listing retrieval is not connected yet.",
      inputSchema: z.object({
        transaction: z.enum(["buy", "rent"]),
        city: z.string().trim().min(2).max(100)
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
      _meta: { ui: { resourceUri: WIDGET_URI } }
    },
    async ({ transaction, city }) => ({
      content: [{
        type: "text" as const,
        text: `HomeLens preview: ${transaction} in ${city}. Listing data is not connected. No properties were searched.`
      }],
      structuredContent: {
        criteria: { transaction, city },
        listings: [],
        dataStatus: "provider-not-connected",
        message: "No listing provider connected. No homes have been searched."
      }
    })
  );

  return server;
}
