import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { evaluatePropertyDecision } from "../../../packages/application/src/property-decision.ts";
import { compareProperties } from "../../../packages/application/src/property-comparison.ts";
import { buildSourcedEvidenceReview, buildRankedSourcedProperties, sourcedEvidenceInputSchema, sourcedRankingInputSchema } from "../../../packages/application/src/sourced-evidence.ts";
import { startHomeWorkspace, getHomeWorkspace, refineHomeWorkspace, refineWorkspaceInputSchema, getWorkspaceInputSchema } from "../../../packages/application/src/home-workspace.ts";
import type { PropertyRecord } from "../../../packages/data/src/property-records.ts";
import type { PropertyCriterion } from "../../../packages/application/src/property-decision.ts";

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
  transaction: z.enum(["buy", "rent", "both"]),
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


// Explicit evidence handoff: the caller supplies rights-cleared property observations.
// This tool has no access to other ChatGPT tools and makes no network/provider calls.
const numericObservation = z.object({
  value: z.number().finite(),
  source: z.object({ provider: z.string().min(1), recordId: z.string().min(1),
    observedAt: z.string().datetime() })
});
const suppliedPropertySchema = z.object({
  provider: z.string().min(1),
  sourceId: z.string().min(1),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  availability: z.literal("unknown"),
  bedrooms: numericObservation.optional(),
  bathrooms: numericObservation.optional(),
  squareFeet: numericObservation.optional(),
  garageSpaces: numericObservation.optional(),
  lotSize: numericObservation.optional(),
  yearBuilt: numericObservation.optional(),
  viewDescription: z.object({
    value: z.string(),
    source: z.object({ provider: z.string().min(1), recordId: z.string().min(1),
      observedAt: z.string().datetime() })
  }).optional()
}).strict();
const decisionCriterionSchema = z.discriminatedUnion("comparison", [
  z.object({ id: z.string().min(1), userText: z.string(), target: z.string(),
    importance: z.enum(["must", "prefer", "open"]),
    field: z.enum(["bedrooms", "bathrooms", "squareFeet", "lotSize", "garageSpaces", "yearBuilt"]),
    comparison: z.enum(["at-least", "at-most"]), threshold: z.number().finite().nonnegative() }),
  z.object({ id: z.string().min(1), userText: z.string(), target: z.string(),
    importance: z.enum(["must", "prefer", "open"]),
    field: z.enum(["viewDescription", "availability"]),
    comparison: z.literal("requires-verification") })
]);
export const propertyDecisionInputSchema = z.object({
  property: suppliedPropertySchema,
  fetchedAt: z.string().datetime(),
  criteria: z.array(decisionCriterionSchema).min(1).max(30)
    .refine(items => new Set(items.map(x => x.id)).size === items.length,
      "Criterion IDs must be unique")
}).strict();

export const propertyComparisonInputSchema = z.object({
  candidates: z.array(z.object({
    property: suppliedPropertySchema,
    fetchedAt: z.string().datetime()
  }).strict()).min(2).max(3).refine(items =>
    new Set(items.map(x => x.property.provider + ":" + x.property.sourceId)).size === items.length,
    "Property identities must be distinct"),
  criteria: z.array(decisionCriterionSchema).min(1).max(30).refine(items =>
    new Set(items.map(x => x.id)).size === items.length,
    "Criterion IDs must be unique")
}).strict();

/** Comparison requires explicit source handoff; never triggers provider retrieval. */
export function buildPropertyComparison(input: z.infer<typeof propertyComparisonInputSchema>) {
  const data = propertyComparisonInputSchema.parse(input);
  const result = compareProperties(data.candidates.map(item => ({
    record: item.property as PropertyRecord, fetchedAt: item.fetchedAt
  })), data.criteria as PropertyCriterion[]);
  const lines = result.rows.map(row =>
    row.criterion.userText + ": " + row.cells.map(cell =>
      cell.propertyKey + "=" + cell.status +
      (cell.actual === undefined ? "" : " (" + cell.actual + ")") +
      (cell.sourceReferences.length ? " [source: " + cell.sourceReferences.map(source =>
        source.provider + "/" + source.reference + " observed " + source.observedAt).join(", ") + "]" : "")
    ).join(" vs ")).join("; ");
  return {
    content: [{ type: "text" as const, text: "HomeLens comparison of " + result.properties.length +
      " explicitly supplied property records. " + result.disclosure + " " + lines }],
    structuredContent: result
  };
}

