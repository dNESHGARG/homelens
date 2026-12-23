/** All genuine listing links on a canonical card. Never infer a URL from a
 * publisher, address or related evidence; do not traverse unresolved identities. */
type Source={publisher:string;recordId:string;url:string};
type SourceDecision={decision:{property:{provider:string;sourceId:string}};opportunity?:{status:string}};
export type PropertySourceLink={url:string;publishers:string[];statuses:string[];primary:boolean};
export function propertySourceLinks(
  primary:Source,memberIds:readonly string[]|undefined,properties:readonly {source:Source}[],decisions:readonly SourceDecision[]
):PropertySourceLink[]{
  const key=(s:Source)=>JSON.stringify([s.publisher,s.recordId]);
  const allowed=new Set(memberIds??[key(primary)]);allowed.add(key(primary));
  const statusById=new Map(decisions.map(d=>[JSON.stringify([d.decision.property.provider,d.decision.property.sourceId]),d.opportunity?.status??"unknown"]));
  const links=new Map<string,PropertySourceLink>();
  for(const source of [primary,...properties.map(p=>p.source)]){
    if(!allowed.has(key(source)))continue;
    let url:URL;
    try{url=new URL(source.url);}catch{continue;}
    if(url.protocol!=="https:"||url.username||url.password)continue;
    const existing=links.get(source.url)??{url:source.url,publishers:[],statuses:[],primary:source.url===primary.url};
    if(!existing.publishers.includes(source.publisher))existing.publishers.push(source.publisher);
    const status=statusById.get(key(source))??"unknown";
    if(!existing.statuses.includes(status))existing.statuses.push(status);
    links.set(source.url,existing);
  }
  return [...links.values()];
}

/** Choose an existing listing URL, never synthesize one from the publisher.
 * Prefer the exact status source if it is a member listing, otherwise use
 * the matching publisher's listing. Only use the primary when no publisher is known. */
export function marketStatusListingLink(links:readonly PropertySourceLink[],statusPublisher?:string|null,statusSourceUrl?:string|null):PropertySourceLink|undefined{
  const publisher=statusPublisher?.trim().toLowerCase();
  return links.find(link=>link.url===statusSourceUrl&&(!publisher||link.publishers.some(p=>p.trim().toLowerCase()===publisher)))??
    (publisher?links.find(link=>link.publishers.some(p=>p.trim().toLowerCase()===publisher)):links.find(link=>link.primary));
}
