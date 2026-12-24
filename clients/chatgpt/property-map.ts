import {USGS_MAP_ORIGIN,mapPointValid,type MapPoint} from "../../packages/application/src/map-results.ts";
export type MapMarker=MapPoint&{id:string;label:string;address:string;pinLabel?:string;facts?:string;photo?:{url:string;attribution:string;sourceUrl:string}};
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
  const surface=node("div","real-map-surface");
  legend.setAttribute("aria-label","Mapped property previews");
  viewport.tabIndex=0;
  viewport.append(tileLayer,pins,controls);surface.append(viewport,legend);
  host.append(surface,status,attribution,selectionHost);
  let markers:MapMarker[]=[],selected:string|undefined,view={x:.5,y:.5,zoom:minZoom},active=false,epoch=0;
  const width=()=>Math.max(1,viewport.clientWidth||320),height=()=>Math.max(1,viewport.clientHeight||280);
  const btn=(label:string,aria:string,action:()=>void)=>{const b=node("button","real-map-action",label);b.type="button";b.setAttribute("aria-label",aria);b.addEventListener("click",action);return b;};
  function draw(){
    if(!active||!host.isConnected)return;
    viewport.hidden=!markers.length;
    tileLayer.replaceChildren();pins.replaceChildren();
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
      const select=()=>selectMarker(m.id,false,true);
      const text=m.label+(m.kind==="address-estimate"?" · approx.":"");
      if(x>=0&&x<=w&&y>=0&&y<=h){
        const pin=btn(m.pinLabel??m.label,m.address+" · "+text,select);pin.className="real-map-marker"+(selected===m.id?" selected":"");
        pin.style.left=x+"px";pin.style.top=y+"px";pin.title=m.address+" · "+m.publisher;pin.setAttribute("aria-pressed",String(selected===m.id));
        pins.append(pin);
      }
    }
  }
  let scrollTimer:ReturnType<typeof setTimeout>|undefined;
  const cards=new Map<string,HTMLButtonElement>();
  let scrollTarget:string|undefined;
  let railInteracted=false;
  function syncRail(id?:string,scroll=false){
    for(const [key,card] of cards)card.setAttribute("aria-pressed",String(key===id));
    const card=id&&cards.get(id);
    if(scroll&&card){
      scrollTarget=id;
      if(scrollTimer)clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>{scrollTarget=undefined;},200);
      legend.scrollTo({left:card.offsetLeft+card.offsetWidth/2-legend.clientWidth/2,behavior:"auto"});
    }
  }
  function selectMarker(id:string,center:boolean,scroll:boolean){
    const marker=markers.find(m=>m.id===id);if(!marker)return;
    selected=id;
    if(center)view={...project(marker),zoom:view.zoom};
    syncRail(id,scroll);draw();onSelect(id);
  }
  function renderRail(){
    railInteracted=false;
    legend.replaceChildren();cards.clear();
    for(const marker of markers){
      const card=btn("","Show "+marker.address,()=>selectMarker(marker.id,true,true));
      card.className="real-map-property";
      if(marker.photo){
        const img=node("img","real-map-thumb");img.alt="";img.loading="lazy";img.decoding="async";
        img.referrerPolicy="no-referrer";img.title="Photo: "+marker.photo.attribution;
        img.addEventListener("error",()=>img.remove());img.src=marker.photo.url;card.append(img);
      }
      const body=node("span","real-map-property-body");
      body.append(node("strong","real-map-property-price",marker.pinLabel?marker.pinLabel+" · "+marker.label:marker.label),node("span","real-map-property-address",marker.address));
      if(marker.facts)body.append(node("span","real-map-property-facts",marker.facts));
      if(marker.kind==="address-estimate")body.append(node("span","real-map-property-facts","Approximate location"));
      if(marker.photo)body.append(node("span","real-map-property-facts","Photo: "+marker.photo.attribution));
      card.append(body);cards.set(marker.id,card);legend.append(card);
    }
    legend.hidden=!markers.length;
    syncRail(selected,true);
  }
  legend.addEventListener("scroll",()=>{
    if(!railInteracted)return;
    if(scrollTimer)clearTimeout(scrollTimer);
    scrollTimer=setTimeout(()=>{
      if(!active||!legend.clientWidth||!railInteracted)return;
      const mid=legend.scrollLeft+legend.clientWidth/2;
      const nearest=[...cards].sort((a,b)=>Math.abs(a[1].offsetLeft+a[1].offsetWidth/2-mid)-Math.abs(b[1].offsetLeft+b[1].offsetWidth/2-mid))[0];
      if(scrollTarget){scrollTarget=undefined;return;}
      if(nearest&&nearest[0]!==selected)selectMarker(nearest[0],true,false);
    },130);
  });
  const markRailInteraction=()=>{scrollTarget=undefined;railInteracted=true;};
  legend.addEventListener("pointerdown",markRailInteraction);
  legend.addEventListener("wheel",markRailInteraction,{passive:true});
  legend.addEventListener("keydown",markRailInteraction);
  const pan=(dx:number,dy:number)=>{const world=TILE*2**view.zoom;view={...view,x:Math.max(0,Math.min(1,view.x+dx/world)),y:Math.max(0,Math.min(1,view.y+dy/world))};draw();};
  const zoom=(delta:number)=>{view.zoom=Math.min(maxZoom,Math.max(minZoom,view.zoom+delta));draw();};
  controls.append(btn("+","Zoom in",()=>zoom(1)),btn("−","Zoom out",()=>zoom(-1)),btn("Fit all","Fit all properties",()=>{view=fitMap(markers,width(),height());draw();}));
  const expand=btn("Expand map","Expand map",()=>{const expanded=viewport.classList.toggle("expanded");expand.textContent=expanded?"Reduce map":"Expand map";expand.setAttribute("aria-label",expand.textContent);expand.setAttribute("aria-pressed",String(expanded));draw();});expand.setAttribute("aria-pressed","false");controls.append(expand);
  viewport.addEventListener("keydown",e=>{
    if(e.target!==viewport)return;
    const keys:Record<string,()=>void>={ArrowLeft:()=>pan(-100,0),ArrowRight:()=>pan(100,0),ArrowUp:()=>pan(0,-100),ArrowDown:()=>pan(0,100),"+":()=>zoom(1),"-":()=>zoom(-1),Home:()=>{view=fitMap(markers,width(),height());draw();}};
    const action=keys[e.key];if(action){e.preventDefault();action();}
  });
  const pointers=new Map<number,{x:number;y:number}>();
  let gesture:{center:{x:number;y:number};distance:number}|undefined;
  const measure=()=>{
    const [a,b]=[...pointers.values()];
    return b?{center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}:a?{center:a,distance:1}:undefined;
  };
  viewport.addEventListener("pointerdown",e=>{
    if(e.target instanceof HTMLElement&&e.target.closest("button"))return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});viewport.setPointerCapture(e.pointerId);
    gesture=measure();
  });
  viewport.addEventListener("pointermove",e=>{
    if(!pointers.has(e.pointerId)||!gesture)return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const next=measure();if(!next)return;
    const dx=next.center.x-gesture.center.x,dy=next.center.y-gesture.center.y;
    const scale=pointers.size>1?next.distance/gesture.distance:1;
    const transform="translate("+dx+"px,"+dy+"px) scale("+scale+")";
    tileLayer.style.transform=transform;pins.style.transform=transform;
  });
  function endGesture(e:PointerEvent,cancelled=false){
    if(!pointers.has(e.pointerId))return;
    const last=measure(),start=gesture;
    pointers.delete(e.pointerId);
    tileLayer.style.transform="";pins.style.transform="";
    if(!cancelled&&last&&start){
      const world=TILE*2**view.zoom;
      view={x:Math.max(0,Math.min(1,view.x+(start.center.x-last.center.x)/world)),y:Math.max(0,Math.min(1,view.y+(start.center.y-last.center.y)/world)),zoom:Math.max(minZoom,Math.min(maxZoom,view.zoom+Math.round(Math.log2(last.distance/start.distance))))};
      draw();
    }
    gesture=measure();
  }
  viewport.addEventListener("pointerup",e=>endGesture(e));
  viewport.addEventListener("pointercancel",e=>endGesture(e,true));
  viewport.addEventListener("wheel",e=>{if(e.ctrlKey||e.metaKey){e.preventDefault();zoom(e.deltaY<0?1:-1);}},{passive:false});
  return {
    selectionHost,
    resetView(){view=fitMap(markers,width(),height());draw();},
    update(items:readonly MapMarker[],focus?:string,focusZoom=true){
      markers=items.filter(mapPointValid);selected=markers.some(m=>m.id===focus)?focus:undefined;if(active)renderRail();
      const point=markers.find(p=>p.id===focus);
      view=point&&focusZoom?{...project(point),zoom:15}:fitMap(markers,width(),height());
      draw();
    },
    show(){active=true;renderRail();draw();},
    hide(){active=false;epoch++;tileLayer.replaceChildren();legend.replaceChildren();cards.clear();scrollTarget=undefined;if(scrollTimer)clearTimeout(scrollTimer);}
  };
}
