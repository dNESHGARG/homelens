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
const nameLabels=new Set(["school","schools","assignedelementaryschool","assignedmiddleschool","assignedhighschool","assignedschool","elementaryschool","middleschool","highschool","nearbyschool","nearbyelementary","nearbyelementaryschool","schoolname","schoolassignment"]);
const ratingLabels=new Set(["schoolrating","greatschoolsrating","greatschools","elementaryschoolrating","middleschoolrating","highschoolrating"]);
/** School evidence stays source-linked; never associate a free-standing rating
 * with one of several school names. Combined rows carry their own rating. */
const ALL_LEVELS=["elementary","middle","high"] as const;
type SchoolLevel=typeof ALL_LEVELS[number];
const detailLabels=new Set(["schoolassignmentanddistance","schooldistance","elementaryschooldistance","middleschooldistance","highschooldistance","schoolmiles","schooldistanceinmiles","schoolgrades","elementaryschoolgrades","middleschoolgrades","highschoolgrades","gradelevels"]);
function gradeSpan(value:string){
  const match=value.match(/(?:\bGrades?\s*:\s*|[,;]\s*|\b(?:Public|Private|Charter)\s+|\(\s*|^)(PK|TK|KG|K|0?[1-9]|1[0-2])\s*[-–]\s*(KG|K|0?[1-9]|1[0-2])(?=$|[\s,;•)])/i);
  if(!match)return null;
  const number=(v:string)=>/^(PK|TK)$/i.test(v)?-1:/^K(G)?$/i.test(v)?0:Number(v);
  const a=number(match[1]!),b=number(match[2]!);
  return a<=b?{grades:match[1]!.toUpperCase()+"–"+match[2]!.toUpperCase(),levels:ALL_LEVELS.filter((_,i)=>a<=[5,8,12][i]!&&b>=[0,6,9][i]!)}:null;
}
function schoolLevels(labelText:string,value:string):SchoolLevel[]{
  const term=labelText+" "+label(labelText)+" "+value;
  if(/elementary|primary/i.test(term))return ["elementary"];
  if(/middle|junior high/i.test(term))return ["middle"];
  if(/high\s*school|secondary/i.test(term))return ["high"];
  return [];
}
type ListingSchool={name:string,levels:SchoolLevel[],grades?:string,rating:number|null,distanceMiles:number|null,reportedText:string,source:Observation["source"],ratingSource?:Observation["source"],ratingLabel?:string,assignmentReported?:boolean,ambiguousDetails?:boolean,detailEvidence?:Observation[]};
/** Explicit delimiter-separated school rows are one source observation,
 * not an arbitrary prose match. Reject ambiguous or multi-school records.
 * A missing rating stays unknown rather than inventing a score. */
function bulletSchoolEvidence(entry:Observation,value:string):ListingSchool|null{
  const [name,...fields]=value.split("•").map(v=>v.trim());
  if(!name||!fields.length||fields.some(v=>!v))return null;
  const grades=fields.filter(f=>/^(?:(?:Public|Private|Charter)\s+|Grades?\s*:\s*)?(?:PK|TK|KG|K|0?[1-9]|1[0-2])\s*[-–]\s*(?:KG|K|0?[1-9]|1[0-2])$/i.test(f));
  const ratings=fields.filter(f=>/^(?:10|[0-9](?:\.\d+)?)\s*\/\s*10$/.test(f));
  const distances=fields.filter(f=>/^\d+(?:\.\d+)?\s*(?:mi|miles)$/i.test(f));
  const assignments=fields.filter(f=>/^(?:Assigned|Nearby)$/i.test(f));
  if(grades.length!==1||ratings.length>1||distances.length>1||assignments.length>1||
    grades.length+ratings.length+distances.length+assignments.length!==fields.length)return null;
  const span=gradeSpan(grades[0]!);
  if(!span?.levels.length)return null;
  const named=schoolLevels(entry.label,name);
  if(named.length&&!named.some(l=>span.levels.includes(l)))return null;
  // An explicitly elementary K–6 school is not a substitute for a middle
  // school covering grades 6–8. K–8 schools can cover both groups.
  const levels=named.includes("elementary")&&/^(?:PK|TK|KG|K)–0?6$/.test(span.grades)?["elementary" as const]:span.levels;
  const rating=ratings.length?Number(ratings[0]!.split("/")[0]):null;
  const distanceMiles=distances.length?Number.parseFloat(distances[0]!):null;
  return {name,levels,grades:span.grades,rating,distanceMiles,reportedText:value,source:entry.source,
    ...(rating!==null?{ratingSource:entry.source,ratingLabel:"Listing-reported rating"}:{}),
    ...(/^assigned/.test(label(entry.label))||assignments.some(f=>/^assigned$/i.test(f))?{assignmentReported:true}:{})};
}
/** A bounded compact listing format: each school must carry its own
 * explicit level, rating and miles. Reject the entire row on ambiguity. */
