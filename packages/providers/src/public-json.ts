/** Shared HTTP policy for the built-in public data adapters. */
export async function publicJson(fetcher:typeof fetch,address:string){
  const res=await fetcher(address,{signal:AbortSignal.timeout(8000),redirect:"error",headers:{Accept:"application/json"}});
  if(!res.ok)throw new Error("Public data source unavailable");
  const raw=await res.text();
  if(raw.length>2_000_000)throw new Error("Public data source exceeded response limit");
  return JSON.parse(raw) as unknown;
}
export const queryUrl=(base:string,params:Record<string,string>)=>base+"?"+new URLSearchParams(params);
