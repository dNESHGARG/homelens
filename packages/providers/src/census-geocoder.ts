import {z} from "zod";
import {createHash} from "node:crypto";
import type {Geocoder} from "./geocoding.ts";
import {publicJson,queryUrl} from "./public-json.ts";
const census="https://geocoding.geo.census.gov/geocoder/locations/onelineaddress";
const point=z.object({x:z.number().min(-180).max(180),y:z.number().min(-90).max(90)});
const match=z.object({matchedAddress:z.string(),coordinates:point,addressComponents:z.object({city:z.string(),state:z.string()})});
const censusResponse=z.object({result:z.object({addressMatches:z.array(match)})});
const norm=(v:string)=>v.trim().toUpperCase().replace(/[.,]/g,"").replace(/\s+/g," ");
const suffix:Record<string,string>={STREET:"ST",ROAD:"RD",AVENUE:"AVE",DRIVE:"DR",COURT:"CT",LANE:"LN",BOULEVARD:"BLVD",WAY:"WAY",PLACE:"PL",CIRCLE:"CIR",TERRACE:"TER",NORTH:"N",SOUTH:"S",EAST:"E",WEST:"W"};
const street=(v:string)=>norm(v.split(",")[0]!).split(" ").map(w=>suffix[w]??w).join(" ");
const hash=(v:string)=>createHash("sha256").update(v).digest("hex").slice(0,24);

export function createCensusGeocoder(fetcher:typeof fetch=fetch):Geocoder{
  return {id:"census",async geocode(task,checkedAt){
    const address=task.streetAddress.includes(",")?task.streetAddress:task.address;
    const data=censusResponse.parse(await publicJson(fetcher,queryUrl(census,{address,benchmark:"Public_AR_Current",format:"json"})));
    const exact=data.result.addressMatches.filter(m=>street(m.matchedAddress)===street(task.streetAddress)&&norm(m.addressComponents.city)===norm(task.city)&&norm(m.addressComponents.state)===norm(task.state));
    if(exact.length!==1)return null;
    const m=exact[0]!;
    return {match:"exact",latitude:m.coordinates.y,longitude:m.coordinates.x,
      source:{publisher:"US Census Geocoder (address-range estimate)",url:"https://www.census.gov/programs-surveys/geography/technical-documentation/complete-technical-documentation/census-geocoder.html",recordId:"address-"+hash(task.address),observedAt:checkedAt}};
  }};
}
