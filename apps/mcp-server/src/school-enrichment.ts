import { getHomeWorkspace, refineHomeWorkspace } from "../../../packages/application/src/home-workspace.ts";
import { schoolResearchOperation } from "../../../packages/application/src/nearby-schools.ts";
import type { SchoolProvider,SchoolResult } from "../../../packages/providers/src/public-schools.ts";

type Workspace=ReturnType<typeof getHomeWorkspace>;
export function createSchoolEnrichment(provider:SchoolProvider,limit=50,clock=()=>new Date().toISOString()){
  let day="",used=0;
  const running=new Map<string,Promise<Workspace>>();
  async function run(snapshot:Workspace,mode:"automatic"|"requested",propertyId?:string){
    const {workspace,schoolResearch}=snapshot.structuredContent;
    const tasks=mode==="automatic"?schoolResearch.automatic:propertyId?schoolResearch.individual.filter(t=>t.propertyId===propertyId):schoolResearch.onDemand.slice(0,schoolResearch.batchLimit);
    if(propertyId&&!schoolResearch.listingSchools.some(t=>t.propertyId===propertyId))throw new Error("SCHOOL_RESEARCH_SCOPE: property is not eligible in the saved workspace.");
    if(propertyId&&!tasks.length)return snapshot;
    if(!tasks.length)return snapshot;
    const key=workspace.sessionId;
    if(running.has(key))throw new Error("SCHOOL_RESEARCH_BUSY: another lookup is in progress; refresh before retrying.");
    const work=(async()=>{
      const now=clock(),today=now.slice(0,10);
      if(today!==day){day=today;used=0;}
      const result=await Promise.all(tasks.map(async(task):Promise<SchoolResult>=>{
        const failed=(note:string):SchoolResult=>({propertyId:task.propertyId,outcome:"source-inaccessible",schools:[],checkedAt:now,note});
        if(used>=limit)return failed("Public school lookup daily process budget reached; no request sent.");
        used++;
        try{
          const response=await provider(task);
          const validated=schoolResearchOperation.safeParse({type:"record-nearby-school-research",mode,retentionAuthorized:true,results:[response]});
          return validated.success&&response.propertyId===task.propertyId?response:failed("Public school provider returned an invalid response.");
        }catch{return failed("Public school provider unavailable.");}
      }));
      const args={sessionId:key,expectedRevision:workspace.revision,operations:[{type:"record-nearby-school-research" as const,mode,retentionAuthorized:true as const,results:result}]};
      try{return refineHomeWorkspace(args,args,"server");}
      catch(error){
        // A concurrent revision must never be overwritten or trigger another lookup.
        if(error instanceof Error&&error.message.startsWith("STALE_WORKSPACE_REVISION"))return getHomeWorkspace({sessionId:key});
        // If provider observations did not pass domain validation retain an honest failure receipt.
        const failed={...args,operations:[{...args.operations[0]!,results:tasks.map(t=>({propertyId:t.propertyId,outcome:"source-inaccessible" as const,schools:[],checkedAt:now,note:"Public school observations did not pass workspace validation."}))}]};
        return refineHomeWorkspace(failed,failed,"server");
      }
    })();
    running.set(key,work);
    try{return await work;}finally{running.delete(key);}
  }
  return {run};
}
export type SchoolEnrichment=ReturnType<typeof createSchoolEnrichment>;
