import type {z} from "zod";
import {propertyPoint,schoolDirectoryObservationSchema,schoolRatingSchema,schoolAcademicMetricSchema,SCHOOL_RADIUS_MILES,
  type SchoolResearchPlan,type SchoolResearchOperation} from "../../application/src/nearby-schools.ts";
import {schoolDistanceMiles} from "../../application/src/school-distance.ts";
import {validCoordinate,type Coordinate,type Geocoder} from "./geocoding.ts";
export type SchoolTask=SchoolResearchPlan["requested"][number];
export type SchoolResult=SchoolResearchOperation["results"][number];
export type SchoolProvider=(task:SchoolTask)=>Promise<SchoolResult>;
export type DirectoryRecord=z.infer<typeof schoolDirectoryObservationSchema>;
type Rating=z.infer<typeof schoolRatingSchema>;
type AcademicMetric=z.infer<typeof schoolAcademicMetricSchema>;
type School=SchoolResult["schools"][number];
export interface SchoolDirectoryProvider{
  id:string;
  find(query:{point:Coordinate;radiusMiles:number;levels:SchoolTask["levels"]},checkedAt:string):Promise<{records:DirectoryRecord[];limited:boolean}>;
}
export interface SchoolAcademicProvider{
  id:string;
  /** Batch lookup against directory identities; adapters must establish an exact school match. */
  lookup(schools:readonly (DirectoryRecord & {key:string})[],checkedAt:string):Promise<{
    key:string;ratings?:Rating[];academicPerformance?:AcademicMetric[];
  }[]>;
}
const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
const identity=(r:DirectoryRecord)=>norm(r.name)+"\u0000"+norm(r.address);
const unique=<T>(values:T[],key:(v:T)=>string)=>[...new Map(values.map(v=>[key(v),v])).values()];
const comparable=(s:School)=>{
  const metrics=s.academicPerformance??[];
  const ela=unique(metrics.filter(m=>m.subject==="ELA"),m=>String(m.pointsFromProficiency));
  const math=unique(metrics.filter(m=>m.subject==="Math"),m=>String(m.pointsFromProficiency));
  return ela.length===1&&math.length===1?Math.min(ela[0]!.pointsFromProficiency,math[0]!.pointsFromProficiency):-Infinity;
};
/** Composition policy belongs here, not in any vendor adapter or MCP handler. */
export function createSchoolLookup({geocoders,directories,academicProviders=[],clock=()=>new Date().toISOString()}:{
  geocoders:readonly Geocoder[];directories:readonly SchoolDirectoryProvider[];academicProviders?:readonly SchoolAcademicProvider[];clock?:()=>string;
}):SchoolProvider{
  for(const list of [geocoders,directories,academicProviders]){
    if(list.length>4||new Set(list.map(p=>p.id)).size!==list.length)throw new Error("At most four distinct adapters per capability");
  }
  return async task=>{
    const checkedAt=clock();
    const empty=(outcome:SchoolResult["outcome"],note:string):SchoolResult=>({propertyId:task.propertyId,outcome,schools:[],checkedAt,note});
    if(task.coordinateConflict)return empty("distance-unavailable","Conflicting saved listing coordinates; no address-distance claim.");
    let p=task.propertyPoint,geoErrors=0;
    // Never average incompatible coordinates. Saved evidence first; configured fallback order next.
    if(!p){
      for(const geocoder of geocoders){
        try{
          const found=await geocoder.geocode(task,checkedAt);
          if(!found||!validCoordinate(found))continue;
          const parsed=propertyPoint.safeParse({...found,kind:"address-geocoded",address:task.streetAddress,city:task.city,state:task.state});
          if(parsed.success){p=parsed.data;break;}
        }catch{geoErrors++;}
      }
      if(!p)return empty(geoErrors?"source-inaccessible":"distance-unavailable","No exact address-level geocode established by configured providers.");
    }
    const point=p;
    const results=await Promise.allSettled(directories.map(async d=>d.find({point:{latitude:point.latitude,longitude:point.longitude},radiusMiles:SCHOOL_RADIUS_MILES,levels:task.levels},checkedAt)));
    let partial=!directories.length||geoErrors>0,conflicts=false;
    const records=new Map<string,DirectoryRecord[]>();
    for(const r of results){
      if(r.status==="rejected"){partial=true;continue;}
      if(r.value.limited||r.value.records.length>200)partial=true;
      for(const raw of r.value.records.slice(0,200)){
        const parsed=schoolDirectoryObservationSchema.safeParse(raw);
        if(!parsed.success){partial=true;continue;}
        const item=parsed.data;
        if(!task.levels.includes("any")&&!item.gradeLevels.some(l=>task.levels.includes(l)))continue;
        const key=identity(item),list=records.get(key)??[];
        if(list.length>=4){partial=true;continue;}
        if(!list.some(x=>JSON.stringify(x)===JSON.stringify(item)))records.set(key,[...list,item]);
      }
    }
    const candidates=[...records].flatMap(([key,observations])=>{
      const first=observations[0]!;
      const distanceFor=(r:DirectoryRecord)=>({method:"straight-line" as const,propertyPoint:point,schoolPoint:{...r.point,source:r.source}});
      const distances=observations.map(r=>schoolDistanceMiles(distanceFor(r)));
      // Retain only defensible in-radius results. Do not choose a favorable source
      // when two otherwise matching school records disagree across the boundary.
      if(distances.some(d=>d>SCHOOL_RADIUS_MILES)){
        if(distances.some(d=>d<=SCHOOL_RADIUS_MILES))conflicts=true;
        return [];
      }
      const ids=observations.flatMap(o=>o.identity?[o.identity]:[]);
      const conflictingId=ids.some(a=>ids.some(b=>a.namespace===b.namespace&&a.id!==b.id));
      if(conflictingId)conflicts=true;
      return [{key,first,observations,conflictingId,distance:distanceFor(first)}];
    });
    // Pass each trusted distinct identity to batch adapters; no address guess or
    // provider-specific identifier is promoted to a universal school identifier.
    const academicInput=candidates.flatMap(c=>c.conflictingId?[]:unique(c.observations,r=>JSON.stringify(r.identity??r.source)).map(r=>({...r,key:c.key})));
    const academic=await Promise.allSettled(academicProviders.map(async a=>a.lookup(academicInput,checkedAt)));
    const allowed=new Set(academicInput.map(r=>r.key));
    const evidence=new Map<string,{ratings:Rating[];metrics:AcademicMetric[]}>();
    for(const r of academic){
      if(r.status==="rejected"){partial=true;continue;}
      for(const entry of r.value){
        if(!allowed.has(entry.key)){partial=true;continue;}
        const current=evidence.get(entry.key)??{ratings:[],metrics:[]};
        for(const rating of entry.ratings??[]){const parsed=schoolRatingSchema.safeParse(rating);if(parsed.success)current.ratings.push(parsed.data);else partial=true;}
        for(const metric of entry.academicPerformance??[]){const parsed=schoolAcademicMetricSchema.safeParse(metric);if(parsed.success)current.metrics.push(parsed.data);else partial=true;}
        evidence.set(entry.key,current);
      }
    }
    const schools:School[]=candidates.map(c=>{
      const data=evidence.get(c.key);
      const allRatings=unique(data?.ratings??[],r=>JSON.stringify(r));
      const allMetrics=unique(data?.metrics??[],m=>JSON.stringify(m));
      if(allRatings.length>12||allMetrics.length>8)partial=true;
      const ratings=allRatings.slice(0,12),metrics=allMetrics.slice(0,8);
      const distinct=unique(allRatings,r=>JSON.stringify([r.provider,r.scale,r.value]));
      return {name:c.first.name,address:c.first.address,gradeLevels:c.first.gradeLevels,source:c.first.source,distance:c.distance,
        rating:distinct.length===1?distinct[0]!:null,
        ...(ratings.length?{ratingObservations:ratings}:{}),...(metrics.length?{academicPerformance:metrics}:{}),
        ...(c.observations.length>1?{directoryObservations:c.observations}:{})};
    });
    schools.sort((a,b)=>comparable(b)-comparable(a)||schoolDistanceMiles(a.distance)-schoolDistanceMiles(b.distance)||a.source.recordId.localeCompare(b.source.recordId));
    // Reserve representation for every requested grade group before filling
    // the bounded result with the globally prioritized schools.
    const selected=[...new Set([...task.levels.flatMap(l=>schools.find(s=>l==="any"||s.gradeLevels.includes(l as "elementary"|"middle"|"high"))??[]),...schools])].slice(0,10);
    const note=(schools.some(s=>s.ratingObservations?.length)?"Ratings kept by provider and scale. ":"academic ratings unavailable (1–10). ")+
      (schools.some(s=>s.academicPerformance?.length)?"2026 CDE ELA/Math points from proficiency; both subjects first, weaker subject then proximity. ":"")+
      "Approximate straight-line distances. "+(partial?"Provider coverage incomplete. ":"")+(conflicts?"Conflicting school identities or radius evidence. ":"")+
      (schools.length>10?"Top 10 returned records.":"");
    return schools.length?{propertyId:task.propertyId,outcome:"found",schools:selected,checkedAt,note:note.trim()}:
      empty(partial||conflicts?"source-inaccessible":"not-found",note.trim());
  };
}
