// One-time public data preparation; no property addresses, credentials, demographic rows or raw data retained.
import {mkdir,writeFile,rename} from "node:fs/promises";
import {dirname} from "node:path";
import {CA_CROSSWALK,CA_FILES,parseCaliforniaMetric,joinCaliforniaAcademics} from "../packages/providers/src/california-school-academics.ts";
const output=process.env.HOMELENS_CA_ACADEMICS_PATH||".homelens-data/ca-school-academics.json";
async function download(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(90000),redirect:"error"});
  if(!res.ok)throw new Error("Public CDE download failed: "+res.status);
  const raw=await res.text();
  if(raw.length>40_000_000)throw new Error("CDE response exceeds expected size");
  return raw;
}
async function crosswalk(){
  const rows=[];
  for(let offset=0;offset<20000;offset+=1000){
    const url=CA_CROSSWALK+"/query?"+new URLSearchParams({f:"json",where:"1=1",outFields:"FedID,CDSCode",returnGeometry:"false",orderByFields:"OBJECTID",resultOffset:String(offset),resultRecordCount:"1000"});
    const data=JSON.parse(await download(url));
    if(!Array.isArray(data.features)||data.error)throw new Error("CDE identity crosswalk unavailable");
    rows.push(...data.features.map(r=>r.attributes));
    if(!data.exceededTransferLimit)return rows;
  }
  throw new Error("CDE crosswalk pagination incomplete");
}
const [mapping,ela,math]=await Promise.all([crosswalk(),download(CA_FILES.ELA),download(CA_FILES.Math)]);
const snapshot=joinCaliforniaAcademics(mapping,parseCaliforniaMetric(ela,"ELA"),parseCaliforniaMetric(math,"Math"),new Date().toISOString());
await mkdir(dirname(output),{recursive:true});
await writeFile(output+".tmp",JSON.stringify(snapshot));await rename(output+".tmp",output);
console.log(JSON.stringify({file:output,year:snapshot.year,schools:Object.keys(snapshot.schools).length,bothSubjects:Object.values(snapshot.schools).filter(x=>x.ELA&&x.Math).length}));
