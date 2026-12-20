import {createHash} from "node:crypto";

type Entry = {revision:number; tool:string; bytes:number; sha256:string; status:"retained"|"capacity-omitted"; arguments:unknown};
export type InputArchive = Entry[];
// Exact accepted JSON argument values, not transport bytes or hidden host tools.
export function appendInputArchive(archive:InputArchive,revision:number,tool:string,raw:unknown):InputArchive {
  const json=JSON.stringify(raw),bytes=Buffer.byteLength(json);
  const retained=bytes<=2*1024*1024 && archive.reduce((n,e)=>n+(e.status==="retained"?e.bytes:0),0)+bytes<=4*1024*1024;
  return [...archive,{revision,tool,bytes,sha256:createHash("sha256").update(json).digest("hex"),
    status:retained?"retained":"capacity-omitted",arguments:retained?JSON.parse(json):null}];
}
export function inputArchiveReceipt(archive:InputArchive){
  return {provenance:"accepted-mcp-argument-values" as const,hiddenToolResultsAvailable:false,finalHostResponseAvailable:false,
    entries:archive.map(({arguments:_,...metadata})=>metadata)};
}
