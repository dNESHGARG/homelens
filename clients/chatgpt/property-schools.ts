import type { SchoolResearchPlan } from "../../packages/application/src/nearby-schools.ts";
import { schoolDistanceMiles } from "../../packages/application/src/school-distance.ts";

const levels = ["elementary","middle","high"] as const;
const labels = {elementary:"Elementary",middle:"Middle",high:"High school"};
const norm = (v:string) => v.trim().toLowerCase().replace(/\s+/g," ");
type Level=typeof levels[number];
type Highlight={level:Level;name:string;rating:number;kind:"listing"|"nearby";qualification:string;distance:string;grades?:string};

/** Exact canonical membership only. No address matching or cross-card reuse. */
export function propertySchools(plan:SchoolResearchPlan|undefined,id:string){
  if(!plan)return null;
  const listing=plan.listingSchools.find(p=>p.propertyId===id);
  const comparison=plan.comparison?.find(p=>p.propertyId===id);
  const entries=plan.entries.filter(e=>e.propertyId===id);
  if(!listing&&!comparison&&!entries.length)return null;
  const highlights:Highlight[]=[];
  for(const level of levels){
    const listed=listing?.schools.filter(s=>s.levels.includes(level))??[];
    const rated=listed.filter(s=>s.rating!==null&&!s.ambiguousDetails&&!listed.some(other=>norm(other.name)===norm(s.name)&&other.rating!==null&&other.rating!==s.rating));
    const first=rated.find(s=>s.assignmentReported)??rated[0];
    if(first&&first.rating!==null)highlights.push({level,name:first.name,rating:first.rating,kind:"listing",
      qualification:first.assignmentReported?"Assigned (listing-reported)":"Listing-reported",distance:first.distanceMiles===null?"":first.distanceMiles+" mi (reported)",grades:first.grades});
    // Do not replace a low assigned rating with a nearby alternative. Show
    // both separately, and never turn a different scale into a /10 rating.
    if(first&&first.rating!==null&&first.rating>=plan.ratingTrigger)continue;
    const nearby=entries.flatMap(e=>e.schools).filter(s=>s.gradeLevels.includes(level));
    for(const s of nearby){
      const ratings=s.ratingObservations?.length?s.ratingObservations:s.rating?[s.rating]:[];
      const ten=ratings.filter(r=>r.scale===10);
      if(!ten.length||ten.some(r=>r.value!==ten[0]!.value)||ten[0]!.value<plan.ratingTrigger)continue;
      if(nearby.some(other=>norm(other.name)===norm(s.name)&&
        (other.ratingObservations?.length?other.ratingObservations:other.rating?[other.rating]:[]).some(r=>r.scale===10&&r.value!==ten[0]!.value)))continue;
      highlights.push({level,name:s.name,rating:ten[0]!.value,kind:"nearby",qualification:"Nearby · "+ten[0]!.provider,
        distance:schoolDistanceMiles(s.distance).toFixed(1)+" mi ("+s.distance.method.replace("-"," ")+")"});
      break;
    }
  }
  return {listing,comparison,entries,highlights};
}
function el<K extends keyof HTMLElementTagNameMap>(tag:K,cls="",text?:string):HTMLElementTagNameMap[K]{
  const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;
}
function sourceLink(source:{publisher:string;url:string}){
  const link=el("a","",source.publisher);link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";return link;
}
function sources(row:HTMLElement,items:readonly {publisher:string;url:string}[]){
  for(const source of items.filter((s,i)=>items.findIndex(x=>x.url===s.url)===i))row.append(" · ",sourceLink(source));
}

