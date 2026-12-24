import {getHomeWorkspace} from "../../../packages/application/src/home-workspace.ts";
import {decisionIdentity} from "../../../packages/application/src/decision-view.ts";
import {matchesTransaction} from "../../../packages/application/src/presentation-inventory.ts";
import {sourceIdentity} from "../../../packages/application/src/workspace-state.ts";
import {MAP_BATCH_LIMIT,consistentPoints,mapPointValid,type MapPoint,type MapLocation} from "../../../packages/application/src/map-results.ts";
import {sourceSchema} from "../../../packages/application/src/sourced-evidence.ts";
import type {Geocoder} from "../../../packages/providers/src/geocoding.ts";
type Snapshot=ReturnType<typeof getHomeWorkspace>["structuredContent"];
/** Canonical recommendations first, then other visible saved homes, within one batch. */
export function initialMapIds(snapshot:Snapshot):string[]{
  const visible=new Set(snapshot.propertyResults.filter(r=>matchesTransaction(r,snapshot.transactionIntent??"buy")).map(decisionIdentity));
  return [...new Set([...(snapshot.decisionView.orders["best-match"]??[]),...snapshot.propertyResults.map(decisionIdentity)])]
    .filter(id=>visible.has(id)).slice(0,MAP_BATCH_LIMIT);
}

/** Session-scoped, bounded read cache; no ranking or evidence writes. */
export function createMapLocator(geocoders:readonly Geocoder[],dailyLimit=100,clock=()=>new Date().toISOString()){
  let day="",used=0;
  const cache=new Map<string,Promise<MapLocation>>();
  async function locate(snapshot:Snapshot,ids:readonly string[],allowLookup=true):Promise<MapLocation[]>{
    if(ids.length<1||ids.length>MAP_BATCH_LIMIT||new Set(ids).size!==ids.length)throw new Error("Invalid map batch");
    const byId=new Map(snapshot.propertyResults.map(r=>[decisionIdentity(r),r]));
    if(ids.some(id=>!byId.has(id)))throw new Error("Unknown saved property for map");
    const now=clock();
    if(day!==now.slice(0,10)){day=now.slice(0,10);used=0;cache.clear();}
    return Promise.all(ids.map(async id=>{
      const r=byId.get(id)!;
      const records=snapshot.properties.filter(p=>r.canonicalProperty.sourceRecordIds.includes(sourceIdentity(p.source)));
      const representative=records.find(p=>sourceIdentity(p.source)===r.canonicalProperty.representativeSourceId);
      if(!representative)return {id,status:"unavailable"};
      const reported=records.flatMap(p=>{
        const c=p.dossier?.coordinates;
        return c&&sourceIdentity(c.source)===sourceIdentity(p.source)&&c.source.url===p.source.url&&mapPointValid(c)
          ?[{latitude:c.latitude,longitude:c.longitude,kind:"listing-reported" as const,publisher:c.source.publisher,sourceUrl:c.source.url}]:[];
      });
      const known=consistentPoints(reported);
      if(known===null)return {id,status:"conflicting"};
      if(known)return {id,status:"located",point:known};
      const p=representative;
      const saved=snapshot.addressEstimates?.[sourceIdentity(p.source)];
      if(saved&&saved.address===p.address&&saved.city===p.city&&saved.state===p.state&&mapPointValid(saved))
        return {id,status:"located",point:{latitude:saved.latitude,longitude:saved.longitude,kind:"address-estimate",
          publisher:saved.source.publisher,sourceUrl:saved.source.url,estimate:saved}};
      // Reuse previously validated address-geocoded school findings for this exact property.
      const reused=snapshot.schoolResearch.entries.filter(e=>e.propertyId===id&&e.origin==="server").flatMap(e=>e.schools.flatMap(s=>{
        if(s.distance.method!=="straight-line")return [];
        const q=s.distance.propertyPoint;
        if(q.kind!=="address-geocoded"||q.address!==p.address||q.city!==p.city||q.state!==p.state||!mapPointValid(q))return [];
        return [{latitude:q.latitude,longitude:q.longitude,kind:"address-estimate" as const,publisher:q.source.publisher,sourceUrl:q.source.url,estimate:{latitude:q.latitude,longitude:q.longitude,address:p.address,city:p.city,state:p.state,source:q.source}}];
      }));
      const previous=consistentPoints(reused);
      if(previous===null)return {id,status:"conflicting"};
      if(previous)return {id,status:"located",point:previous};
      const key=JSON.stringify([snapshot.workspace.sessionId,id,p.address,p.city,p.state]);
      if(cache.has(key))return cache.get(key)!;
      if(!allowLookup)return {id,status:"budget"}; // unattempted; widget retains its explicit locate action
      const work=(async():Promise<MapLocation>=>{
        let failed=false;
        for(const geocoder of geocoders){
          if(used>=dailyLimit)return {id,status:"budget"};
          used++;
          try{
            const point=await geocoder.geocode({streetAddress:p.address,address:[p.address,p.city,p.state].join(", "),city:p.city,state:p.state},now);
            if(point?.match==="exact"&&mapPointValid(point)&&sourceSchema.safeParse(point.source).success){
              const result:MapPoint={latitude:point.latitude,longitude:point.longitude,kind:"address-estimate",publisher:point.source.publisher,sourceUrl:point.source.url,estimate:{latitude:point.latitude,longitude:point.longitude,address:p.address,city:p.city,state:p.state,source:point.source}};
              return {id,status:"located",point:result};
            }
          }catch{failed=true;}
        }
        return {id,status:failed?"failed":"unavailable"};
      })();
      if(cache.size<1000)cache.set(key,work);
      const result=await work;
      if(result.status==="failed"||result.status==="budget")cache.delete(key);
      return result;
    }));
  }
  return {locate};
}
export type MapLocator=ReturnType<typeof createMapLocator>;
