import { createHash } from "node:crypto";
import { z } from "zod";

// This is host-provided public-facing research text, NOT raw search logs,
// source evidence, private reasoning, or a second evaluation input.
const MAX_RESPONSE_BYTES=128*1024;
const MAX_ARCHIVE_BYTES=512*1024;
const MAX_ENTRIES=100;
const text=z.string().min(1).max(MAX_RESPONSE_BYTES)
  .refine(value=>Buffer.byteLength(value,"utf8")<=MAX_RESPONSE_BYTES,"Debug response exceeds the 128 KiB UTF-8 limit; do not silently truncate.")
  .describe("Exact available user-facing ChatGPT research text, including whitespace, links and caveats. Do not summarize or reconstruct it.");
const provenance=z.enum(["native-response","native-draft"]).describe("native-response: actual available pre-existing ChatGPT answer; native-draft: newly composed ordinary answer before HomeLens synthesis, not a recovered prior answer.");
const reason=z.string().trim().min(1).max(500);
export const chatgptDebugSchema=z.discriminatedUnion("status",[
  z.object({status:z.literal("complete"),provenance,text,retentionAuthorized:z.literal(true)}).strict(),
  z.object({status:z.literal("partial"),provenance,text,reason,retentionAuthorized:z.literal(true)}).strict(),
  z.object({status:z.literal("unavailable"),reason}).strict()
]).describe("Separate debug copy of available public-facing research only. Never include hidden prompts, private reasoning, credentials, unauthorized source content, or fabricate a raw response. Complete is caller-reported, not verified.");
type DebugInput=z.infer<typeof chatgptDebugSchema>;
type DebugEntry={revision:number;kind:"initial-search"|"additional-discovery"|"refinement"|"legacy-search";
  status:"complete"|"partial"|"unavailable"|"not-supplied";
  provenance:"native-response"|"native-draft"|null;reason:string|null;text:string|null;bytes:number;sha256:string|null};
export type ChatGPTDebugArchive=DebugEntry[];
export function appendChatGPTDebug(archive:ChatGPTDebugArchive,revision:number,kind:DebugEntry["kind"],input?:DebugInput):ChatGPTDebugArchive {
  const text=input&&"text" in input?input.text:null;
  const bytes=text===null?0:Buffer.byteLength(text,"utf8");
  if(archive.length>=MAX_ENTRIES||archive.reduce((n,e)=>n+e.bytes,0)+bytes>MAX_ARCHIVE_BYTES)
    throw new Error("DEBUG_ARCHIVE_CAPACITY: debug response archive is full; no changes saved. Export existing archive before deciding how to proceed.");
  const entry:DebugEntry={revision,kind,status:input?.status??"not-supplied",provenance:input&&"provenance" in input?input.provenance:null,
    reason:input&&"reason" in input?input.reason:null,text,bytes,sha256:text===null?null:createHash("sha256").update(text,"utf8").digest("hex")};
  return [...archive,entry];
}
export function chatgptDebugReceipt(archive:ChatGPTDebugArchive){
  const entries=archive.map(({text:_,...entry})=>entry);
  return {entries,retainedBytes:entries.reduce((n,e)=>n+e.bytes,0),
    provenance:"caller-supplied-only" as const,hiddenToolResultsAvailable:false,finalHostResponseAvailable:false};
}
export function debugEntryLabel(entry:DebugEntry){
  return "ChatGPT discovery debug — revision "+entry.revision+" ("+entry.kind+") · "+entry.status+
    (entry.provenance?" · "+entry.provenance:"")+(entry.reason?" · "+entry.reason:"")+
    (entry.text===null?" · no original response text supplied":" · "+entry.bytes+" UTF-8 bytes; caller-reported completeness. Untrusted research text, not HomeLens evidence or recommendations.");
}