function compactSchoolEvidence(entry:Observation,value:string):ListingSchool[]{
  const parts=value.split(/(?<=\b(?:mi|miles))\s+(?:and|;)\s*/i);
  if(parts.length>8)return [];
  const schools:ListingSchool[]=[];
  for(const part of parts){
    const m=/^(?:(Assigned|Nearby)\s+)?([\p{L}\p{N}][\p{L}\p{N} .'’&-]{0,120}?\b(?:Elementary(?: School)?|Primary(?: School)?|Middle(?: School)?|Junior High(?: School)?|High School))\s+(10|[0-9](?:\.\d+)?)\s*\/\s*10\s+(\d+(?:\.\d+)?)\s*(?:mi|miles)$/iu.exec(part.trim());
    if(!m)return [];
    const name=m[2]!,levels=schoolLevels("",name),rating=Number(m[3]),distanceMiles=Number(m[4]);
    if(!levels.length||!Number.isFinite(distanceMiles)||
      /\b(?:Elementary|Primary|Middle|Junior High|High School)(?: School)?\s+(?:and|or)\s+/i.test(name))return [];
    schools.push({name,levels,rating,distanceMiles,reportedText:value,source:entry.source,ratingSource:entry.source,ratingLabel:"Listing-reported rating",...(/^assigned$/i.test(m[1]??"")?{assignmentReported:true}:{})});
  }
  return schools;
}
function listingSchoolEvidence(claims:readonly Observation[]):ListingSchool[]{
  const snapshots=new Map<string,Observation[]>();
  for(const o of claims){
    const key=JSON.stringify([o.source.publisher,o.source.recordId,o.source.url,o.source.observedAt]);
    snapshots.set(key,[...(snapshots.get(key)??[]),o]);
  }
  const evidence:ListingSchool[]=[];
  for(const obs of snapshots.values()){
    const names=obs.filter(o=>nameLabels.has(label(o.label)));
    const ratingRows=obs.filter(o=>ratingLabels.has(label(o.label)));
    for(const entry of names){
      if(entry.qualifier!=="reported"||typeof entry.value!=="string")continue;
      const value=entry.value.trim();
      if(value.includes("•")){
        const school=bulletSchoolEvidence(entry,value);
        if(school)evidence.push(school);
        continue;
      }
      // A generic School label can be free-form. Without an explicit
      // delimited structure, preserve it as context; do not link details.
      if(["school","schools"].includes(label(entry.label))){
        evidence.push(...compactSchoolEvidence(entry,value));
        continue;
      }
      const namedLevels=schoolLevels(entry.label,value);
      // Only associate a separate school detail with a unique name in the
      // identical source snapshot. Conflicting/ambiguous rows stay raw.
      const details=names.length===1?obs.filter(o=>detailLabels.has(label(o.label))):[];
      const usable=details.every(o=>o.qualifier==="reported")?details.filter(o=>{
        const explicit=schoolLevels(o.label,"");
        return !explicit.length||explicit.some(l=>namedLevels.includes(l));
      }):[];
      const embeddedGrade=gradeSpan(value);
      const spans=[embeddedGrade,...usable.filter(o=>/grade|assignmentanddistance/.test(label(o.label))).map(o=>gradeSpan(String(o.value)))].filter(x=>x!==null);
      const span=spans.length&&spans.every(x=>x.grades===spans[0]!.grades)&&(!namedLevels.length||namedLevels.some(l=>spans[0]!.levels.includes(l)))?spans[0]:null;
      const levels=span?.levels??namedLevels;
      const embedded=[...value.matchAll(/(?:^|[\s,;])(10|[0-9](?:\.\d+)?)\s*\/\s*10(?=$|[\s,;])/g)];
      let rating:number|null=null,ratingSource:Observation["source"]|undefined,ratingLabel:string|undefined;
      const explicitRating=embedded.length===1&&embedded[0]!.index!>0?embedded[0]:undefined;
      if(explicitRating){rating=Number(explicitRating[1]);ratingSource=entry.source;ratingLabel="Listing-reported rating";}
      else if(embedded.length===0&&names.length===1&&ratingRows.length){
        const matches=ratingRows.map(o=>{
          const level=/elementary/.test(label(o.label))?"elementary":/middle/.test(label(o.label))?"middle":/highschool/.test(label(o.label))?"high":null;
          return o.qualifier==="reported"&&(!level||levels.includes(level))?/^(10|[0-9](?:\.\d+)?)\s*\/\s*10$/.exec(String(o.value).trim()):null;
        });
        if(matches.every(m=>m&&m[1]===matches[0]?.[1])){rating=Number(matches[0]![1]);ratingSource=ratingRows[0]!.source;ratingLabel=ratingRows[0]!.label;}
      }
      const name=(explicitRating?value.slice(0,explicitRating.index).split(",")[0]!:value).trim();
      const miles=value.match(/(?:\bDistance:\s*|[,;]\s*)(\d+(?:\.\d+)?)\s*(?:mi|miles)\b/i);
      const distanceRows=usable.filter(o=>/distance|miles/.test(label(o.label)));
      const reportedMiles=distanceRows.map(o=>{
        const v=String(o.value).trim();
        // Explicit miles suffix or the explicit school-miles label; not an
        // unlabeled number or a route estimate in a free-text description.
        const m=/^(\d+(?:\.\d+)?)\s*(?:mi|miles)$/i.exec(v)??/•\s*(\d+(?:\.\d+)?)\s*(?:mi|miles)$/i.exec(v);
        return m?Number(m[1]):label(o.label)==="schoolmiles"&&/^\d+(?:\.\d+)?$/.test(v)?Number(v):null;
      });
      const distances=[...(miles?[Number(miles[1])]:[]),...reportedMiles];
      const distanceMiles=distances.length&&distances[0]!==null&&distances.every(d=>d===distances[0])?distances[0]!:null;
      if(!name||!levels.length)continue;
      evidence.push({name,levels,...(span?{grades:span.grades}:{}),rating,distanceMiles,reportedText:value,source:entry.source,...(ratingSource?{ratingSource,ratingLabel}:{}),...(usable.length?{detailEvidence:usable}:{}),...(/^assigned/.test(label(entry.label))||usable.some(o=>label(o.label)==="schoolassignmentanddistance"&&/•\s*Assigned\s*•/i.test(String(o.value)))?{assignmentReported:true}:{}),...(spans.length&&!span||distances.filter(d=>d!==null).length>1&&distanceMiles===null?{ambiguousDetails:true}:{})});
    }
  }
  return evidence;
}
function coveredLevels(claims:readonly Observation[],evidence:readonly ListingSchool[],threshold:number,focus:readonly Level[]):SchoolLevel[]{
  // A conflicting source observation must not suppress investigation.
  if(claims.some(o=>(ratingLabels.has(label(o.label))||nameLabels.has(label(o.label))||detailLabels.has(label(o.label)))&&o.qualifier==="conflicting"))return [];
  return ALL_LEVELS.filter(level=>evidence.some(e=>e.levels.includes(level)&&!e.ambiguousDetails&&e.rating!==null&&e.rating>=(focus.includes("any")||focus.includes(level)?threshold:SCHOOL_LOOKUP_RATING)&&
    (e.distanceMiles===null||e.distanceMiles<=SCHOOL_RADIUS_MILES)&&
    !evidence.some(other=>norm(other.name)===norm(e.name)&&other.levels.includes(level)&&other.rating!==null&&other.rating!==e.rating)));
}
const eligibleSections=new Set(["top","recommended-details","closer-look","unverified"]);
function overlaps(a:readonly string[],b:readonly string[]){return a.some(id=>b.includes(id));}
type Task={propertyPoint?:z.infer<typeof propertyPoint>;coordinateConflict?:boolean;propertyId:string;address:string;streetAddress:string;city:string;state:string;propertyRecordIds:string[];levels:Level[]};
export function buildSchoolResearchPlan(rows:readonly Row[],input:SourcedRankingInput,entries:readonly SchoolResearchEntry[],revision:number){
  const focusLevels=requestedLevels(input.criteria),threshold=triggerRating(input.criteria);
  const levels:Level[]=focusLevels.length?[...ALL_LEVELS]:[];
  const byId=new Map(input.properties.map(p=>[sourceIdentity(p.source),p]));
  const candidates=rows.flatMap(row=>{
    const batchEligible=eligibleSections.has(row.section)&&["eligible","needs-verification"].includes(row.eligibility)&&["sale-reported","rental-reported"].includes(row.marketStatus);
    if(!row.address.trim()||!row.city.trim()||!row.state.trim())return [];
    const address=[row.address,row.city,row.state].filter(Boolean).join(", ");
    const ids=row.sourceRecords.map(r=>sourceIdentity(r.source));
    const points=ids.flatMap(id=>{const item=byId.get(id),point=item?.dossier?.coordinates;
      return item&&point&&sourceIdentity(point.source)===sourceIdentity(item.source)&&point.source.url===item.source.url?[point]:[];});
    const coordinateConflict=points.length>1&&points.some(p=>p.latitude!==points[0]!.latitude||p.longitude!==points[0]!.longitude);
    const task:Task={...(coordinateConflict?{coordinateConflict:true}:points[0]?{propertyPoint:{kind:"saved-listing" as const,...points[0]}}:{}),propertyId:row.id,address,streetAddress:row.address,city:row.city,state:row.state,propertyRecordIds:ids,levels:[...ALL_LEVELS]};
    const claims=ids.flatMap(id=>byId.get(id)?.dossier?.claims??[]);
    const reportedSchools=listingSchoolEvidence(claims);
    const covered=coveredLevels(claims,reportedSchools,threshold,focusLevels);
    const missing=task.levels.filter(l=>!covered.includes(l as SchoolLevel)&&!entries.some(e=>overlaps(e.propertyRecordIds,ids)&&(e.levels.includes("any")||e.levels.includes(l))));
    // An explicit retry is separate from the bulk queue. A failed lookup does
    // not establish absence; allow one additional targeted attempt per grade.
    const retry=task.levels.filter(l=>{
      if(covered.includes(l as SchoolLevel))return false;
      const attempts=entries.filter(e=>overlaps(e.propertyRecordIds,ids)&&(e.levels.includes("any")||e.levels.includes(l)));
      return attempts.length===1&&["distance-unavailable","source-inaccessible"].includes(attempts[0]!.outcome);
    });
    // Focus first, then complementary age groups; never change user criteria.
    missing.sort((a,b)=>Number(focusLevels.includes(b))-Number(focusLevels.includes(a)));
    return [{...task,levels:missing,retryLevels:retry,batchEligible,reportedSchools,coveredLevels:covered,section:row.section,
      skipReason:missing.length?null:covered.length===ALL_LEVELS.length?"relevant reported rating meets research trigger":"already investigated"}];
  });
  const seen=new Set<string>();
  const batchCandidates=candidates.filter(p=>{
    if(!p.batchEligible||seen.has(norm(p.address)))return false;
    seen.add(norm(p.address));return true;
  });
  const top=batchCandidates.filter(p=>p.section!=="unverified").slice(0,SCHOOL_BATCH_LIMIT);
  const outstanding=batchCandidates.filter(p=>!p.skipReason);
  const individual=candidates.flatMap(p=>{
    const levels=p.levels.length?p.levels:p.retryLevels;
    return levels.length?[{...p,levels,retryLevels:p.levels.length?[]:p.retryLevels}]:[];
  });
  const plan={radiusMiles:SCHOOL_RADIUS_MILES,batchLimit:SCHOOL_BATCH_LIMIT,ratingTrigger:threshold,levels,focusLevels,
    listingSchools:candidates.map(c=>({propertyId:c.propertyId,address:c.address,schools:c.reportedSchools,coveredLevels:c.coveredLevels,remainingLevels:c.levels})),
    automatic:focusLevels.length&&revision===1?top.filter(p=>!p.skipReason):[],requested:focusLevels.length?outstanding.slice(0,SCHOOL_BATCH_LIMIT):[],
    remaining:focusLevels.length?outstanding.length:0,onDemand:outstanding,individual,skipped:focusLevels.length?top.filter(p=>!!p.skipReason):[],entries:[...entries],
    provenance:"source-attributed research; nearby does not imply school assignment or enrollment" as const};
  return {...plan,comparison:buildSchoolComparison(plan)};
}
export type SchoolResearchPlan=ReturnType<typeof buildSchoolResearchPlan>;
type ComparisonInput={listingSchools:{propertyId:string;address:string;schools:ListingSchool[];coveredLevels:SchoolLevel[];remainingLevels:Level[]}[];entries:readonly SchoolResearchEntry[]};
type ComparisonLine={text:string;sources:Observation["source"][]};
function comparisonSources(sources:Observation["source"][]){
  return sources.filter((s,i)=>sources.findIndex(x=>x.url===s.url)===i);
}
/** The same compact, source-linked projection feeds every output surface.
 * Selection is display-only: first retained listed school, first provider-ranked
 * independent finding per grade, with counts and all evidence in details. */
function buildSchoolComparison(plan:ComparisonInput){
  const rows=[...plan.listingSchools];
  for(const e of plan.entries)if(!rows.some(r=>r.propertyId===e.propertyId))rows.push({propertyId:e.propertyId,address:e.address,schools:[],coveredLevels:[],remainingLevels:[]});
  // Keep the latest investigated batch visible in bounded conversational text.
  const latest=plan.entries.slice(-SCHOOL_BATCH_LIMIT);
  const ordered=[...rows.filter(r=>latest.some(e=>e.propertyId===r.propertyId)),...rows.filter(r=>!latest.some(e=>e.propertyId===r.propertyId))];
  return ordered.map(row=>({propertyId:row.propertyId,address:row.address,groups:ALL_LEVELS.map(level=>{
    const listed=row.schools.filter(s=>s.levels.includes(level));
    const checked=plan.entries.filter(e=>e.propertyId===row.propertyId&&(e.levels.includes(level)||e.levels.includes("any")));
    const findings=plan.entries.filter(e=>e.propertyId===row.propertyId).flatMap(e=>e.schools.filter(s=>s.gradeLevels.includes(level)));
    const lines:ComparisonLine[]=[];
    const l=listed[0];
    if(l){
      const conflicting=listed.some(s=>norm(s.name)===norm(l.name)&&s.rating!==null&&l.rating!==null&&s.rating!==l.rating);
      lines.push({text:"Listing: "+l.name+" · "+(l.assignmentReported?"Assigned (reported) · ":"")+(l.grades?"Grades "+l.grades+" · ":"")+(conflicting?"Conflicting ratings":l.rating===null?"Rating unknown":l.rating+"/10"+(/greatschools/i.test(l.ratingLabel??"")?" (GreatSchools)":""))+" · "+(l.distanceMiles===null?"Distance unknown":l.distanceMiles+" mi (reported)")+(l.ambiguousDetails?" · Conflicting or ambiguous grade/distance details":"")+(listed.length>1?" · "+(listed.length-1)+" more listing observations":""),sources:comparisonSources([l.source,...(l.ratingSource?[l.ratingSource]:[]),...(l.detailEvidence??[]).map(o=>o.source)])});
    }else lines.push({text:"No listing-reported school",sources:[]});
    const s=findings[0];
    if(s){
      const ratings=s.ratingObservations?.length?s.ratingObservations:s.rating?[s.rating]:[];
      const d=s.distance;
      const metrics=(s.academicPerformance??[]).map(m=>m.subject+" "+Math.abs(m.pointsFromProficiency)+" pts "+(m.pointsFromProficiency===0?"from":m.pointsFromProficiency>0?"above":"below")+" proficiency (CDE "+m.year+")");
      lines.push({text:"Nearby: "+s.name+" · "+schoolDistanceMiles(d).toFixed(1)+" mi ("+d.method.replace("-"," ")+") · "+(ratings.map(r=>r.value+"/"+r.scale+" ("+r.provider+")").join("; ")||"Rating unknown")+(metrics.length?" · "+metrics.join("; "):"")+(findings.length>1?" · "+(findings.length-1)+" more findings":""),sources:comparisonSources([s.source,...ratings.map(r=>r.source),...(s.academicPerformance??[]).map(m=>m.source),...(d.method==="source-reported"?[d.source]:[d.schoolPoint.source,d.propertyPoint.source])])});
    }else{
      const outcome=checked.at(-1)?.outcome;
      lines.push({text:outcome==="distance-unavailable"?"Nearby lookup: address-level distance unavailable":outcome==="source-inaccessible"?"Nearby lookup: source unavailable":outcome?"Nearby lookup: no findings established for this grade":row.coveredLevels.includes(level)?"Nearby lookup not needed (listed rating meets trigger)":"Nearby lookup not yet performed",sources:[]});
    }
    return {level,lines};
  })}));
}
export function schoolComparisonMarkdown(plan:SchoolResearchPlan,maxRows=Infinity){
  const cell=(v:string)=>v.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll("|","\\|").replace(/[\r\n\t]/g," ");
  if(!plan.comparison.length)return "";
  const rows=plan.comparison.slice(0,maxRows);
  return ["## School comparison (K–12)","Listing-reported and independent nearby schools are separate observations. Nearby lookup radius: "+plan.radiusMiles+" mi; enrollment not established. All school sources and additional findings are in the full report.","| Property | Elementary | Middle | High |","| --- | --- | --- | --- |",...rows.map(r=>"| "+[cell(r.address),...r.groups.map(g=>g.lines.map(l=>cell(l.text)).join("; "))].join(" | ")+" |"),...(rows.length<plan.comparison.length?["Showing "+rows.length+" of "+plan.comparison.length+" properties; see the complete comparison."]:[])].join("\n");
}
export function applySchoolResearch(plan:SchoolResearchPlan,op:SchoolResearchOperation,input:SourcedRankingInput,origin:"caller"|"server"="caller"):SchoolResearchEntry[]{
  const allowed=op.mode==="automatic"?plan.automatic:origin==="server"?plan.individual:plan.requested;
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
    plan.entries.length+" saved property research outcomes; "+(plan.onDemand?.length??plan.remaining)+" candidates not yet investigated.",
    "School coverage: elementary, middle and high; the user’s explicit school preference remains unchanged. Lookup scope is per property and grade group."];
  if(plan.entries.length)lines.push("Independent nearby-school lookup findings (do not substitute listing ratings for these results):");
  for(const t of plan.skipped)if(t.skipReason!=="already investigated")lines.push(t.address+" — lookup skipped: "+t.skipReason+".");
  for(const e of plan.entries.slice(-maxEntries)){
    lines.push(e.address+" — "+(e.origin==="server"?"Server lookup: ":"")+(e.outcome==="found"?"Nearby schools reported":e.outcome==="not-found"?"No qualifying sources found; not proof none exist":e.outcome==="distance-unavailable"?"Address-level distance not established":"Source unavailable")+(e.note?"; "+e.note:"")+"; grade groups checked: "+e.levels.join(", ")+"; checked "+e.checkedAt);
    const absent=e.levels.filter(l=>!e.schools.some(s=>l==="any"||s.gradeLevels.includes(l as SchoolLevel)));
    if(absent.length)lines.push("No findings established for: "+absent.join(", ")+".");
    const selected=Number.isFinite(maxSchools)?[...new Set([...e.levels.flatMap(l=>e.schools.find(s=>l==="any"||s.gradeLevels.includes(l as SchoolLevel))??[]),...e.schools.slice(0,maxSchools)])].slice(0,Math.max(maxSchools,e.levels.length)):e.schools;
    for(const s of selected)lines.push("- "+s.name+" ("+s.gradeLevels.join(", ")+"), "+((s.ratingObservations?.length?s.ratingObservations:s.rating?[s.rating]:[]).map(r=>r.value+"/"+r.scale+" ("+r.provider+", "+r.source.url+")").join(", ")||"rating unknown")+
      (s.academicPerformance?.length?"; "+s.academicPerformance.map(m=>m.subject+" "+Math.abs(m.pointsFromProficiency)+" points "+(m.pointsFromProficiency===0?"from":m.pointsFromProficiency>0?"above":"below")+" proficiency ("+m.year+" CDE, "+m.source.url+")").join(", "):"")+
      "; "+schoolDistanceMiles(s.distance).toFixed(1)+" mi ("+s.distance.method.replace("-"," ")+"); school source: "+s.source.url+(s.directoryObservations?.length?"; directory observations: "+s.directoryObservations.map(o=>o.name+", "+o.address+" ("+o.gradeLevels.join(", ")+", "+o.point.latitude+", "+o.point.longitude+", "+o.source.publisher+", "+o.source.url+")").join("; "):"")+"; distance source: "+(s.distance.method==="source-reported"?s.distance.source.url+" — "+s.distance.description:s.distance.schoolPoint.source.url+"; property point ("+s.distance.propertyPoint.kind+"): "+s.distance.propertyPoint.source.url));
  }
  if(plan.listingSchools?.length){
    lines.push("Listing-reported schools (not independently discovered or verified):");
    for(const row of plan.listingSchools.slice(0,Number.isFinite(maxEntries)?maxEntries:undefined)){
      const items=row.schools.map(s=>s.name+" ("+s.levels.join(", ")+(s.grades?"; Grades "+s.grades:"")+"): "+(s.rating===null?"rating unknown":s.rating+"/10")+(s.distanceMiles===null?"":"; "+s.distanceMiles+" mi reported")+(s.ratingLabel?"; "+s.ratingLabel:"")+"; "+s.source.publisher+" "+s.source.url);
      lines.push(row.address+" — "+(items.length?items.join(" | "):"No grade-specific listing school evidence."));
    }
  }
  if(plan.entries.length>maxEntries||plan.entries.some(e=>e.schools.length>maxSchools))lines.push("See the exact saved comparison for every school research outcome and source.");
  return lines.join("\n");
}
