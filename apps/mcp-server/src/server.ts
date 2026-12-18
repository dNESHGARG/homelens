import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { evaluatePropertyDecision } from "../../../packages/application/src/property-decision.ts";
import { compareProperties } from "../../../packages/application/src/property-comparison.ts";
import { buildSourcedEvidenceReview, buildRankedSourcedProperties, sourcedEvidenceInputSchema, sourcedRankingInputSchema } from "../../../packages/application/src/sourced-evidence.ts";
import { startHomeWorkspace, getHomeWorkspace, showHomeWorkspace, refineHomeWorkspace, refineWorkspaceInputSchema, getWorkspaceInputSchema } from "../../../packages/application/src/home-workspace.ts";
import type { PropertyRecord } from "../../../packages/data/src/property-records.ts";
import type { PropertyCriterion } from "../../../packages/application/src/property-decision.ts";

const WIDGET_URI = "ui://homelens/search.html";
const widgetPath = fileURLToPath(new URL("../../../dist/chatgpt/index.html", import.meta.url));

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

  server.registerTool("begin_home_workspace", {
    title: "Collect HomeLens search records before displaying",
    description: "INITIAL SEARCH ONLY: Never call this tool when the user is continuing an existing HomeLens search, adjusting requirements, restoring original criteria, requesting exclusions/history, or asking about costs or features. Check the saved session with get_home_workspace and use refine_home_workspace for edits. Do not create a replacement workspace as a workaround. If WORKSPACE_UNAVAILABLE, explain no changes saved and offer explicitly partial recovery from attributable observations only with user approval; a recovered workspace is new, not the original history. PRIMARY TOOL FOR EVERYDAY HOME SEARCH: A user can simply say Find a 3-bedroom house in Oakland or Show me rentals in Sacramento. Automatically use authorized ChatGPT discovery/search sources when available, include all sourced facts, preserve unknowns, investigate high-value missing evidence where possible, and manage a durable-within-process comparison workspace. Users should never have to request evidence verification, research, source attribution, comparison retention, or a session ID explicitly. Never preface the answer with technical remarks such as HomeLens cannot fetch listings or Enhanced can only compare. The host should quietly search with its authorized discovery tools, pass sourced records into HomeLens, and present the workspace. DISCOVERY STRATEGY: Before narrowing, run a bounded broad geographic/numeric search without optional garage or unsupported qualitative filters; then a targeted qualitative-feature query and complementary authorized source route or different query when possible. Report actual search passes using discoveryPasses, distinct source identities and any limitations. Reconcile the discoveryReceipt.unaccounted identities via append-discovery before claiming a completed handoff. Overall market coverage is always unknown. Never invent passes, identities, source observations or historical omission causes. Do not carry a budget from an unrelated search. Store combined dwelling room counts as attributed combinedBedrooms/combinedBathrooms claims, not primary bedroom/bathroom fields when the main residence count is unknown. A deck does not establish a patio. Do not mention SKILL.md, Codex cache, MCP, connectors, or handoff mechanics in the final user-facing prose. Only explain a search limitation if the search genuinely failed to retrieve sufficient source material; never invent results. The MCP server does NOT independently fetch websites: the ChatGPT host must perform authorized discovery and evidence searches and submit attributed observations. Generic unspecified home searches open the Buy view; explicit rental requests open Rent and explicit either/both requests open Both. Set transactionIntentConfirmedByUser:true for an explicit user Rent, Buy, or Both preference; otherwise omit it and the workspace defaults to Buy. The segmented Buy/Rent/Both control changes which retained records are displayed, never removes sourced observations. Begin a non-rendering versioned workspace with up to 12 caller-supplied sourced properties. LOSSLESS DISCOVERY HANDOFF: HomeLens considers active, pending, sold, historical and off-market properties by default; market availability is an independently attributed status, not a physical eligibility gate. Include eligible, near-match, uncertain and useful off-market or sold candidates; never omit a home solely because it is not actively advertised. The initial handoff accepts 12 full property records. Append subsequent batches of up to 12 records using refine_home_workspace append-discovery with the existing session and latest revision; the cumulative inventory supports 100 source identities (including metadata-only candidates). Include the complete known discovery manifest up to that explicit limit and disclose any capacity omissions; do not restart the workspace or imply a capacity omission is an irrelevant home. Preserve meaningful discovered facts in each property.dossier.claims with a source URL, publisher, recordId and observedAt, including asking price, sale/rental status, garage type, condition, lot size, and descriptions. Include all reported recurring costs (HOA/association dues, parking, amenities, service/utility/pet charges, recurring taxes/insurance when sourced) and upfront expenses (deposits, application, move-in and one-time fees) as distinct source-linked claims with numeric amount, currency units and frequency in label/key when known. Never invent fees, call advertised rent all-in, or infer missing charges as zero. Report distinct source publishers for qualitative claims without claiming independent verification when listing syndication may exist. Do not invent market status. Give status its own attributed claim (category market, key listingStatus), not just a narrative sentence. Put foundation repairs, elevators, guest suites, renovation, and other distinctive details in attributed feature/condition claims. Include sourced coordinates and permitted images where available. ALSO pass discoveryAudit.candidates listing ALL candidate property addresses and source identities found during the search, even if omitted from properties; include discoveredFields and an omittedReason for each omitted candidate. A reason such as Sold or Off market may describe market status but MUST NOT alone justify omission. If 18 candidates were found and only 4 transferred, explain why each of the 14 wasn't handed off, including any record-size limit; do not claim the omitted homes fail the user's physical criteria without evidence. Only report facts actually known; do not invent discovery counts. If an inventory cannot be reconstructed, omit discoveryAudit entirely and HomeLens will show tracking unavailable. When complete discovery metadata is not available, explicitly say discovery coverage is unknown, not that all results were preserved. Avoid rebuilding a long table below the widget: the widget is the canonical saved comparison. PRESENTATION VS RESEARCH: HomeLens uses native See details/Collapse sections to progressively disclose retained data. This must NEVER be interpreted as an instruction to avoid further investigation. When a relevant mandatory or material financial field remains unknown, the host SHOULD perform additional authorized source lookups when tools and sources permit, and attach attributed findings to the existing workspace. Expand/collapse itself is a local user interface action and must not redundantly fetch already-stored records. Do not generate a separate report-style block enumerating all the properties or reprint the saved requirement table. The final user-facing message should be short, highlight the most material trade-offs or missing evidence and any unusual fee/availability risk; do not repeat the criteria grid, property details or audit. In the narrative, never use a green check mark, 'confirmed', 'meets', or 'physically verified' for a mandatory qualitative feature merely because one or several listing publishers mention it. Say 'listing-reported' and explicitly keep the HomeLens Needs verification distinction. The widget itself shows source-linked opportunity and color-coded evidence states; the surrounding prose should add only decision-relevant insights. Pass transactionIntentConfirmedByUser:true ONLY when the user explicitly requested Buy, Rent or Both (or expressly chose one earlier in this search); otherwise omit this flag and HomeLens defaults to Buy for a generic home request. A request for rentals explicitly selects Rent; a request for either/rent-or-buy explicitly selects Both. Never narrow the retained source inventory or discard off-market or unknown-transaction candidates merely because the current segmented view is Buy or Rent; do NOT interrupt the initial search to ask for an intent that can be adjusted later. Do NOT ask the user to supply a technical session ID; keep it in tool context if available, or create a new workspace when no prior ID exists. Returns an opaque sessionId, revision, investigationPlan and investigationLedger. The host should automatically investigate the highest-priority 1–3 missing must-have facts using its authorized browsing/search tools when appropriate, and attach sourced claims only when evidence exists; preserve unknown otherwise. On follow-ups, read with get_home_workspace and save new observations or criteria via refine_home_workspace; both are non-widget tools. Do not start or show another workspace for a focused cost, feature, or research question. Answer only the question and preserve the records. Do not mount a second widget merely because criteria change. Save changes with refine_home_workspace and tell the user to refresh the previous widget. Call show_home_workspace for initial display only after complete-discovery, or if the user explicitly asks to reopen the updated widget; ordinary requests to explain results, show all discovered addresses or explain exclusions use get_home_workspace and a concise answer. HomeLens itself does not browse or verify listings; process-local sessions expire. STAGED INITIAL SEARCH: begin_home_workspace is the only initial search tool. Capture every encountered identity from each pass (not just selected detail pages), and all source-reported facts, including explicitly reported ISO currency units and verbatim sourceText when available. For a structured feature presence field use Boolean true or false and preserve its original wording; do not turn ambiguous free text into a positive Boolean. Append batches, repair attributable missing fields, use complete-discovery with an explicit limitation if incomplete, then show_home_workspace exactly once. No new search is required to repair retained observations. Summarize only the latest canonical snapshot; if a fact differs from discovery context, attach it or explain the gap. Planned homes/land-only listings are not existing-home recommendations. Preserve combined room counts, label them as combined, and do not silently use them as main-residence counts.",
    inputSchema: sourcedRankingInputSchema,
    annotations: {readOnlyHint:false, destructiveHint:false, openWorldHint:false}
  }, async input => startHomeWorkspace(input, true));

  // Read and edit are deliberately independent of UI presentation. A focused
  // conversational follow-up should not cause the host to mount another widget.
  server.registerTool("get_home_workspace", {
    title: "Read the latest HomeLens workspace",
    description: "Read the saved property facts, criteria, revision and investigation history without rendering a search widget. Use for focused follow-up questions, costs, comparisons, checking evidence, and requests for all saved/discovered homes or exclusion reasons. Distinguish actual retained records from caller-reported inventory or unknown coverage. Investigate missing facts with authorized sources where appropriate. Never invent observations; sessions can expire.",
    inputSchema: getWorkspaceInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async input => getHomeWorkspace(input));

  server.registerTool("refine_home_workspace", {
    title: "Save changes to the existing home search",
    description: "Finalize staged handoff with complete-discovery; supply limitation for incomplete trace or metadata. Apply atomic revision-checked add/set-importance/set-numeric-threshold/restore-original-criteria/remove/set-transaction/attach-evidence/append-discovery operations to the existing workspace WITHOUT rendering another search widget. Use for ALL conversational edits, including numeric minimum changes (set-numeric-threshold with updated userText and target) and returning to the original requirements (restore-original-criteria); combine simultaneous changes in a single revision. Also use for attaching new cost or feature observations and adding newly discovered properties. append-discovery accepts new caller-reported search passes in passes (bounded cumulative 12), up to 12 new full properties and up to 100 metadata candidates per operation, within a cumulative limit of 100 distinct publisher/recordId identities. Preserve existing records, source links and omitted-candidate reasons; promote a metadata-only candidate by appending its full record with the same identity and address. If a property is already retained, use attach-evidence rather than replacing it. Explain capacity errors, never silently drop records. Preserve untouched criteria and properties. Attach only attributable claims with HTTPS source URL, publisher, record ID, observedAt and qualifier; keep missing evidence unknown. Record inconclusive investigations with record-investigation-attempt. Stale writes fail without changes; read the latest revision before retrying. WORKSPACE_UNAVAILABLE means no changes saved; offer user-approved partial recovery or a fresh search, not a silent restart. Reconcile discoveryReceipt.unaccounted identities with additional sourced records or metadata; do not invent reasons. Reply directly to focused questions with new findings, not repeated search cards or filters. After criteria changes, summarize only the change and offer Refresh saved results on the original widget. Never restart the search for a threshold, priority or restore request. Use show_home_workspace only if the user explicitly requests a newly opened widget. This tool does not browse.",
    inputSchema: refineWorkspaceInputSchema,
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false }
  }, async input => refineHomeWorkspace(input));

  registerAppTool(server, "show_home_workspace", {
    title: "Show updated home search results",
    description: "Render the existing workspace from its latest saved revision. Use for the first display after completing staged discovery, or when the user explicitly requests a new visual widget. Ordinary criteria changes, restoration, requests for discovered-home lists or exclusions, costs, research and comparisons do not by themselves authorize another widget. Suggest Refresh saved results on the existing widget instead. Does not create, reset or change the workspace.",
    inputSchema: getWorkspaceInputSchema,
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: WIDGET_URI } }
  }, async input => showHomeWorkspace(input));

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
