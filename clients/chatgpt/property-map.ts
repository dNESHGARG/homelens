import {USGS_MAP_ORIGIN,mapPointValid,type MapPoint} from "../../packages/application/src/map-results.ts";
export type MapMarker=MapPoint&{id:string;label:string;address:string};
export interface TileProvider{url(zoom:number,x:number,y:number):string;attribution:string}
export const usgsTopo:TileProvider={
  url:(z,x,y)=>USGS_MAP_ORIGIN+"/arcgis/rest/services/USGSTopo/MapServer/tile/"+z+"/"+y+"/"+x,
  attribution:"Map services and data available from U.S. Geological Survey, National Geospatial Program."
};
const TILE=256;
const minZoom=2,maxZoom=17;
export function project(point:{latitude:number;longitude:number}){
  const sin=Math.sin(Math.max(-85.05112878,Math.min(85.05112878,point.latitude))*Math.PI/180);
  return {x:(point.longitude+180)/360,y:(.5-Math.log((1+sin)/(1-sin))/(4*Math.PI))};
}
export function fitMap(points:readonly MapPoint[],width:number,height:number){
  const p=points.filter(mapPointValid).map(project);
  if(!p.length)return {x:.5,y:.5,zoom:minZoom};
  const xs=p.map(a=>a.x),ys=p.map(a=>a.y),west=Math.min(...xs),east=Math.max(...xs),north=Math.min(...ys),south=Math.max(...ys);
  const scale=Math.min(Math.max(1,width-96)/Math.max(.000001,east-west),Math.max(1,height-96)/Math.max(.000001,south-north));
  return {x:(west+east)/2,y:(north+south)/2,zoom:Math.max(minZoom,Math.min(15,Math.floor(Math.log2(scale/TILE))))};
}
export function visibleTiles(view:{x:number;y:number;zoom:number},width:number,height:number){
  const n=2**view.zoom,world=TILE*n,left=view.x*world-width/2,top=view.y*world-height/2;
  const tiles:{x:number;y:number;left:number;top:number}[]=[];
  for(let y=Math.max(0,Math.floor(top/TILE));y<=Math.min(n-1,Math.floor((top+height)/TILE));y++)
    for(let x=Math.max(0,Math.floor(left/TILE));x<=Math.min(n-1,Math.floor((left+width)/TILE));x++)
      if(tiles.length<48)tiles.push({x,y,left:x*TILE-left,top:y*TILE-top});
  return tiles;
}
export function renderPropertyMap(host:HTMLElement,provider:TileProvider=usgsTopo,onSelect:(id:string)=>void){
  const node=<K extends keyof HTMLElementTagNameMap>(tag:K,cls:string,text?:string)=>{const e=document.createElement(tag);e.className=cls;if(text)e.textContent=text;return e;};
  const viewport=node("div","real-map-viewport");viewport.setAttribute("aria-label","Interactive property map");
  const tileLayer=node("div","real-map-tiles"),pins=node("div","real-map-pins"),status=node("p","real-map-status","");status.setAttribute("role","status");
  const controls=node("div","real-map-controls"),legend=node("div","real-map-legend");
  const attribution=node("p","real-map-attribution",provider.attribution);
  const selectionHost=node("div","real-map-selection");selectionHost.hidden=true;
  viewport.append(tileLayer,pins,controls);host.append(viewport,status,attribution,selectionHost,legend);
  let markers:MapMarker[]=[],selected:string|undefined,view={x:.5,y:.5,zoom:minZoom},active=false,epoch=0;
  const width=()=>Math.max(1,viewport.clientWidth||320),height=()=>Math.max(1,viewport.clientHeight||280);
  const btn=(label:string,aria:string,action:()=>void)=>{const b=node("button","real-map-action",label);b.type="button";b.setAttribute("aria-label",aria);b.addEventListener("click",action);return b;};
  function draw(){
    if(!active||!host.isConnected)return;
    viewport.hidden=!markers.length;
    tileLayer.replaceChildren();pins.replaceChildren();legend.replaceChildren();
    if(!markers.length){status.textContent="No property-level locations available yet.";return;}
    const w=width(),h=height(),world=TILE*2**view.zoom,run=++epoch;
    status.textContent=markers.length+" mapped · listing-reported or address estimates, not verified boundaries.";
    for(const tile of visibleTiles(view,w,h)){
      const image=node("img","real-map-tile");image.alt="";image.decoding="async";
      image.style.left=tile.left+"px";image.style.top=tile.top+"px";
      image.addEventListener("error",()=>{if(run===epoch)status.textContent="Basemap unavailable in this host. Property pins and address links remain usable.";});
      tileLayer.append(image);image.src=provider.url(view.zoom,tile.x,tile.y);
    }
    for(const m of markers){
      const p=project(m),x=(p.x-view.x)*world+w/2,y=(p.y-view.y)*world+h/2;
      const select=()=>{selected=m.id;draw();onSelect(m.id);};
      const text=m.label+(m.kind==="address-estimate"?" · approx.":"");
      if(x>=0&&x<=w&&y>=0&&y<=h){
        const pin=btn(m.label,m.address+" · "+text,select);pin.className="real-map-marker"+(selected===m.id?" selected":"");
        pin.style.left=x+"px";pin.style.top=y+"px";pin.title=m.address+" · "+m.publisher;pin.setAttribute("aria-pressed",String(selected===m.id));
        pins.append(pin);
      }
      const list=btn(m.address+" · "+text,"Show card for "+m.address,()=>{selected=m.id;const p=project(m);view={...p,zoom:view.zoom};draw();onSelect(m.id);});
      list.classList.add("real-map-property");list.setAttribute("aria-pressed",String(selected===m.id));legend.append(list);
    }
  }
  const pan=(dx:number,dy:number)=>{const world=TILE*2**view.zoom;view={...view,x:Math.max(0,Math.min(1,view.x+dx/world)),y:Math.max(0,Math.min(1,view.y+dy/world))};draw();};
  const zoom=(delta:number)=>{view.zoom=Math.min(maxZoom,Math.max(minZoom,view.zoom+delta));draw();};
  controls.append(btn("+","Zoom in",()=>zoom(1)),btn("−","Zoom out",()=>zoom(-1)),btn("←","Pan west",()=>pan(-100,0)),btn("→","Pan east",()=>pan(100,0)),btn("↑","Pan north",()=>pan(0,-100)),btn("↓","Pan south",()=>pan(0,100)),btn("Reset view","Fit all properties",()=>{view=fitMap(markers,width(),height());draw();}));
  const expand=btn("Expand map","Expand map",()=>{const expanded=viewport.classList.toggle("expanded");expand.textContent=expanded?"Reduce map":"Expand map";expand.setAttribute("aria-label",expand.textContent);expand.setAttribute("aria-pressed",String(expanded));draw();});expand.setAttribute("aria-pressed","false");controls.append(expand);
  let drag:{x:number;y:number}|undefined;
  viewport.addEventListener("pointerdown",e=>{if(e.target instanceof HTMLElement&&e.target.closest("button"))return;drag={x:e.clientX,y:e.clientY};viewport.setPointerCapture(e.pointerId);});
  viewport.addEventListener("pointerup",e=>{if(!drag)return;const start=drag;drag=undefined;pan(start.x-e.clientX,start.y-e.clientY);});
  viewport.addEventListener("pointercancel",()=>{drag=undefined;});
  return {
    selectionHost,
    resetView(){view=fitMap(markers,width(),height());draw();},
    update(items:readonly MapMarker[],focus?:string){
      markers=items.filter(mapPointValid);selected=focus;
      const point=markers.find(p=>p.id===focus);
      view=point?{...project(point),zoom:15}:fitMap(markers,width(),height());
      draw();
    },
    show(){active=true;draw();},
    hide(){active=false;epoch++;tileLayer.replaceChildren();}
  };
}