export function renderPropertySchools(plan:SchoolResearchPlan|undefined,id:string):HTMLElement|null{
  const data=propertySchools(plan,id);if(!data||!plan)return null;
  const section=el("section","card-school-section");
  section.append(el("h4","card-section-title","Schools"));
  for(const h of data.highlights){
    const row=el("div","card-school-highlight");
    const rating=el("span","card-school-rating"+(h.rating>=plan.ratingTrigger?" school-rating-strong":""),h.rating+"/10");
    const info=el("div","card-school-info");
    info.append(el("strong","",h.name),el("span","card-school-meta",[labels[h.level],h.grades?"Grades "+h.grades:"",h.qualification,h.distance].filter(Boolean).join(" · ")));
    row.append(rating,info);section.append(row);
  }
  if(!data.highlights.length)section.append(el("p","card-school-meta","No unambiguous rated school to highlight."));
  const details=el("details","card-school-details");
  details.append(el("summary","","K–12 schools & sources"));
  details.append(el("p","helper","Nearby lookup within "+plan.radiusMiles+" miles. Nearby does not establish enrollment or assignment."));
  for(const group of data.comparison?.groups??[]){
    const item=el("div","card-school-grade");
    item.append(el("strong","",labels[group.level]));
    for(const line of group.lines){const row=el("p","helper",line.text);sources(row,line.sources);item.append(row);}
    details.append(item);
  }
  if(data.listing?.schools.length){
    const all=el("details","card-school-observations");all.append(el("summary","","All listing school observations"));
    for(const school of data.listing.schools){
      const row=el("p","helper",school.name+" · "+school.levels.map(l=>labels[l]).join(", ")+(school.grades?" · Grades "+school.grades:"")+
        (school.assignmentReported?" · Assigned (reported)":"")+" · "+(school.rating===null?"Rating unknown":school.rating+"/10 (reported)")+
        (school.distanceMiles===null?"":" · "+school.distanceMiles+" mi (reported)")+(school.ambiguousDetails?" · Ambiguous details":""));
      sources(row,[school.source,...(school.ratingSource?[school.ratingSource]:[]),...(school.detailEvidence??[]).map(o=>o.source)]);all.append(row);
    }
    details.append(all);
  }
  for(const entry of data.entries){
    const all=el("details","card-school-observations");
    const status=entry.outcome==="found"?entry.schools.length+" nearby schools reported":entry.outcome==="not-found"?"No qualifying records found":entry.outcome==="distance-unavailable"?"Distance not established":"Source unavailable";
    all.append(el("summary","","Independent lookup: "+status),el("p","helper","Grade groups checked: "+entry.levels.join(", ")));
    if(entry.note)all.append(el("p","helper",entry.note));
    const absent=entry.levels.filter(l=>!entry.schools.some(s=>l==="any"||s.gradeLevels.includes(l as Level)));
    if(absent.length)all.append(el("p","helper","No findings established for: "+absent.join(", ")));
    for(const school of entry.schools){
      const item=el("div","card-school-grade"),d=school.distance;
      const ratings=school.ratingObservations?.length?school.ratingObservations:school.rating?[school.rating]:[];
      item.append(el("strong","",school.name),el("p","helper",school.gradeLevels.map(l=>labels[l]).join(", ")+" · "+
        schoolDistanceMiles(d).toFixed(1)+" mi ("+d.method.replace("-"," ")+") · "+(ratings.map(r=>r.value+"/"+r.scale+" · "+r.provider).join(" · ")||"Rating unknown")));
      for(const metric of school.academicPerformance??[])item.append(el("p","helper",metric.subject+" · "+Math.abs(metric.pointsFromProficiency)+" points "+(metric.pointsFromProficiency===0?"from":metric.pointsFromProficiency>0?"above":"below")+" proficiency · CDE "+metric.year));
      const row=el("p","helper","Sources");sources(row,[school.source,...(school.directoryObservations??[]).map(o=>o.source),...ratings.map(r=>r.source),...(school.academicPerformance??[]).map(m=>m.source),...(d.method==="source-reported"?[d.source]:[d.schoolPoint.source,d.propertyPoint.source])]);item.append(row);
      all.append(item);
    }
    details.append(all);
  }
  section.append(details);return section;
}
