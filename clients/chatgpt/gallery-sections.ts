type GallerySection<T> = {id:string;label:string;description:string;items:readonly T[]};

/** Presentation only. Preserve the incoming order of the other rows/cards and
 * keep reported sold/off-market listings in a single final reference row.
 * Accept older canonical payloads and explicit filters without changing fit. */
export function withHistoricalGalleryLast<T>(
  sections: readonly GallerySection<T>[],
  status: (item:T)=>string|undefined
): GallerySection<T>[] {
  const history:T[]=[];
  const visible:GallerySection<T>[]=[];
  for(const section of sections){
    const items:T[]=[];
    for(const item of section.items){
      const market=status(item);
      if(market==="sold"||market==="off-market"||
        (!market&&(section.id==="sold"||section.id==="off-market"))) history.push(item);
      else items.push(item);
    }
    if(items.length)visible.push({...section,items});
  }
  if(history.length)visible.push({id:"historical-reference",label:"Sold & Off-Market",
    description:"Retained for reference only. Not currently recommended.",items:history});
  return visible;
}
