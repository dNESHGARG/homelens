import type { PropertyPhoto, PropertyPhotos } from "../../packages/application/src/property-photos.ts";

/** No image requests to arbitrary origins handed off by an LLM. */
export function displayablePhotos(property: PropertyPhotos | undefined, origins: readonly string[]): PropertyPhoto[] {
  const seen = new Set<string>();
  return [property?.photo, ...(property?.photos ?? [])].flatMap(photo => {
    if (!photo || photo.displayAuthorized !== true || seen.has(photo.url)) return [];
    try {
      const url = new URL(photo.url), source = new URL(photo.sourceUrl);
      if (url.protocol !== "https:" || source.protocol !== "https:" || url.username || url.password ||
          source.username || source.password || !photo.attribution.trim() || !origins.includes(url.origin)) return [];
      seen.add(photo.url);
      return [photo];
    } catch { return []; }
  }).slice(0,8);
}

export function renderPropertyPhotos(property: (PropertyPhotos & {address:string}) | undefined, listingUrl: string): HTMLElement {
  const media = document.createElement("div");
  media.className = "property-media";
  const origins = document.querySelector<HTMLMetaElement>('meta[name="homelens-photo-origins"]')?.content.split(" ") ?? [];
  const photos = displayablePhotos(property, origins);
  let index = 0, expanded = false;
  const failed = new Set<string>();
  const link = (url:string, label:string, cls:string) => {
    const a=document.createElement("a");
    a.href=url; a.textContent=label; a.className=cls; a.target="_blank"; a.rel="noopener noreferrer";
    return a;
  };
  const button = (label:string, action:()=>void) => {
    const b=document.createElement("button");
    b.type="button"; b.textContent=label; b.addEventListener("click",action);
    return b;
  };
  function render() {
    media.replaceChildren();
    const available=photos.filter(p=>!failed.has(p.url));
    if(!available.length) {
      media.className="property-media property-media-compact";
      media.append(link(listingUrl,"View property photos at source","property-photo-placeholder"));
      return;
    }
    index=(index+available.length)%available.length;
    const photo=available[index]!;
    media.className="property-media"+(expanded?" property-media-expanded":"");
    const img=document.createElement("img");
    img.className="property-photo";img.loading="lazy";img.decoding="async";img.referrerPolicy="no-referrer";
    img.alt="Property photo "+(index+1)+" of "+available.length+" for "+property?.address;
    img.addEventListener("error",()=>{
      if(img.parentElement!==media)return;
      failed.add(photo.url);
      render();
    },{once:true});
    media.append(img);
    img.src=photo.url;
    const controls=document.createElement("div");
    controls.className="property-photo-controls";
    if(available.length>1) {
      const prev=button("‹",()=>{index--;render();});prev.setAttribute("aria-label","Previous property photo");
      const next=button("›",()=>{index++;render();});next.setAttribute("aria-label","Next property photo");
      const count=document.createElement("span");count.textContent=(index+1)+" / "+available.length;count.setAttribute("aria-live","polite");
      controls.append(prev,count,next);
    }
    const enlarge=button(expanded?"Fit photo":"Expand photo",()=>{expanded=!expanded;render();});
    enlarge.setAttribute("aria-expanded",String(expanded));
    controls.append(enlarge);
    media.append(controls,link(photo.sourceUrl,"Photo: "+photo.attribution,"photo-attribution"));
  }
  render();
  return media;
}
