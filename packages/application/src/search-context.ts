import { z } from "zod";

const https = z.string().url().refine(url => {
  const parsed = new URL(url);
  return parsed.protocol === "https:" && !parsed.username && !parsed.password;
}, "Use a public HTTPS source URL");

export const contextObservationSchema = z.object({
  topic: z.string().trim().min(1).max(80).describe("Query-specific section title, e.g. Areas to explore, Schools, Commute, or HOA considerations."),
  title: z.string().trim().min(1).max(160),
  detail: z.string().trim().min(1).max(700).describe("Concise factual source-attributed finding or qualified research lead, not a property eligibility assertion."),
  source: z.object({
    publisher: z.string().trim().min(1).max(100),
    url: https,
    observedAt: z.string().datetime()
  }).strict()
}).strict();

export const refinementQuestionSchema = z.object({
  question: z.string().trim().min(1).max(240),
  choices: z.array(z.string().trim().min(1).max(160)).min(2).max(5).refine(choices => new Set(choices).size === choices.length).optional()
}).strict();

export const searchContextSchema = z.object({
  observations: z.array(contextObservationSchema).max(24).default([]),
  questions: z.array(refinementQuestionSchema).max(5).default([])
}).strict().describe("Optional query-specific contextual research and unresolved user choices. Not ranking evidence; never invent sources or user answers.");

export type SearchContext = z.infer<typeof searchContextSchema>;

/** Retain distinct attributed research observations; replace unresolved questions
 * only when the caller explicitly reports the current questions. No ranking mutation. */
export function updateSearchContext(previous: SearchContext | undefined, update: {
  observations?: SearchContext["observations"]; questions?: SearchContext["questions"]
}): SearchContext {
  const observations = [...(previous?.observations ?? []), ...(update.observations ?? [])];
  const unique = [...new Map(observations.map(o => [JSON.stringify([o.topic,o.title,o.detail,o.source.publisher,o.source.url,o.source.observedAt]),o])).values()];
  return searchContextSchema.parse({ observations: unique, questions: update.questions ?? previous?.questions ?? [] });
}
