import { schoolDistanceMiles } from "./school-distance.ts";
import { z } from "zod";
import { sourceSchema, type SourcedRankingInput } from "./sourced-evidence.ts";
import { sourceIdentity } from "./workspace-state.ts";

export const SCHOOL_BATCH_LIMIT=5;
export const SCHOOL_RADIUS_MILES=3;
export const SCHOOL_LOOKUP_RATING=8;
const levelSchema=z.enum(["elementary","middle","high","any"]);
type Level=z.infer<typeof levelSchema>;
const gradeLevels=z.array(z.enum(["elementary","middle","high"])).min(1).max(3).refine(a=>new Set(a).size===a.length,"Distinct grade levels required");
const text=z.string().trim().min(1).max(300);
const point=z.object({latitude:z.number().finite().min(-90).max(90),longitude:z.number().finite().min(-180).max(180),source:sourceSchema}).strict();
export const propertyPoint=z.discriminatedUnion("kind",[
  point.extend({kind:z.literal("saved-listing")}).strict(),
  point.extend({kind:z.literal("address-geocoded"),address:text,city:text,state:text,match:z.literal("exact")}).strict()
]);
const distance=z.discriminatedUnion("method",[
  z.object({method:z.literal("source-reported"),miles:z.number().finite().min(0).max(SCHOOL_RADIUS_MILES),source:sourceSchema,description:text}).strict(),
  z.object({method:z.literal("straight-line"),propertyPoint,schoolPoint:point}).strict()
]);
export const schoolRatingSchema=z.object({value:z.number().finite().min(0),scale:z.number().finite().positive().max(100),provider:text,source:sourceSchema}).strict().refine(r=>r.value<=r.scale,"Rating exceeds scale");
export const schoolAcademicMetricSchema=z.object({subject:z.enum(["ELA","Math"]),year:z.literal(2026),pointsFromProficiency:z.number().finite(),source:sourceSchema}).strict();
export const schoolDirectoryObservationSchema=z.object({name:text,address:text,gradeLevels,source:sourceSchema,
  identity:z.object({namespace:text,id:text}).strict().optional(),point:z.object({latitude:z.number().finite().min(-90).max(90),longitude:z.number().finite().min(-180).max(180)}).strict()}).strict();
const school=z.object({name:text,address:text,gradeLevels,source:sourceSchema,
  academicPerformance:z.array(schoolAcademicMetricSchema).max(8).optional(),
  rating:schoolRatingSchema.nullable(),
  ratingObservations:z.array(schoolRatingSchema).max(12).optional(),
  directoryObservations:z.array(schoolDirectoryObservationSchema).max(4).optional(),
  distance}).strict();
const result=z.object({propertyId:text,outcome:z.enum(["found","not-found","source-inaccessible","distance-unavailable"]),
  schools:z.array(school).max(10),note:text.optional(),checkedAt:z.string().datetime()}).strict().refine(r=>
    r.outcome==="found"?r.schools.length>0:r.schools.length===0,"Found requires schools; other outcomes require an empty list");
export const schoolResearchOperation=z.object({type:z.literal("record-nearby-school-research"),
  mode:z.enum(["automatic","requested"]),retentionAuthorized:z.literal(true),results:z.array(result).min(1).max(SCHOOL_BATCH_LIMIT)}).strict();
