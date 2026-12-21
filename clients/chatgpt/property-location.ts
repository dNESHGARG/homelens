/** Source-backed coordinates only; no geocoding or network requests. */
export type LocationSource = { publisher: string; recordId: string; url: string };
export type ReportedLocation = {latitude:number; longitude:number; source:LocationSource};
export function attributedLocation(source:LocationSource, point?:ReportedLocation):ReportedLocation|undefined {
  if (!point || point.source.publisher!==source.publisher || point.source.recordId!==source.recordId ||
      point.source.url!==source.url || !Number.isFinite(point.latitude) || !Number.isFinite(point.longitude) ||
      Math.abs(point.latitude)>90 || Math.abs(point.longitude)>180) return undefined;
  return point;
}
/** An explicitly schematic north-up plot; no road/landmark or map-tile claims. */
export function plotLocations<T extends {latitude:number;longitude:number}>(points:readonly T[]):(T & {x:number;y:number})[] {
  if (!points.length) return [];
  const latMin=Math.min(...points.map(p=>p.latitude)),latMax=Math.max(...points.map(p=>p.latitude));
  const lngMin=Math.min(...points.map(p=>p.longitude)),lngMax=Math.max(...points.map(p=>p.longitude));
  const scale=Math.max(.002,latMax-latMin,lngMax-lngMin);
  return points.map(p=>({...p,x:50+(p.longitude-(lngMin+lngMax)/2)/scale*78,y:50-(p.latitude-(latMin+latMax)/2)/scale*78}));
}
export interface MapLinkProvider { locationUrl(query:string):string }
export const googleMapsLinks:MapLinkProvider={locationUrl:query=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query)};
export function locationLookupUrl(address:string,city:string,state:string,provider:MapLinkProvider=googleMapsLinks):string {
  return provider.locationUrl([address,city,state,"USA"].filter(Boolean).join(", "));
}
