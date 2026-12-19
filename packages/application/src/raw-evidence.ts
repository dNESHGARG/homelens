// Raw evidence is a rights-cleared, bounded input, not a property observation.
// Do not interpret, execute, render, fetch, or echo its body at this boundary.
import { createHash } from "node:crypto";
import { z } from "zod";

export const RAW_EVIDENCE_LIMITS = {
  entries: 100, entryBytes: 32 * 1024, workspaceBytes: 256 * 1024,
  jsonDepth: 32, jsonNodes: 10000
} as const;

const source = z.object({
  publisher: z.string().trim().min(1).max(100),
  recordId: z.string().trim().min(1).max(120),
  url: z.string().max(2048).url().refine(value => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  }, "HTTPS source pointer without credentials required").optional(),
  observedAt: z.string().datetime({offset:true})
}).strict();

const base = {
  evidenceId: z.string().min(1).max(120).regex(/^[A-Za-z0-9._:-]+$/),
  source,
  mediaType: z.enum(["text/plain", "application/json", "text/html"]),
  completeness: z.enum(["excerpt", "complete-supplied", "unknown"]),
  retentionAuthorized: z.literal(true)
};

function validJson(content: string): boolean {
  try {
    const pending: { value: unknown; depth: number }[] = [{value:JSON.parse(content),depth:1}];
    let nodes = 0;
    while (pending.length) {
      const {value,depth} = pending.pop()!;
      if (++nodes > RAW_EVIDENCE_LIMITS.jsonNodes || depth > RAW_EVIDENCE_LIMITS.jsonDepth ||
          (typeof value === "number" && !Number.isFinite(value))) return false;
      if (value !== null && typeof value === "object") {
        for (const child of Object.values(value)) pending.push({value:child,depth:depth+1});
      }
    }
    return true;
  } catch { return false; }
}

export const rawEvidenceSchema = z.discriminatedUnion("contentStatus", [
  z.object({...base, contentStatus:z.literal("supplied"),
    content:z.string().min(1).max(RAW_EVIDENCE_LIMITS.entryBytes)
  }).strict(),
  z.object({...base, contentStatus:z.literal("omitted"),
    omittedReason:z.enum(["retention-not-authorized","source-unavailable","capacity","not-transmitted"])
  }).strict()
]).superRefine((entry,ctx)=>{
  if (entry.contentStatus !== "supplied") return;
  const body = entry.content;
  // Reject isolated UTF-16 surrogate halves rather than silently replacing
  // them in UTF-8; preserve valid pairs and original whitespace verbatim.
  if (!body.trim() || /[\uD800-\uDFFF]/u.test(body) ||
      Buffer.byteLength(body,"utf8") > RAW_EVIDENCE_LIMITS.entryBytes) {
    ctx.addIssue({code:"custom",path:["content"],message:"Raw evidence must be nonblank valid Unicode within the UTF-8 byte limit"});
    return;
  }
  if (entry.mediaType === "application/json" && !validJson(body))
    ctx.addIssue({code:"custom",path:["content"],message:"Invalid or excessively nested/complex JSON evidence"});
});

export const rawEvidenceBatchSchema = z.array(rawEvidenceSchema).max(RAW_EVIDENCE_LIMITS.entries);
export type RawEvidence = z.infer<typeof rawEvidenceSchema>;
export type RawEvidenceLedger = RawEvidence[];

const bytes = (entry:RawEvidence) => entry.contentStatus==="supplied" ? Buffer.byteLength(entry.content,"utf8"):0;
const digest = (content:string) => createHash("sha256").update(content,"utf8").digest("hex");

/** Exact same ID + envelope is an idempotent evidence replay; any mutation
 * needs a different evidence ID. Distinct IDs are retained even if the body
 * is identical (different observations must not erase provenance). */
export function appendRawEvidence(current:RawEvidenceLedger, incoming:unknown):RawEvidenceLedger {
  const entries=rawEvidenceBatchSchema.parse(incoming);
  const ledger=new Map(current.map(entry=>[entry.evidenceId,structuredClone(entry)]));
  for (const entry of entries) {
    const previous=ledger.get(entry.evidenceId);
    if (previous) {
      if (JSON.stringify(previous)!==JSON.stringify(entry))
        throw new Error("RAW_EVIDENCE_ID_COLLISION: use a new ID for a distinct observation");
      continue;
    }
    ledger.set(entry.evidenceId,entry);
  }
  const result=[...ledger.values()];
  if (result.length>RAW_EVIDENCE_LIMITS.entries || result.reduce((sum,e)=>sum+bytes(e),0)>RAW_EVIDENCE_LIMITS.workspaceBytes)
    throw new Error("RAW_EVIDENCE_CAPACITY: evidence batch not saved; report omissions or send a smaller authorized excerpt");
  return result;
}

/** Return a receipt, never the raw content. It describes submission only,
 * not the external discovery universe, parsing completeness or verified fit. */
export function rawEvidenceReceipt(ledger:RawEvidenceLedger) {
  const supplied=ledger.filter(e=>e.contentStatus==="supplied");
  return {
    status:ledger.length ? "retained-awaiting-extraction" as const : "not-supplied" as const,
    retained:ledger.length, supplied:supplied.length, omitted:ledger.length-supplied.length,
    retainedBytes:ledger.reduce((sum,e)=>sum+bytes(e),0),
    extractionStatus:"not-implemented" as const, marketCoverage:"unknown" as const,
    entries:ledger.map(entry=>{
      const {source,evidenceId,mediaType,completeness,contentStatus}=entry;
      return {source,evidenceId,mediaType,completeness,contentStatus,
        ...(entry.contentStatus==="supplied" ? {bytes:bytes(entry),sha256:digest(entry.content)} : {omittedReason:entry.omittedReason})};
    })
  };
}
