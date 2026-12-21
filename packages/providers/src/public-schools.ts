import { academicEvidence, type CaliforniaAcademics } from "./california-school-academics.ts";
import { z } from "zod";
import { createHash } from "node:crypto";
import { schoolDistanceMiles } from "../../application/src/school-distance.ts";
import type { SchoolResearchPlan, SchoolResearchOperation } from "../../application/src/nearby-schools.ts";

export type SchoolTask=SchoolResearchPlan["requested"][number];
export type SchoolResult=SchoolResearchOperation["results"][number];
export type SchoolProvider=(task:SchoolTask)=>Promise<SchoolResult>;
const census="https://geocoding.geo.census.gov/geocoder/locations/onelineaddress";
const nces="https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_ADMINDATA_PUBLICSCH_2425/MapServer/1";
const point=z.object({x:z.number().min(-180).max(180),y:z.number().min(-90).max(90)});
const match=z.object({matchedAddress:z.string(),coordinates:point,addressComponents:z.object({city:z.string(),state:z.string()})});
const censusResponse=z.object({result:z.object({addressMatches:z.array(match)})});
const attrs=z.object({NCESSCH:z.string().min(1),SCH_NAME:z.string().min(1),LSTREET1:z.string().min(1),LCITY:z.string(),LSTATE:z.string(),LZIP:z.string(),GSLO:z.string(),GSHI:z.string(),STATUS:z.string()});
const ncesResponse=z.object({features:z.array(z.object({attributes:attrs,geometry:point})),exceededTransferLimit:z.boolean().optional()});
const norm=(v:string)=>v.trim().toUpperCase().replace(/[.,]/g,"").replace(/\s+/g," ");
const suffix:Record<string,string>={STREET:"ST",ROAD:"RD",AVENUE:"AVE",DRIVE:"DR",COURT:"CT",LANE:"LN",BOULEVARD:"BLVD",WAY:"WAY",PLACE:"PL",CIRCLE:"CIR",TERRACE:"TER",NORTH:"N",SOUTH:"S",EAST:"E",WEST:"W"};
const street=(v:string)=>norm(v.split(",")[0]!).split(" ").map(w=>suffix[w]??w).join(" ");
const grade=(v:string)=>/^(KG|K)$/i.test(v)?0:/^(0?[1-9]|1[0-2])$/.test(v)?Number(v):/^PK$/i.test(v)?-1:null;
function levels(lo:string,hi:string){
  const a=grade(lo),b=grade(hi);
  if(a===null||b===null||a>b)return [];
  return (["elementary","middle","high"] as const).filter((_,i)=>a<=[5,8,12][i]!&&b>=[0,6,9][i]!);
}
const hash=(v:string)=>createHash("sha256").update(v).digest("hex").slice(0,24);
const url=(base:string,params:Record<string,string>)=>base+"?"+new URLSearchParams(params);
export function createPublicSchoolProvider(fetcher:typeof fetch=fetch,clock=()=>new Date().toISOString(),academics?:CaliforniaAcademics):SchoolProvider{
  async function json(address:string){
    // Fixed HTTPS destinations, no redirects, short timeout, bounded response.
    const res=await fetcher(address,{signal:AbortSignal.timeout(8000),redirect:"error",headers:{Accept:"application/json"}});
    if(!res.ok)throw new Error("Public school source unavailable");
    const raw=await res.text();
    if(raw.length>2_000_000)throw new Error("Public school source exceeded response limit");
    return JSON.parse(raw) as unknown;
  }
  return async task=>{
    const checkedAt=clock();
    const empty=(outcome:SchoolResult["outcome"],note:string):SchoolResult=>({propertyId:task.propertyId,outcome,schools:[],checkedAt,note});
    try{
      let propertyPoint=task.propertyPoint;
      if(task.coordinateConflict)return empty("distance-unavailable","Conflicting saved listing coordinates; no address-distance claim.");
      if(!propertyPoint){
        const address=task.streetAddress.includes(",")?task.streetAddress:task.address;
        const data=censusResponse.parse(await json(url(census,{address,benchmark:"Public_AR_Current",format:"json"})));
        const exact=data.result.addressMatches.filter(m=>street(m.matchedAddress)===street(task.streetAddress)&&norm(m.addressComponents.city)===norm(task.city)&&norm(m.addressComponents.state)===norm(task.state));
        if(exact.length!==1)return empty("distance-unavailable","Census Geocoder did not return one matching street address and locality.");
        const m=exact[0]!;
        propertyPoint={kind:"address-geocoded",match:"exact",address:task.streetAddress,city:task.city,state:task.state,
          latitude:m.coordinates.y,longitude:m.coordinates.x,source:{publisher:"US Census Geocoder (address-range estimate)",url:"https://www.census.gov/programs-surveys/geography/technical-documentation/complete-technical-documentation/census-geocoder.html",recordId:"address-"+hash(task.address),observedAt:checkedAt}};
      }
      const p=propertyPoint;
      const data=ncesResponse.parse(await json(url(nces+"/query",{
        f:"json",where:"1=1",geometry:p.longitude+","+p.latitude,geometryType:"esriGeometryPoint",inSR:"4326",outSR:"4326",
        distance:"4828.032",units:"esriSRUnit_Meter",spatialRel:"esriSpatialRelIntersects",returnGeometry:"true",
        outFields:"NCESSCH,SCH_NAME,LSTREET1,LCITY,LSTATE,LZIP,GSLO,GSHI,STATUS",resultRecordCount:"200"
      })));
      const seen=new Set<string>();
      const schools:SchoolResult["schools"]=[];
      for(const {attributes:a,geometry:g} of data.features){
        // Active status only; do not silently treat other historical statuses as open.
        if(a.STATUS!=="1"||seen.has(a.NCESSCH))continue;
        const gradeLevels=levels(a.GSLO,a.GSHI);
        if(!gradeLevels.length||(!task.levels.includes("any")&&!gradeLevels.some(l=>task.levels.includes(l))))continue;
        const source={publisher:"NCES EDGE public school directory 2024-25",url:nces,recordId:a.NCESSCH,observedAt:checkedAt};
        const distance={method:"straight-line" as const,propertyPoint:p,schoolPoint:{latitude:g.y,longitude:g.x,source}};
        if(schoolDistanceMiles(distance)>3)continue;
        seen.add(a.NCESSCH);
        schools.push({name:a.SCH_NAME,address:[a.LSTREET1,a.LCITY,a.LSTATE,a.LZIP].join(", "),gradeLevels,source,rating:null,distance,...(task.state==="CA"?{academicPerformance:academicEvidence(academics,a.NCESSCH)}:{})});
      }
      // Comparable same-year California indicators only. Prefer both-subject evidence,
      // then the weaker subject's DFP, then proximity. No school score or admission inference.
      const screen=(s:SchoolResult["schools"][number])=>s.academicPerformance?.length===2?Math.min(...s.academicPerformance.map(m=>m.pointsFromProficiency)):-Infinity;
      schools.sort((a,b)=>screen(b)-screen(a)||schoolDistanceMiles(a.distance)-schoolDistanceMiles(b.distance)||a.source.recordId.localeCompare(b.source.recordId));
      const note="NCES 2024-25 public directory; academic ratings unavailable (1–10); "+(academics&&task.state==="CA"?"2026 CDE all-student ELA/Math distance-from-proficiency where available; both-subject evidence first, ordered by weaker subject then proximity. ":"")+"Distances approximate, straight-line. "+(data.exceededTransferLimit?"Source response limited; ":"")+(schools.length>10?"Showing up to 10 prioritized returned directory records.":"");
      return schools.length?{propertyId:task.propertyId,outcome:"found",schools:schools.slice(0,10),checkedAt,note:note.trim()}:
        empty(data.exceededTransferLimit?"source-inaccessible":"not-found",note.trim());
    }catch{return empty("source-inaccessible","Public school directory or address geocoder unavailable; academic ratings not checked.");}
  };
}
