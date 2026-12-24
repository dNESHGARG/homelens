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

/** Status evidence may link somewhere other than a saved listing. Expose it
 * separately, without promoting evidence pages to actionable listings. */
export function additionalStatusSourceLinks(links:readonly PropertySourceLink[],reports:readonly {source:{publisher:string;url:string};value:string|number|boolean;qualifier:string}[]):PropertySourceLink[]{
  const existing=new Set(links.map(link=>link.url));
  const sources=new Map<string,PropertySourceLink>();
  for(const report of reports){
    const {publisher,url}=report.source;
    if(existing.has(url))continue;
    try{const parsed=new URL(url);if(parsed.protocol!=="https:"||parsed.username||parsed.password)continue;}catch{continue;}
    const item=sources.get(url)??{url,publishers:[],statuses:[],primary:false};
    if(!item.publishers.includes(publisher))item.publishers.push(publisher);
    const status=(report.qualifier==="conflicting"?"Conflicting report: ":"Reported: ")+String(report.value);
    if(!item.statuses.includes(status))item.statuses.push(status);
    sources.set(url,item);
  }
  return [...sources.values()];
}
