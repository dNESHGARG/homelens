import { randomUUID } from "node:crypto";
import { z } from "zod";
import { buildRankedSourcedProperties, sourcedRankingInputSchema } from "./sourced-evidence.ts";
import type { SourcedRankingInput } from "./sourced-evidence.ts";

/**
 * A bounded, process-local workspace. This survives distinct MCP requests inside
 * one running server process, NOT server restarts or multi-replica deployment.
 * Session IDs are opaque and revision checks prevent silent stale overwrites.
 */
const MAX_SESSIONS = 100;
const TTL_MS = 6 * 60 * 60 * 1000;
type Workspace = { input: SourcedRankingInput; revision: number; updatedAt: number };
const sessions = new Map<string, Workspace>();

function prune(): void {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.updatedAt > TTL_MS) sessions.delete(id);
  }
  while (sessions.size > MAX_SESSIONS) {
    const oldest = sessions.keys().next().value;
    if (!oldest) break;
    sessions.delete(oldest);
  }
}
function clone<T>(value: T): T { return structuredClone(value); }
function output(id: string, workspace: Workspace) {
  const ranked = buildRankedSourcedProperties(workspace.input);
  const evidenceGaps = ranked.structuredContent.results.flatMap(result =>
    result.decision.criteria
      .filter(detail => detail.criterion.importance !== "open" &&
        (detail.status === "unknown" || detail.status === "conflicting"))
      .map(detail => ({
        propertyAddress: result.decision.property.address,
        propertySourceId: result.decision.property.sourceId,
        criterionId: detail.criterion.id,
        requirement: detail.criterion.userText,
        importance: detail.criterion.importance,
        status: detail.status,
        eligibility: result.eligibility,
        nextAction: detail.nextAction ?? "Locate attributable evidence"
      }))
  ).sort((a, b) =>
    (a.importance === "must" ? 0 : 1) - (b.importance === "must" ? 0 : 1) ||
    (a.eligibility === "known-mismatch" ? 1 : 0) - (b.eligibility === "known-mismatch" ? 1 : 0));
  return {
    content: [{ type: "text" as const, text:
      "HomeLens workspace sessionId=" + id + ", revision=" + workspace.revision +
      ". " + ranked.structuredContent.results.length + " sourced properties retained. " +
      "Use get_home_workspace before future conversational changes if the revision is uncertain; " +
      "use refine_home_workspace to add or update criteria without resetting earlier edits. " +
      "Mandatory evidence gaps: " + evidenceGaps.filter(g => g.importance === "must").length +
      ". No new listing discovery or independent source verification." }],
    structuredContent: {
      ...ranked.structuredContent,
      workspace: { sessionId: id, revision: workspace.revision, persistence: "process-local" as const },
      evidenceGaps
    }
  };
}

export function startHomeWorkspace(raw: SourcedRankingInput) {
  const input = sourcedRankingInputSchema.parse(raw);
  prune();
  const id = randomUUID();
  const session: Workspace = { input: clone(input), revision: 1, updatedAt: Date.now() };
  sessions.set(id, session);
  prune();
  return output(id, session);
}

const importance = z.enum(["must", "prefer", "open"]);
const add = z.object({
  type: z.literal("add"),
  criterion: z.object({
    id: z.string().trim().min(1).max(110),
    userText: z.string().trim().min(1).max(150),
    target: z.string().trim().min(1).max(150),
    importance,
    field: z.literal("qualitative"),
    comparison: z.literal("requires-verification"),
    weight: z.number().min(0).max(100).optional()
  }).strict()
}).strict();
const change = z.object({
  type: z.literal("set-importance"),
  criterionId: z.string().min(1),
  importance,
  weight: z.number().finite().min(0).max(100).optional()
}).strict();
const remove = z.object({ type: z.literal("remove"), criterionId: z.string().min(1) }).strict();
const setTransaction = z.object({ type: z.literal("set-transaction"), transactionIntent: z.enum(["buy", "rent", "both"]) }).strict();
export const refineWorkspaceInputSchema = z.object({
  sessionId: z.string().uuid(),
  expectedRevision: z.number().int().positive(),
  operations: z.array(z.discriminatedUnion("type", [add, change, remove, setTransaction])).min(1).max(15)
}).strict();
export const getWorkspaceInputSchema = z.object({ sessionId: z.string().uuid() }).strict();

function requireWorkspace(id: string): Workspace {
  prune();
  const workspace = sessions.get(id);
  if (!workspace) throw new Error("HomeLens workspace not found or expired. Re-submit sourced observations to start again.");
  return workspace;
}
export function getHomeWorkspace(raw: z.input<typeof getWorkspaceInputSchema>) {
  const data = getWorkspaceInputSchema.parse(raw);
  return output(data.sessionId, requireWorkspace(data.sessionId));
}
export function refineHomeWorkspace(raw: z.input<typeof refineWorkspaceInputSchema>) {
  const data = refineWorkspaceInputSchema.parse(raw);
  const current = requireWorkspace(data.sessionId);
  if (current.revision !== data.expectedRevision) {
    throw new Error("STALE_WORKSPACE_REVISION: reload the current HomeLens workspace before applying this change.");
  }
  const next = clone(current.input);
  for (const operation of data.operations) {
    if (operation.type === "add") {
      if (next.criteria.some(c => c.id === operation.criterion.id)) throw new Error("Criterion ID already exists");
      next.criteria.push(operation.criterion);
    } else if (operation.type === "set-importance") {
      const criterion = next.criteria.find(c => c.id === operation.criterionId);
      if (!criterion) throw new Error("Unknown criterion: " + operation.criterionId);
      criterion.importance = operation.importance;
      if (operation.weight !== undefined) criterion.weight = operation.weight;
    } else if (operation.type === "set-transaction") {
      next.transactionIntent = operation.transactionIntent;
    } else {
      const index = next.criteria.findIndex(c => c.id === operation.criterionId);
      if (index < 0) throw new Error("Unknown criterion: " + operation.criterionId);
      next.criteria.splice(index, 1);
    }
  }
  // Parse and evaluate before committing: errors cannot corrupt the prior session.
  const valid = sourcedRankingInputSchema.parse(next);
  buildRankedSourcedProperties(valid);
  const updated: Workspace = { input: clone(valid), revision: current.revision + 1, updatedAt: Date.now() };
  sessions.delete(data.sessionId);
  sessions.set(data.sessionId, updated);
  return output(data.sessionId, updated);
}