export type SchoolResearchOperation=z.infer<typeof schoolResearchOperation>;
type Result=z.infer<typeof result>;
export type SchoolResearchEntry=Result & {address:string;propertyRecordIds:string[];levels:Level[];mode:SchoolResearchOperation["mode"];origin?:"caller"|"server"};
type Observation=NonNullable<SourcedRankingInput["properties"][number]["dossier"]>["claims"][number];
type Row={id:string;section:string;address:string;city:string;state:string;eligibility:string;marketStatus:string;sourceRecords:{source:{publisher:string;recordId:string}}[]};
const norm=(v:string)=>v.trim().toLowerCase().replace(/\s+/g," ");
const label=(v:string)=>v.toLowerCase().replace(/[^a-z]/g,"");
function requestedLevels(criteria:SourcedRankingInput["criteria"]):Level[]{
  const terms=criteria.filter(c=>c.importance!=="open"&&/\bschools?\b/i.test(c.userText+" "+c.target))
    .map(c=>c.userText+" "+c.target).join(" ");
  if(!terms)return [];
  const levels:Level[]=[];
  if(/\b(elementary|primary|kindergarten)\b/i.test(terms))levels.push("elementary");
  if(/\b(middle|junior high)\b/i.test(terms))levels.push("middle");
  if(/\b(high school|secondary)\b/i.test(terms.replace(/junior high/g,"")))levels.push("high");
  return levels.length?levels:["any"];
}
function triggerRating(criteria:SourcedRankingInput["criteria"]){
  const schoolText=criteria.filter(c=>c.importance!=="open"&&/\bschools?\b/i.test(c.userText+" "+c.target)).map(c=>c.userText+" "+c.target).join(" ");
  const explicit=[...schoolText.matchAll(/\b(10|[0-9](?:\.\d+)?)\s*(?:\/\s*10|\+\s*(?:rating|rated))/gi)].map(m=>Number(m[1]));
  return Math.max(SCHOOL_LOOKUP_RATING,...explicit);
}
const nameLabels=new Set(["assignedelementaryschool","assignedmiddleschool","assignedhighschool","assignedschool","elementaryschool","middleschool","highschool","nearbyschool","nearbyelementary","nearbyelementaryschool","schoolname","schoolassignment"]);
const ratingLabels=new Set(["schoolrating","greatschoolsrating","greatschools","elementaryschoolrating","middleschoolrating","highschoolrating"]);
// Skip only for unambiguous school-bearing snapshots with explicitly school-labelled
// ratings. Generic Rating, multiple schools, conflicting or historical facts do not count.
function hasGoodSchool(claims:readonly Observation[],levels:Level[],threshold:number){
  const snapshots=new Map<string,Observation[]>();
  for(const o of claims){
    const key=JSON.stringify([o.source.publisher,o.source.recordId,o.source.url,o.source.observedAt]);
    snapshots.set(key,[...(snapshots.get(key)??[]),o]);
  }
  const high=new Set<Level>();
  for(const obs of snapshots.values()){
    const names=obs.filter(o=>nameLabels.has(label(o.label)));
    if(names.length!==1||names[0]!.qualifier!=="reported"||typeof names[0]!.value!=="string")continue;
    const name=names[0]!;
    const combined=name.label+" "+String(name.value);
    const level:Level=/elementary|primary/i.test(combined)?"elementary":/middle|junior high/i.test(combined)?"middle":/high school|highschool/i.test(combined)?"high":"any";
    const ratings=obs.filter(o=>ratingLabels.has(label(o.label)));
    // A single combined school observation can explicitly include its own
    // 10-point rating (e.g. "Name, K-5, 8/10, 0.4 mi").
    if(!ratings.length){
      const combinedRating=String(name.value).match(/(?:^|[,;]\s*)(10|[0-9](?:\.\d+)?)\s*\/\s*10(?:\s*[,;]|$)/);
      if(combinedRating&&Number(combinedRating[1])>=threshold){high.add(level);high.add("any");}
      continue;
    }
    if(ratings.some(o=>{
      const explicitLevel=/elementary/.test(label(o.label))?"elementary":/middle/.test(label(o.label))?"middle":/highschool/.test(label(o.label))?"high":null;
      const match=/^(10|[0-9](?:\.\d+)?)\s*\/\s*10$/.exec(String(o.value).trim());
      return o.qualifier!=="reported"||!match||Number(match[1])<threshold||(explicitLevel&&level!==explicitLevel);
    }))continue;
    high.add(level);high.add("any");
  }
  // Conflicting school observations from another snapshot should not suppress research.
  if(claims.some(o=>(ratingLabels.has(label(o.label))||nameLabels.has(label(o.label)))&&o.qualifier==="conflicting"))return false;
  return levels.every(l=>high.has(l));
}
const eligibleSections=new Set(["top","recommended-details","closer-look","unverified"]);
function overlaps(a:readonly string[],b:readonly string[]){return a.some(id=>b.includes(id));}
function covers(checked:readonly Level[],requested:readonly Level[]){return requested.every(l=>checked.includes(l));}
type Task={propertyPoint?:z.infer<typeof propertyPoint>;coordinateConflict?:boolean;propertyId:string;address:string;streetAddress:string;city:string;state:string;propertyRecordIds:string[];levels:Level[]};
export function buildSchoolResearchPlan(rows:readonly Row[],input:SourcedRankingInput,entries:readonly SchoolResearchEntry[],revision:number){
  const levels=requestedLevels(input.criteria),threshold=triggerRating(input.criteria);
  const byId=new Map(input.properties.map(p=>[sourceIdentity(p.source),p]));
  const seen=new Set<string>();
  const candidates=levels.length?rows.flatMap(row=>{
    if(!eligibleSections.has(row.section)||!["eligible","needs-verification"].includes(row.eligibility)||!["sale-reported","rental-reported"].includes(row.marketStatus))return [];
    const address=[row.address,row.city,row.state].filter(Boolean).join(", ");
    const identity=norm(address);
    if(seen.has(identity))return [];
    seen.add(identity);
    const ids=row.sourceRecords.map(r=>sourceIdentity(r.source));
    const points=ids.flatMap(id=>{const item=byId.get(id),point=item?.dossier?.coordinates;
      return item&&point&&sourceIdentity(point.source)===sourceIdentity(item.source)&&point.source.url===item.source.url?[point]:[];});
    const coordinateConflict=points.length>1&&points.some(p=>p.latitude!==points[0]!.latitude||p.longitude!==points[0]!.longitude);
    const task:Task={...(coordinateConflict?{coordinateConflict:true}:points[0]?{propertyPoint:{kind:"saved-listing" as const,...points[0]}}:{}),propertyId:row.id,address,streetAddress:row.address,city:row.city,state:row.state,propertyRecordIds:ids,levels};
    const claims=ids.flatMap(id=>byId.get(id)?.dossier?.claims??[]);
    return [{...task,section:row.section,skipReason:hasGoodSchool(claims,levels,threshold)?"relevant reported rating meets research trigger":
      entries.some(e=>overlaps(e.propertyRecordIds,ids)&&covers(e.levels,levels))?"already investigated":null}];
  }):[];
  const top=candidates.filter(p=>p.section!=="unverified").slice(0,SCHOOL_BATCH_LIMIT);
  const outstanding=candidates.filter(p=>!p.skipReason);
  return {radiusMiles:SCHOOL_RADIUS_MILES,batchLimit:SCHOOL_BATCH_LIMIT,ratingTrigger:threshold,levels,
    automatic:revision===1?top.filter(p=>!p.skipReason):[],requested:outstanding.slice(0,SCHOOL_BATCH_LIMIT),
    remaining:outstanding.length,skipped:top.filter(p=>!!p.skipReason),entries:[...entries],
    provenance:"source-attributed research; nearby does not imply school assignment or enrollment" as const};
}
export type SchoolResearchPlan=ReturnType<typeof buildSchoolResearchPlan>;
export function applySchoolResearch(plan:SchoolResearchPlan,op:SchoolResearchOperation,input:SourcedRankingInput,origin:"caller"|"server"="caller"):SchoolResearchEntry[]{
  const allowed=op.mode==="automatic"?plan.automatic:plan.requested;
  const ids=op.results.map(r=>r.propertyId);
  if(new Set(ids).size!==ids.length||ids.some(id=>!allowed.some(t=>t.propertyId===id))||
    op.mode==="automatic"&&ids.length!==allowed.length)
    throw new Error("SCHOOL_RESEARCH_SCOPE: use only the current bounded plan; automatic results must cover each selected task.");
  const additions=op.results.map(r=>{
    const task=allowed.find(t=>t.propertyId===r.propertyId)!;
    const seen=new Set<string>();
    for(const s of r.schools){
      const key=norm(s.name+" "+s.address);
      if(seen.has(key))throw new Error("SCHOOL_RESEARCH_SCOPE: duplicate school in one property result.");
      seen.add(key);
      if(!task.levels.includes("any")&&!s.gradeLevels.some(l=>task.levels.includes(l)))throw new Error("SCHOOL_RESEARCH_SCOPE: school grade level is outside requested scope.");
      if(schoolDistanceMiles(s.distance)>SCHOOL_RADIUS_MILES)throw new Error("SCHOOL_RESEARCH_SCOPE: school outside three-mile radius.");
      if(s.directoryObservations?.length){
        if(s.distance.method!=="straight-line")throw new Error("SCHOOL_RESEARCH_SCOPE: directory observations require address-level distance.");
        const property=s.distance.propertyPoint;
        if(s.directoryObservations.some(o=>norm(o.name)!==norm(s.name)||norm(o.address)!==norm(s.address)||
          schoolDistanceMiles({method:"straight-line",propertyPoint:property,schoolPoint:o.point})>SCHOOL_RADIUS_MILES))
          throw new Error("SCHOOL_RESEARCH_SCOPE: directory observations must describe the same school address within the radius.");
      }
      if(s.distance.method==="straight-line"){
        const point=s.distance.propertyPoint;
        const members=input.properties.filter(p=>task.propertyRecordIds.includes(sourceIdentity(p.source)));
        if(point.kind==="address-geocoded"){
          if(norm(point.address)!==norm(task.streetAddress)||norm(point.city)!==norm(task.city)||norm(point.state)!==norm(task.state))
            throw new Error("SCHOOL_RESEARCH_SCOPE: geocoding must match the exact planned property address.");
          // Prefer existing exact attributed listing coordinates, if available.
          if(members.some(p=>p.dossier?.coordinates))throw new Error("SCHOOL_RESEARCH_SCOPE: use the already saved listing coordinates instead.");
        }else{
          const saved=members.find(p=>sourceIdentity(p.source)===sourceIdentity(point.source));
          const known=saved?.dossier?.coordinates;
          if(!saved||saved.source.url!==point.source.url||!known||known.latitude!==point.latitude||known.longitude!==point.longitude||known.source.observedAt!==point.source.observedAt)
            throw new Error("SCHOOL_RESEARCH_SCOPE: saved-listing calculation requires exact saved property coordinates.");
        }
      }
    }
    return {...r,address:task.address,propertyRecordIds:task.propertyRecordIds,levels:task.levels,mode:op.mode,origin};
  });
  return [...plan.entries,...additions];
}
export function schoolResearchSummary(plan:SchoolResearchPlan,maxSchools=Infinity,maxEntries=Infinity){
  const lines=["Nearby school research (within "+plan.radiusMiles+" miles of the reported address; enrollment not established).",
    plan.entries.length+" saved property research outcomes; "+plan.remaining+" candidates not yet investigated."];
  for(const t of plan.skipped)if(t.skipReason!=="already investigated")lines.push(t.address+" — lookup skipped: "+t.skipReason+".");
  for(const e of plan.entries.slice(-maxEntries)){
    lines.push(e.address+" — "+(e.origin==="server"?"Server lookup: ":"")+(e.outcome==="found"?"Nearby schools reported":e.outcome==="not-found"?"No qualifying sources found; not proof none exist":e.outcome==="distance-unavailable"?"Address-level distance not established":"Source unavailable")+(e.note?"; "+e.note:"")+"; checked "+e.checkedAt);
    for(const s of e.schools.slice(0,maxSchools))lines.push("- "+s.name+" ("+s.gradeLevels.join(", ")+"), "+((s.ratingObservations?.length?s.ratingObservations:s.rating?[s.rating]:[]).map(r=>r.value+"/"+r.scale+" ("+r.provider+", "+r.source.url+")").join(", ")||"rating unknown")+
      (s.academicPerformance?.length?"; "+s.academicPerformance.map(m=>m.subject+" "+m.pointsFromProficiency+" points from proficiency ("+m.year+" CDE, "+m.source.url+")").join(", "):"")+
      "; "+schoolDistanceMiles(s.distance).toFixed(1)+" mi ("+s.distance.method.replace("-"," ")+"); school source: "+s.source.url+(s.directoryObservations?.length?"; directory observations: "+s.directoryObservations.map(o=>o.name+", "+o.address+" ("+o.gradeLevels.join(", ")+", "+o.point.latitude+", "+o.point.longitude+", "+o.source.publisher+", "+o.source.url+")").join("; "):"")+"; distance source: "+(s.distance.method==="source-reported"?s.distance.source.url+" — "+s.distance.description:s.distance.schoolPoint.source.url+"; property point ("+s.distance.propertyPoint.kind+"): "+s.distance.propertyPoint.source.url));
  }
  if(plan.entries.length>maxEntries||plan.entries.some(e=>e.schools.length>maxSchools))lines.push("See the exact saved comparison for every school research outcome and source.");
  return lines.join("\n");
}
