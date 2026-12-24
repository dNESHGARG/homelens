import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";

type Place = [state:string, name:string, geoid:string, latitude:number, longitude:number, bayArea:0|1,usable:0|1,override:0|1];
const normalize=(v:string)=>v.trim().normalize("NFC").toLowerCase().replace(/\s+/g," ");
let index:Map<string,Place[]>|undefined;
function places(){
  if(!index){
    const data=JSON.parse(gunzipSync(readFileSync(new URL("../resources/us-places-2025.json.gz",import.meta.url))).toString("utf8")) as Place[];
    index=new Map();
    for(const p of data){
      const key=normalize(p[1]);
      const entries=index.get(key)??[];
      entries.push(p);index.set(key,entries);
    }
  }
  return index;
}
const stateNames=new Map("Alabama:AL|Alaska:AK|Arizona:AZ|Arkansas:AR|California:CA|Colorado:CO|Connecticut:CT|Delaware:DE|District of Columbia:DC|Florida:FL|Georgia:GA|Hawaii:HI|Idaho:ID|Illinois:IL|Indiana:IN|Iowa:IA|Kansas:KS|Kentucky:KY|Louisiana:LA|Maine:ME|Maryland:MD|Massachusetts:MA|Michigan:MI|Minnesota:MN|Mississippi:MS|Missouri:MO|Montana:MT|Nebraska:NE|Nevada:NV|New Hampshire:NH|New Jersey:NJ|New Mexico:NM|New York:NY|North Carolina:NC|North Dakota:ND|Ohio:OH|Oklahoma:OK|Oregon:OR|Pennsylvania:PA|Rhode Island:RI|South Carolina:SC|South Dakota:SD|Tennessee:TN|Texas:TX|Utah:UT|Vermont:VT|Virginia:VA|Washington:WA|West Virginia:WV|Wisconsin:WI|Wyoming:WY|Puerto Rico:PR".split("|").map(part=>{const [name,code]=part.split(":");return [normalize(name!),code!] as const;}));
export function stateCode(state:string){
  const s=normalize(state);
  return stateNames.get(s)??(/^[a-z]{2}$/.test(s)?s.toUpperCase():null);
}
function lookup(name:string,state?:string){
  const code=state===undefined?undefined:stateCode(state);
  if(code===null)return null;
  const entries=(places().get(normalize(name))??[]).filter(p=>!code||p[0]===code);
  return entries.length===1?entries[0]!:null;
}
export const placeReferenceVersion="US Census 2025 Gazetteer / USGS GNIS San Francisco populated-place point";
export const regionReferenceUrl="https://www.census.gov/geographies/reference-files/2020/demo/popest/2020-fips.html";
export function geographicPlace(city:string,state:string,related:readonly {city:string;state:string}[]=[]){
  const p=lookup(city,state);
  if(!p||related.some(r=>lookup(r.city,r.state)?.[2]!==p[2]))return null;
  return {state:p[0],name:p[1],geoid:p[2],latitude:p[3],longitude:p[4],bayArea:p[5]===1,usable:p[6]===1,override:p[7]===1};
}
export function approximateCityDistance(city:string,state:string,anchor:string,related:readonly {city:string;state:string}[]=[]){
  const p=geographicPlace(city,state,related);
  const parts=anchor.split(",").map(s=>s.trim());
  const a=parts.length<=2&&parts[0]?lookup(parts[0],parts[1]):null;
  if(!p?.usable||!a?.[6])return null;
  const rad=(n:number)=>n*Math.PI/180;
  const dLat=rad(a[3]-p.latitude),dLon=rad(a[4]-p.longitude);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(p.latitude))*Math.cos(rad(a[3]))*Math.sin(dLon/2)**2;
  const miles=3958.76*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  return {miles:Math.round(miles),from:p.name+", "+p.state,to:a[1]+", "+a[0],method:"city reference points; straight-line, not address distance or commute",reference:p.override||a[7]?placeReferenceVersion:"US Census 2025 Gazetteer place internal points"};
}

/** Distance from an attributed property point to an unambiguous offline place
 * reference; never fall back to the property's city or a guessed anchor. */
export function propertyDistanceToPlace(point:{latitude:number;longitude:number},anchor:string){
  if(!Number.isFinite(point.latitude)||!Number.isFinite(point.longitude)||
    Math.abs(point.latitude)>90||Math.abs(point.longitude)>180)return null;
  const parts=anchor.split(",").map(s=>s.trim());
  const a=parts.length<=2&&parts[0]?lookup(parts[0],parts[1]):null;
  if(!a?.[6])return null;
  const rad=(n:number)=>n*Math.PI/180;
  const dLat=rad(a[3]-point.latitude),dLon=rad(a[4]-point.longitude);
  const h=Math.sin(dLat/2)**2+Math.cos(rad(point.latitude))*Math.cos(rad(a[3]))*Math.sin(dLon/2)**2;
  const miles=3958.76*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
  return {miles,anchor:a[1]+", "+a[0],reference:a[7]?placeReferenceVersion:"US Census 2025 Gazetteer place internal point"};
}
