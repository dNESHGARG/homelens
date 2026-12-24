import type { RequestBudget } from "../../providers/src/rentcast-properties.ts";

/**
 * An atomic, shared UTC-month admission counter. The counter is reserved
 * BEFORE an outbound request; failures still consume capacity to avoid
 * double charging after network errors or ambiguous retries.
 *
 * Redis EVAL executes atomically. Every deployment instance must use
 * the SAME database/key prefix and limit for the same provider key.
 */
const RESERVE_LUA = [
  'local used = tonumber(redis.call("GET", KEYS[1]) or "0")',
  'local limit = tonumber(ARGV[1])',
  'if used >= limit then return 0 end',
  'redis.call("INCR", KEYS[1])',
  'redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))',
  'return 1'
].join("\n");

export interface SharedBudgetConfig {
  redisRestUrl: string;
  redisRestToken: string;
  monthlyLimit: number;
  namespace?: string;
  fetcher?: typeof fetch;
  clock?: () => Date;
}

export class SharedMonthlyRequestBudget implements RequestBudget {
  private readonly url: string;
  private readonly fetcher: typeof fetch;
  private readonly clock: () => Date;
  private readonly namespace: string;
  private readonly config: SharedBudgetConfig;
  constructor(config: SharedBudgetConfig) {
    this.config = config;
    const url = new URL(config.redisRestUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Redis endpoint must be a plain HTTPS URL");
    if (!config.redisRestToken.trim()) throw new Error("Redis secret is required");
    if (!Number.isSafeInteger(config.monthlyLimit) || config.monthlyLimit < 1 || config.monthlyLimit > 100000)
      throw new Error("Monthly API request limit must be an integer between 1 and 100000");
    this.url = url.toString();
    this.fetcher = config.fetcher ?? fetch;
    this.clock = config.clock ?? (() => new Date());
    this.namespace = config.namespace ?? "homelens:provider-requests";
    if (!/^[a-zA-Z0-9:_-]{3,128}$/.test(this.namespace)) throw new Error("Invalid budget namespace");
  }

  async reserve(provider: string): Promise<boolean> {
    if (!/^[a-z0-9-]{2,40}$/.test(provider)) throw new Error("Invalid provider ID");
    const now = this.clock();
    if (!Number.isFinite(now.getTime())) throw new Error("Invalid clock value");
    const month = now.toISOString().slice(0,7);
    const key = this.namespace + ":" + provider + ":" + month;
    try {
      const response = await this.fetcher(this.url, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + this.config.redisRestToken,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(["EVAL",RESERVE_LUA,1,key,this.config.monthlyLimit,400*24*60*60]),
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) return false;
      const payload: unknown = await response.json();
      if (typeof payload !== "object" || payload === null || !("result" in payload)) return false;
      const result = (payload as { result: unknown }).result;
      return result === 1 || result === "1";
    } catch {
      return false; // Fail closed, including timeout, Redis errors or malformed payload.
    }
  }
}
