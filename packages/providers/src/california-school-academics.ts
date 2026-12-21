import { z } from "zod";
import { readFileSync } from "node:fs";

export const CA_CROSSWALK="https://services3.arcgis.com/fdvHcZVgB2QSRNkL/arcgis/rest/services/SchoolSites2526/FeatureServer/0";
export const CA_FILES={ELA:"https://www3.cde.ca.gov/researchfiles/cadashboard/eladownload2026.txt",Math:"https://www3.cde.ca.gov/researchfiles/cadashboard/mathdownload2026.txt"} as const;
type Subject=keyof typeof CA_FILES;
const metric=z.object({cds:z.string().regex(/^\d{14}$/),dfp:z.number().finite()}).strict();
const snapshot=z.object({year:z.literal(2026),retrievedAt:z.string().datetime(),schools:z.record(z.string().regex(/^06\d{10}$/),z.object({ELA:metric.optional(),Math:metric.optional()}).strict())}).strict();
export type CaliforniaAcademics=z.infer<typeof snapshot>;
export function loadCaliforniaAcademics(path:string):CaliforniaAcademics|undefined{
  try{return snapshot.parse(JSON.parse(readFileSync(path,"utf8")));}catch{return undefined;}
}
export function parseCaliforniaMetric(content:string,subject:Subject){
  const rows=content.replace(/^\uFEFF/,"").split(/\r?\n/),headers=rows.shift()!.split("\t");
  const cols=["cds","rtype","studentgroup","currstatus","indicator","reportingyear"].map(k=>headers.indexOf(k));
  if(cols.some(i=>i<0))throw new Error("Unknown CDE academic data layout");
  const result=new Map<string,number>(),ambiguous=new Set<string>();
  for(const line of rows){
    if(!line.trim())continue;
    const values=line.split("\t");
    if(values.length!==headers.length)continue;
    const [cds,type,group,raw,indicator,year]=cols.map(i=>values[i]!);
    if(!cds||!/^\d{14}$/.test(cds)||cds.endsWith("0000000")||type!=="S"||group!=="AA"||year!=="2026"||
      indicator?.toLowerCase()!==subject.toLowerCase()||!raw||!/^[-+]?\d+(?:\.\d+)?$/.test(raw))continue;
    const value=Number(raw);
    if(!Number.isFinite(value))continue;
    if(result.has(cds)&&result.get(cds)!==value)ambiguous.add(cds);
    result.set(cds,value);
  }
  for(const id of ambiguous)result.delete(id);
  if(!result.size)throw new Error("No school-level all-student metrics found");
  return result;
}
export function joinCaliforniaAcademics(crosswalk:readonly {FedID:string|null;CDSCode:string|null}[],ela:ReadonlyMap<string,number>,math:ReadonlyMap<string,number>,retrievedAt:string){
  const byFed=new Map<string,string>(),byCds=new Map<string,string>(),ambiguous=new Set<string>();
  for(const {FedID:f,CDSCode:c} of crosswalk){
    if(!f||!c||!/^06\d{10}$/.test(f)||!/^\d{14}$/.test(c)||c.endsWith("0000000"))continue;
    if(byFed.has(f)&&byFed.get(f)!==c)ambiguous.add(f);
    if(byCds.has(c)&&byCds.get(c)!==f){ambiguous.add(f);ambiguous.add(byCds.get(c)!);}
    byFed.set(f,c);byCds.set(c,f);
  }
  const schools:CaliforniaAcademics["schools"]={};
  for(const [f,c] of byFed){
    if(ambiguous.has(f))continue;
    const ELA=ela.get(c),Math=math.get(c);
    if(ELA!==undefined||Math!==undefined)schools[f]={...(ELA!==undefined?{ELA:{cds:c,dfp:ELA}}:{}),...(Math!==undefined?{Math:{cds:c,dfp:Math}}:{})};
  }
  if(!Object.keys(schools).length)throw new Error("No unambiguous NCES / CDE academic joins");
  return snapshot.parse({year:2026,retrievedAt,schools});
}
export function academicEvidence(data:CaliforniaAcademics|undefined,id:string){
  const found=data?.schools[id];
  if(!data||!found)return [];
  return (["ELA","Math"] as const).flatMap(subject=>found[subject]?[{
    subject,year:2026 as const,pointsFromProficiency:found[subject].dfp,source:{publisher:"California Department of Education · 2026 Dashboard",
      url:CA_FILES[subject],recordId:found[subject].cds,observedAt:data.retrievedAt}
  }]:[]);
}
