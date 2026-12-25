import { z } from "zod";

const https = z.string().url().refine(url => {
  const parsed = new URL(url);
  return parsed.protocol === "https:" && !parsed.username && !parsed.password;
}, "Use a public HTTPS source URL");

const directionSchema = z.enum(["north","south","east","west","northeast","northwest","southeast","southwest"]);
const place = z.string().trim().min(1).max(160);
const distinct = <T>(values: T[]) => new Set(values).size === values.length;

/** User-selected discovery scope, not a geocoded boundary or ranking claim.
 * Undefined means not discussed; null radius/commute means explicitly flexible. */
export const geographicScopeSchema = z.object({
  region: place.optional(),
  anchor: place.optional(),
  radius: z.object({distance:z.number().positive().finite(),unit:z.enum(["mi","km"])}).strict().nullable().optional(),
  directions: z.array(directionSchema).max(8).refine(distinct).optional(),
  areas: z.array(place).max(30).refine(distinct).optional(),
  commute: z.object({
    destination:place, minutes:z.number().int().positive(),
    mode:z.enum(["drive","transit","walk","bike"]).optional(),
    comparison:z.enum(["at-most","at-least"]).optional().describe("Explicit user-selected commute limit direction; omit if undecided. Never infer from the minute count."),
    traffic:z.enum(["in-traffic","typical","light","heavy"]).optional().describe("User-stated driving traffic condition, not measured travel time.")
  }).strict().nullable().optional()
}).strict().refine(scope => !!scope.anchor || (!scope.radius && !scope.directions?.length),
  "Radius and directions require a named anchor")
  .describe("Optional user-selected search strategy only. Do not invent defaults; omit undecided fields. Null radius/commute and empty directions mean explicitly flexible. Preserve other fields on user edits; not a verified geographic or commute calculation.");

export const contextObservationSchema = z.object({
  topic: z.string().trim().min(1).max(80).describe("Query-specific section title, e.g. Areas to explore, Schools, Commute, or HOA considerations."),
  title: z.string().trim().min(1).max(160),
  geography: z.object({
    area: place.optional(),
    anchor: place.optional(),
    direction: directionSchema.optional()
  }).strict().refine(g=>!!g.area||!!g.direction,"Provide a named area or direction")
    .refine(g=>!g.direction||!!g.anchor,"Directional advice requires a named reference point").optional()
    .describe("Optional area/direction association when supported by the research. Do not guess geography."),
  detail: z.string().trim().min(1).max(700).describe("Concise factual source-attributed finding or qualified research lead, not a property eligibility assertion."),
  source: z.object({
    publisher: z.string().trim().min(1).max(100),
    url: https,
    observedAt: z.string().datetime()
  }).strict()
}).strict();

export const refinementQuestionSchema = z.object({
  question: z.string().trim().min(1).max(240),
  kind: z.enum(["geography","other"]).optional(),
  choices: z.array(z.string().trim().min(1).max(160)).min(2).max(5).refine(choices => new Set(choices).size === choices.length).optional()
}).strict();

export const searchContextSchema = z.object({
  observations: z.array(contextObservationSchema).max(24).default([]),
  questions: z.array(refinementQuestionSchema).max(5).default([]),
  geography: geographicScopeSchema.nullable().optional()
}).strict().describe("Optional query-specific contextual research and unresolved user choices. Not ranking evidence; never invent sources or user answers.");

export type SearchContext = z.infer<typeof searchContextSchema>;

/** Retain distinct attributed research observations; replace unresolved questions
 * only when the caller explicitly reports the current questions. No ranking mutation. */
export function updateSearchContext(previous: SearchContext | undefined, update: {
  observations?: SearchContext["observations"]; questions?: SearchContext["questions"]; geography?: SearchContext["geography"]
}): SearchContext {
  const observations = [...(previous?.observations ?? []), ...(update.observations ?? [])];
  const unique = [...new Map(observations.map(o => [JSON.stringify([o.topic,o.title,o.detail,o.geography??null,o.source.publisher,o.source.url,o.source.observedAt]),o])).values()];
  // Omitted geography fields preserve the existing search scope; null explicitly clears it.
  const geography = update.geography===null?null:update.geography===undefined?previous?.geography:
    {...(previous?.geography??{}),...update.geography};
  return searchContextSchema.parse({ observations: unique, questions: update.questions ?? previous?.questions ?? [],
    ...(geography !== undefined ? { geography } : {}) });
}

/** Recover a clearly named proximity preference from the already supplied
 * criterion text, without geocoding, changing the brief or asserting coverage.
 * Deliberately reject compound, distance-qualified and ambiguous phrases. */
export function proximityPreferenceAnchor(criteria:readonly {field:string;importance:string;userText:string;target:string}[]):string|null {
  const proximity=criteria.filter(c=>c.field==="qualitative"&&c.importance==="prefer"&&/\b(?:near|close to|around)\b/i.test(c.userText));
  if(proximity.length!==1)return null;
  const c=proximity[0];
  const extract=(value:string)=>/^(?:preferably\s+)?(?:near|close to|around)\s+(.+)$/i.exec(value.trim())?.[1];
  const name=extract(c.userText);
  if(!name||name.length>100||/\b(?:and|or|within|miles?|minutes?|hours?|school|schools|park|parks|station|stations|transit|downtown|work|office)\b/i.test(name))return null;
  if(!/^[A-Z][a-z]+(?:[ '-][A-Z][a-z]+)*(?:, [A-Z]{2})?$/.test(name))return null;
  const target=extract(c.target)??c.target.trim();
  return target.toLowerCase()===name.toLowerCase()?name:null;
}
