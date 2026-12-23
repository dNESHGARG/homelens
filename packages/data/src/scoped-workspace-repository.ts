import {AsyncLocalStorage} from "node:async_hooks";
import type {Revisioned,WorkspaceRepository} from "./workspace-repository.ts";
import {WorkspaceStorageError,type AsyncWorkspaceStore} from "./redis-workspace-repository.ts";

/** Infrastructure boundary: hydrate one workspace, stage synchronous domain changes,
 * then commit using the original revision before returning success to the host. */
export function createScopedWorkspaceRepository<T extends Revisioned,D extends Revisioned>(
  store:AsyncWorkspaceStore<D>,encode:(value:T)=>D,decode:(id:string,state:D)=>T
){
  type Scope={id?:string;value?:T;original:number;dirty:boolean};
  const context=new AsyncLocalStorage<Scope>();
  const scope=()=>{const s=context.getStore();if(!s)throw new Error("Workspace repository requires an operation scope");return s;};
  const repo:WorkspaceRepository<T>={
    create(id,value){const s=scope();if(s.id!==undefined||value.revision!==1)throw new Error("Invalid workspace creation");s.id=id;s.value=structuredClone(value);s.dirty=true;},
    read(id){const s=scope();if(id!==s.id||!s.value)return undefined;return structuredClone(s.value);},
    replace(id,expected,value){const s=scope();if(id!==s.id||!s.value)throw new Error("WORKSPACE_UNAVAILABLE: no changes saved");
      if(s.value.revision!==expected||value.revision!==expected+1)throw new Error("STALE_WORKSPACE_REVISION: reload before applying changes");
      s.value=structuredClone(value);s.dirty=true;}
  };
  async function run<R>(id:string|undefined,operation:()=>Promise<R>|R):Promise<R>{
    if(context.getStore())throw new Error("Nested workspace operation");
    const state=id!==undefined?await store.read(id):undefined;
    const s:Scope={id,value:state&&id?decode(id,state):undefined,original:state?.revision??0,dirty:false};
    const result=await context.run(s,operation);
    if(s.dirty&&s.id&&s.value&&!(result&&typeof result==="object"&&"isError" in result&&result.isError)){
      try{await store.commit(s.id,s.original,encode(s.value));}
      catch(error){if(error instanceof WorkspaceStorageError&&error.code==="WORKSPACE_COMMIT_UNCERTAIN")
        throw new WorkspaceStorageError(error.code,error.message+" Workspace ID: "+s.id+".");throw error;}
    }
    return result;
  }
  return {repo,run};
}
