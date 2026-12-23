import {mkdirSync,readdirSync,statSync,readFileSync,writeFileSync,renameSync,unlinkSync,utimesSync} from "node:fs";
import {resolve,join} from "node:path";
import {randomUUID} from "node:crypto";
import type {WorkspaceRepository,Revisioned} from "./workspace-repository.ts";

/** Optional single-process, local developer storage. Not a multi-tenant store. */
export function createLocalWorkspaceRepository<T extends Revisioned,D extends Revisioned>(
  directory:string,encode:(value:T)=>D,decode:(id:string,value:D)=>T,
  {ttlMs=6*60*60*1000,capacity=100,now=()=>Date.now()}={}
):WorkspaceRepository<T>{
  const root=resolve(directory);
  mkdirSync(root,{recursive:true,mode:0o700});
  if((statSync(root).mode&0o077)!==0)throw new Error("Workspace directory must be private (chmod 700)");
  const valid=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  const path=(id:string)=>{if(!valid(id))throw new Error("Invalid workspace ID");return join(root,id+".json");};
  const prune=()=>{
    const rows=readdirSync(root).filter(n=>n.endsWith(".json")&&valid(n.slice(0,-5))).map(n=>({file:join(root,n),mtime:statSync(join(root,n)).mtimeMs}));
    const active=rows.filter(r=>{if(now()-r.mtime>ttlMs){unlinkSync(r.file);return false;}return true;}).sort((a,b)=>b.mtime-a.mtime);
    for(const r of active.slice(capacity))unlinkSync(r.file);
  };
  const read=(id:string):T|undefined=>{
    prune();const file=path(id);
    let raw:string;try{raw=readFileSync(file,"utf8");}catch(error){if((error as NodeJS.ErrnoException).code==="ENOENT")return undefined;throw error;}
    const envelope=JSON.parse(raw);
    if(envelope.version!==1||envelope.id!==id||!Number.isInteger(envelope.value?.revision))throw new Error("Invalid local workspace file");
    const value=decode(id,envelope.value);
    const time=new Date(now());utimesSync(file,time,time);return value;
  };
  const save=(id:string,value:T)=>{
    const file=path(id),temp=join(root,"."+randomUUID()+".tmp");
    try{writeFileSync(temp,JSON.stringify({version:1,id,value:encode(value)}),{mode:0o600,flag:"wx"});renameSync(temp,file);}
    catch(error){try{unlinkSync(temp);}catch{}throw error;}
    const time=new Date(now());utimesSync(file,time,time);prune();
  };
  return {create(id,value){if(read(id)||value.revision!==1)throw new Error("Invalid workspace creation");save(id,value);},
    read,replace(id,expectedRevision,value){const current=read(id);if(!current)throw new Error("WORKSPACE_UNAVAILABLE: no changes saved");
      if(current.revision!==expectedRevision||value.revision!==expectedRevision+1)throw new Error("STALE_WORKSPACE_REVISION: reload before applying changes");
      save(id,value);
    }};
}