export function buildPropertyDecision(input: z.infer<typeof propertyDecisionInputSchema>) {
  const parsed = propertyDecisionInputSchema.parse(input);
  const result = evaluatePropertyDecision(parsed.property as PropertyRecord,
    parsed.criteria as PropertyCriterion[], parsed.fetchedAt);
  return {
    content: [{ type: "text" as const,
      text: "Property attribute assessment: " + result.classification +
        ". Listing availability remains unknown. " +
        result.criteria.map(x => x.criterion.userText + ": " + x.status +
          " — " + x.explanation +
          (x.evidence.length ? " [source " + x.evidence.map(e => e.source.provider + "/" +
            e.source.reference + " observed " + e.source.observedAt).join(", ") + "]" : "") +
          (x.nextAction ? " [next: " + x.nextAction + "]" : "")).join("; ") }],
    structuredContent: result
  };
}

/** Create a separate stateless MCP instance for each incoming HTTP request. */
export function createHomeLensServer(): McpServer {
  const server = new McpServer({ name: "homelens", version: "0.2.0" });

  registerAppResource(server, WIDGET_URI, WIDGET_URI, {
    mimeType: RESOURCE_MIME_TYPE,
    _meta: { ui: { prefersBorder: false } }
  },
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
  server.registerTool("review_sourced_properties", {
    title: "Review source-linked property evidence",
    description: "Evaluate 1–3 property records already observed in legitimate HTTPS source pages supplied explicitly by the caller. Source URL, publisher, source observation time and individual reported attributes are required. HomeLens does not open pages, inspect photographs, fetch new listings or establish active availability. Returns source-linked results for ChatGPT-native presentation, without a custom widget.",
    inputSchema: sourcedEvidenceInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async input => buildSourcedEvidenceReview(input));

  registerAppTool(server, "rank_sourced_properties", {
    title: "Rank sourced properties against editable user priorities",
    description: "Rank 1–12 source-attributed property candidates using must-have eligibility and preferences. Pass ALL relevant candidates including eligible, near-match and unknown-evidence homes; do not silently discard rejected candidates. Preserve price, listing status, highlights, physical details and independent source observations in property.dossier.claims. Every claim requires source attribution and observation time; omission is unknown, not negative. HomeLens does not independently fetch source URLs or verify market availability.",
    inputSchema: sourcedRankingInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => buildRankedSourcedProperties(input));

  registerAppTool(server, "start_home_workspace", {
    title: "Find homes and maintain a HomeLens search workspace",
    description: "PRIMARY TOOL FOR EVERYDAY HOME SEARCH: A user can simply say Find a 3-bedroom house in Oakland or Show me rentals in Sacramento. Automatically use authorized ChatGPT discovery/search sources when available, include all sourced facts, preserve unknowns, investigate high-value missing evidence where possible, and manage a durable-within-process comparison workspace. Users should never have to request evidence verification, research, source attribution, comparison retention, or a session ID explicitly. The MCP server does NOT independently fetch websites: the ChatGPT host must perform authorized discovery and evidence searches and submit attributed observations. Generic unspecified home searches open the Buy view; explicit rental requests open Rent and explicit either/both requests open Both. Set transactionIntentConfirmedByUser:true for an explicit user Rent, Buy, or Both preference; otherwise omit it and the workspace defaults to Buy. The segmented Buy/Rent/Both control changes which retained records are displayed, never removes sourced observations. Start a versioned workspace with up to 12 caller-supplied sourced properties. LOSSLESS DISCOVERY HANDOFF: HomeLens considers active, pending, sold, historical and off-market properties by default; market availability is an independently attributed status, not a physical eligibility gate. Include eligible, near-match, uncertain and useful off-market or sold candidates; never omit a home solely because it is not actively advertised. Up to 12 full property records fit one workspace, so prioritize user-relevant candidates, preserve the rest in discoveryAudit.candidates with explicit handoff reason (e.g. record limit or insufficient facts), and never mislabel a capacity omission as an irrelevant home. Preserve meaningful discovered facts in each property.dossier.claims with a source URL, publisher, recordId and observedAt, including asking price, sale/rental status, garage type, condition, lot size, and descriptions. Include all reported recurring costs (HOA/association dues, parking, amenities, service/utility/pet charges, recurring taxes/insurance when sourced) and upfront expenses (deposits, application, move-in and one-time fees) as distinct source-linked claims with numeric amount, currency units and frequency in label/key when known. Never invent fees, call advertised rent all-in, or infer missing charges as zero. Report distinct source publishers for qualitative claims without claiming independent verification when listing syndication may exist. Do not invent market status. Give status its own attributed claim (category market, key listingStatus), not just a narrative sentence. Put foundation repairs, elevators, guest suites, renovation, and other distinctive details in attributed feature/condition claims. Include sourced coordinates and permitted images where available. ALSO pass discoveryAudit.candidates listing ALL candidate property addresses and source identities found during the search, even if omitted from properties; include discoveredFields and an omittedReason for each omitted candidate. A reason such as Sold or Off market may describe market status but MUST NOT alone justify omission. If 18 candidates were found and only 4 transferred, explain why each of the 14 wasn't handed off, including any record-size limit; do not claim the omitted homes fail the user's physical criteria without evidence. Only report facts actually known; do not invent discovery counts. If an inventory cannot be reconstructed, omit discoveryAudit entirely and HomeLens will show tracking unavailable. When complete discovery metadata is not available, explicitly say discovery coverage is unknown, not that all results were preserved. Avoid rebuilding a long table below the widget: the widget is the canonical saved comparison. PRESENTATION VS RESEARCH: HomeLens uses native See details/Collapse sections to progressively disclose retained data. This must NEVER be interpreted as an instruction to avoid further investigation. When a relevant mandatory or material financial field remains unknown, the host SHOULD perform additional authorized source lookups when tools and sources permit, and attach attributed findings to the existing workspace. Expand/collapse itself is a local user interface action and must not redundantly fetch already-stored records. Do not generate a separate report-style block enumerating all the properties or reprint the saved requirement table. The final user-facing message should be short, highlight the most material trade-offs or missing evidence and any unusual fee/availability risk; do not repeat the criteria grid, property details or audit. In the narrative, never use a green check mark, 'confirmed', 'meets', or 'physically verified' for a mandatory qualitative feature merely because one or several listing publishers mention it. Say 'listing-reported' and explicitly keep the HomeLens Needs verification distinction. The widget itself shows source-linked opportunity and color-coded evidence states; the surrounding prose should add only decision-relevant insights. Pass transactionIntentConfirmedByUser:true ONLY when the user explicitly requested Buy, Rent or Both (or expressly chose one earlier in this search); otherwise omit this flag and HomeLens defaults to Buy for a generic home request. A request for rentals explicitly selects Rent; a request for either/rent-or-buy explicitly selects Both. Never narrow the retained source inventory or discard off-market or unknown-transaction candidates merely because the current segmented view is Buy or Rent; do NOT interrupt the initial search to ask for an intent that can be adjusted later. Do NOT ask the user to supply a technical session ID; keep it in tool context if available, or create a new workspace when no prior ID exists. Returns an opaque sessionId, revision, investigationPlan and investigationLedger. The host should automatically investigate the highest-priority 1–3 missing must-have facts using its authorized browsing/search tools when appropriate, and attach sourced claims only when evidence exists; preserve unknown otherwise. Follow-ups MUST use refine_home_workspace. HomeLens itself does not browse or verify listings; process-local sessions expire.",
    inputSchema: sourcedRankingInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => startHomeWorkspace(input));

  registerAppTool(server, "get_home_workspace", {
    title: "Read the latest HomeLens workspace",
    description: "Get canonical criteria, property source records, ranked results, bounded investigationPlan (up to 3 priority missing requirements) and investigationLedger. Before requesting the user to investigate a missing must-have, ChatGPT should use its own authorized public search tools to investigate at most 1–3 plan items if a relevant source is available, then attach attributable evidence via refine_home_workspace. Do not invent findings or claim the plugin browsed; if no evidence found, retain unknown. Never infer old priorities from previous chat. Sessions can expire.",
    inputSchema: getWorkspaceInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => getHomeWorkspace(input));

  registerAppTool(server, "refine_home_workspace", {
    title: "Apply a conversational HomeLens refinement",
    description: "Apply atomic, revision-checked add/set-importance/remove/set-transaction/attach-evidence operations. For 'I want a patio too', add a qualitative criterion; for 'make it mandatory', change importance. Evidence enrichment requires attach-evidence with an HTTPS source URL, publisher, record ID, observedAt and qualifier. If authorized research finds no attributable evidence or the source cannot be accessed, use record-investigation-attempt with not-found or source-inaccessible to avoid repeated token-consuming investigations. A source-reported description never becomes independently verified merely by attachment. Preserve all other criteria, records and conflicting claims. Stale writes fail without changes. This tool does not browse.",
    inputSchema: refineWorkspaceInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => refineHomeWorkspace(input));

  registerAppTool(server, "evaluate_property_evidence", {
    title: "Evaluate supplied property evidence",
    description: "Assess an explicitly supplied property record against user criteria. Does not retrieve properties, prove active listing availability, or make any provider calls.",
    inputSchema: propertyDecisionInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => buildPropertyDecision(input));
  registerAppTool(server, "compare_property_evidence", {
    title: "Compare supplied property evidence",
    description: "Compare two or three explicitly supplied property records against identical criteria. Shows unknowns and conflicting evidence. No listing retrieval or availability verification.",
    inputSchema: propertyComparisonInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => buildPropertyComparison(input));
  return server;
}
