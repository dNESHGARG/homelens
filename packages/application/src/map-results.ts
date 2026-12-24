/** Map previews are separate from ranking; only explicitly saved, exact-address
 * estimates from the server may participate in approximate radius screening. */
export type AddressEstimate={latitude:number;longitude:number;address:string;city:string;state:string;
  source:{publisher:string;recordId:string;url:string;observedAt:string}};
export const MAP_BATCH_LIMIT=10;
export const USGS_MAP_ORIGIN="https://basemap.nationalmap.gov";
export type MapPoint={latitude:number;longitude:number;kind:"listing-reported"|"address-estimate";publisher:string;sourceUrl:string;estimate?:AddressEstimate};
export type MapLocation={id:string;status:"located"|"conflicting"|"unavailable"|"failed"|"budget";point?:MapPoint};
export const mapPointValid=(point:{latitude:number;longitude:number})=>Number.isFinite(point.latitude)&&Math.abs(point.latitude)<=85.05112878&&Number.isFinite(point.longitude)&&Math.abs(point.longitude)<=180;
export function consistentPoints(points:readonly MapPoint[]):MapPoint|null|undefined{
  const first=points[0];if(!first)return undefined;
  return points.every(p=>mapPointValid(p)&&p.latitude===first.latitude&&p.longitude===first.longitude)?first:null;
}
