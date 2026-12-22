import {z} from "zod";
import type {SchoolDirectoryProvider} from "./school-lookup.ts";
import {publicJson,queryUrl} from "./public-json.ts";
const nces="https://nces.ed.gov/opengis/rest/services/K12_School_Locations/EDGE_ADMINDATA_PUBLICSCH_2425/MapServer/1";
const point=z.object({x:z.number().min(-180).max(180),y:z.number().min(-90).max(90)});
const attrs=z.object({NCESSCH:z.string().min(1),SCH_NAME:z.string().min(1),LSTREET1:z.string().min(1),LCITY:z.string(),LSTATE:z.string(),LZIP:z.string(),GSLO:z.string(),GSHI:z.string(),STATUS:z.string()});
const ncesResponse=z.object({features:z.array(z.object({attributes:attrs,geometry:point})),exceededTransferLimit:z.boolean().optional()});
const grade=(v:string)=>/^(KG|K)$/i.test(v)?0:/^(0?[1-9]|1[0-2])$/.test(v)?Number(v):/^PK$/i.test(v)?-1:null;
function levels(lo:string,hi:string){
  const a=grade(lo),b=grade(hi);
  if(a===null||b===null||a>b)return [];
  return (["elementary","middle","high"] as const).filter((_,i)=>a<=[5,8,12][i]!&&b>=[0,6,9][i]!);
}

export function createNcesSchoolDirectory(fetcher:typeof fetch=fetch):SchoolDirectoryProvider{
  return {id:"nces",async find(query,checkedAt){
    const p=query.point;
    const data=ncesResponse.parse(await publicJson(fetcher,queryUrl(nces+"/query",{
      f:"json",where:"1=1",geometry:p.longitude+","+p.latitude,geometryType:"esriGeometryPoint",inSR:"4326",outSR:"4326",
      distance:String(query.radiusMiles*1609.344),units:"esriSRUnit_Meter",spatialRel:"esriSpatialRelIntersects",returnGeometry:"true",
      outFields:"NCESSCH,SCH_NAME,LSTREET1,LCITY,LSTATE,LZIP,GSLO,GSHI,STATUS",resultRecordCount:"200"
    })));
    const seen=new Set<string>();
    const records=data.features.flatMap(({attributes:a,geometry:g})=>{
      // Directory grade spans alone cannot establish ordinary campus options.
      // Exclude explicitly named special-purpose programs from this general
      // K–12 lookup; this is a conservative name screen, not a school-type claim.
      if(a.STATUS!=="1"||seen.has(a.NCESSCH)||/\b(?:independent (?:home )?study|home study|home school|homeschool|juvenile court|special education|community day|continuation high)\b/i.test(a.SCH_NAME))return [];
      const gradeLevels=levels(a.GSLO,a.GSHI);
      if(!gradeLevels.length)return [];
      seen.add(a.NCESSCH);
      return [{name:a.SCH_NAME,address:[a.LSTREET1,a.LCITY,a.LSTATE,a.LZIP].join(", "),gradeLevels,
        identity:{namespace:"nces",id:a.NCESSCH},point:{latitude:g.y,longitude:g.x},
        source:{publisher:"NCES EDGE public school directory 2024-25",url:nces,recordId:a.NCESSCH,observedAt:checkedAt}}];
    });
    return {records,limited:!!data.exceededTransferLimit||data.features.length>=200};
  }};
}
