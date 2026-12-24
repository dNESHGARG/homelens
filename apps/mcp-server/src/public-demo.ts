import { hostHeaderValidation, originValidation } from "@modelcontextprotocol/express";
import type { RequestHandler } from "express";

/** Explicitly opt into anonymous, bounded demo hosting. Never treat an opaque
 * workspace ID as a user identity. Retention is off unless explicitly configured
 * for authorized demo participants (see README); this guard is not authentication. */
export function hostedDemoConfig(env: Readonly<Record<string, string | undefined>> = process.env) {
  if (env.HOMELENS_PUBLIC_DEMO !== "1") return undefined;
  const hostname = env.RENDER_EXTERNAL_HOSTNAME?.trim();
  if (!hostname || !/^[a-z0-9][a-z0-9-]*\.onrender\.com$/i.test(hostname)) {
    throw new Error("Public demo requires the assigned Render hostname");
  }
  const challenge = env.OPENAI_APPS_CHALLENGE;
  if (challenge !== undefined && (!challenge || /[\r\n]/u.test(challenge))) {
    throw new Error("Invalid domain verification challenge");
  }
  return {hostname, challenge};
}

export function hostedDemoGuards(hostname: string): RequestHandler[] {
  return [
    hostHeaderValidation([hostname]),
    originValidation([hostname, "chatgpt.com", "www.chatgpt.com"]),
    createRequestBudget()
  ];
}

/** Shared process-level ceiling; not per-user authentication or a billing cap. */
export function createRequestBudget({ now = Date.now, maxRequests = 180, maxConcurrent = 8 } = {}): RequestHandler {
  let windowStart = now();
  let requests = 0;
  let active = 0;
  return (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (now() - windowStart >= 60_000) {
      windowStart = now();
      requests = 0;
    }
    if (requests >= maxRequests || active >= maxConcurrent) {
      res.setHeader("Retry-After", "60");
      res.status(429).json({jsonrpc:"2.0", error:{code:-32000,message:"HomeLens demo is busy; retry shortly"}, id:null});
      return;
    }
    requests++;
    active++;
    let released = false;
    const release = () => {
      if (!released) { released = true; active--; }
    };
    res.once("finish", release);
    res.once("close", release);
    next();
  };
}
