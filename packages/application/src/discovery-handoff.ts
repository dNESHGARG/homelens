import type { RawEvidenceLedger } from "./raw-evidence.ts";
import type { SourcedRankingInput } from "./sourced-evidence.ts";
import { sourceIdentity } from "./workspace-state.ts";

/** Audit only: reconcile received source identities, not external search hits.
 * Missing raw input never establishes the reason or invalidates structured facts. */
export function discoveryHandoff(input:SourcedRankingInput, ledger:RawEvidenceLedger) {
  type Row = {sourceRecordId:string;publisher:string;recordId:string;address?:string;url?:string;
    disposition:"full"|"metadata-only"|"trace-only";inManifest:boolean;passIds:string[]};
  const rows=new Map<string,Row>();
  const ensure=(source:{publisher:string;recordId:string})=>{
    const key=sourceIdentity(source);
    let row=rows.get(key);
    if(!row){row={sourceRecordId:key,publisher:source.publisher,recordId:source.recordId,
      disposition:"trace-only",inManifest:false,passIds:[]};rows.set(key,row);}
    return row;
  };
  for(const pass of input.discoveryPasses??[])for(const c of pass.candidates)
    ensure(c).passIds.push(pass.id);
  for(const c of input.discoveryAudit?.candidates??[]){
    const row=ensure(c);Object.assign(row,{address:c.address,url:c.sourceUrl,disposition:"metadata-only",inManifest:true});
  }
  for(const p of input.properties){
    const row=ensure(p.source);Object.assign(row,{address:p.address,url:p.source.url,disposition:"full"});
  }
  const unlinkedEvidence=ledger.flatMap(e=>{
    const row=rows.get(sourceIdentity(e.source));
    const reason=!row?"unknown-source-identity":row.url&&e.source.url&&row.url!==e.source.url?"source-url-conflict":null;
    return reason?[{evidenceId:e.evidenceId,sourceRecordId:sourceIdentity(e.source),reason}]:[];
  });
  const unlinked=new Set(unlinkedEvidence.map(e=>e.evidenceId));
  const records=[...rows.values()].sort((a,b)=>a.sourceRecordId.localeCompare(b.sourceRecordId)).map(row=>{
    const entries=ledger.filter(e=>sourceIdentity(e.source)===row.sourceRecordId&&!unlinked.has(e.evidenceId));
    const supplied=entries.filter(e=>e.contentStatus==="supplied").map(e=>e.evidenceId);
    const omitted=entries.flatMap(e=>e.contentStatus==="omitted"?[{evidenceId:e.evidenceId,reason:e.omittedReason}]:[]);
    const {url,...visible}=row;
    return {...visible,rawStatus:supplied.length?"supplied" as const:omitted.length?"omitted" as const:"not-reported" as const,
      suppliedEvidenceIds:supplied,omittedEvidence:omitted};
  });
  const saved=records.filter(r=>r.disposition!=="trace-only");
  return {marketCoverage:"unknown" as const,
    manifestReported:!!input.discoveryAudit,
    manifestMarkedIncomplete:input.discoveryAudit?.coverageIncomplete??null,
    counts:{reportedIdentities:records.length,retainedIdentities:saved.length,
      missingManifest:saved.filter(r=>!r.inManifest).length,missingPassTrace:saved.filter(r=>!r.passIds.length).length,
      traceOnly:records.length-saved.length,rawSupplied:saved.filter(r=>r.rawStatus==="supplied").length,
      rawOmittedOnly:saved.filter(r=>r.rawStatus==="omitted").length,rawNotReported:saved.filter(r=>r.rawStatus==="not-reported").length},
    records,unlinkedEvidence};
}
