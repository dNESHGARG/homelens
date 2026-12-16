import { DenyAllBudget, RentCastPropertyProvider } from "../../providers/src/rentcast-properties.ts";
import type { RequestBudget } from "../../providers/src/rentcast-properties.ts";
import { SharedMonthlyRequestBudget } from "../../data/src/shared-request-budget.ts";

export interface RentCastRuntimeConfig {
  provider: RentCastPropertyProvider;
  monthlyRequestLimit: number;
}

/** Inactive by default. Every secret must be injected through environment/secret manager. */
export function createRentCastRuntime(
  env: Readonly<Record<string,string|undefined>> = process.env,
  options: { fetcher?: typeof fetch; budget?: RequestBudget; clock?: () => Date } = {}
): RentCastRuntimeConfig {
  const key = env.RENTCAST_API_KEY?.trim();
  if (!key) throw new Error("RENTCAST_API_KEY is not configured");
  const rawLimit = env.RENTCAST_MONTHLY_REQUEST_LIMIT?.trim();
  if (!rawLimit || !/^[1-9][0-9]*$/.test(rawLimit)) throw new Error("A positive RENTCAST_MONTHLY_REQUEST_LIMIT is required");
  const monthlyRequestLimit = Number(rawLimit);
  if (!Number.isSafeInteger(monthlyRequestLimit) || monthlyRequestLimit > 50)
    throw new Error("Set RENTCAST_MONTHLY_REQUEST_LIMIT between 1 and 50 for the Developer-tier prototype");
  let budget: RequestBudget = options.budget ?? new DenyAllBudget();
  if (!options.budget) {
    const url = env.UPSTASH_REDIS_REST_URL?.trim(), token = env.UPSTASH_REDIS_REST_TOKEN?.trim();
    if (!url || !token) throw new Error("Shared budget storage must be configured before live calls");
    budget = new SharedMonthlyRequestBudget({redisRestUrl:url,redisRestToken:token,monthlyLimit:monthlyRequestLimit,fetcher:options.fetcher,clock:options.clock});
  }
  return {provider:new RentCastPropertyProvider({apiKey:key,budget,fetcher:options.fetcher,clock:options.clock}),monthlyRequestLimit};
}
