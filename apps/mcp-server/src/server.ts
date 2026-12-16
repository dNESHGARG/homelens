import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

const WIDGET_URI = "ui://homelens/search.html";
const widgetPath = fileURLToPath(new URL("../../../dist/chatgpt/index.html", import.meta.url));

/** Shared transport contract: the widget's complete editable criteria round-trip through the MCP tool. */
export const previewCriterionSchema = z.object({
  id: z.string().trim().min(1).max(110),
  title: z.string().trim().min(1).max(70),
  target: z.string().trim().max(100),
  importance: z.enum(["must", "prefer", "open"]),
  sourceSupport: z.literal("unknown")
}).strict();

export const previewInputSchema = z.object({
  transaction: z.enum(["buy", "rent"]),
  city: z.string().trim().min(2).max(100),
  criteria: z.array(previewCriterionSchema).max(30).default([])
    .refine(values => new Set(values.map(value => value.id)).size === values.length, "Criterion IDs must be unique")
}).strict();

export type PreviewInput = z.infer<typeof previewInputSchema>;

/** No network calls or provider secrets. This checks and echoes a user's explicit criteria. */
export function buildSearchPreview(input: PreviewInput) {
  const data = previewInputSchema.parse(input);
  const must = data.criteria.filter(item => item.importance === "must").length;
  const prefer = data.criteria.filter(item => item.importance === "prefer").length;
  const message = `Reviewed ${data.criteria.length} criteria (${must} required, ${prefer} preferred). No listing source is connected; no properties have been searched.`;
  return {
    content: [{ type: "text" as const, text: `HomeLens preview: ${data.transaction} in ${data.city}. ${message}` }],
    structuredContent: {
      criteria: {
        transaction: data.transaction,
        city: data.city,
        criteria: data.criteria
      },
      listings: [],
      dataStatus: "provider-not-connected",
      message
    }
  };
}

/** Create a separate stateless MCP instance for each incoming HTTP request. */
export function createHomeLensServer(): McpServer {
  const server = new McpServer({ name: "homelens", version: "0.2.0" });

  registerAppResource(server, WIDGET_URI, WIDGET_URI, { mimeType: RESOURCE_MIME_TYPE },
    async () => ({
      contents: [{
        uri: WIDGET_URI,
        mimeType: RESOURCE_MIME_TYPE,
        text: readFileSync(widgetPath, "utf8")
      }]
    }));

  registerAppTool(server, "preview_home_search", {
    title: "Review HomeLens search criteria",
    description: "Review a user's fully editable buy/rent criteria and show the interactive HomeLens interface. This is a preview only, not a live listing search.",
    inputSchema: previewInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async (input) => buildSearchPreview(input));
  return server;
}
