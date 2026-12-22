/** Deployment-controlled static media origins. Never derive CSP from model input. */
export function allowedPhotoOrigins(config: string | undefined): string[] {
  const origins = new Set<string>();
  for (const item of (config ?? "").split(",").map(x => x.trim()).filter(Boolean)) {
    const u = new URL(item);
    if (u.protocol !== "https:" || u.username || u.password || u.pathname !== "/" ||
        u.search || u.hash || !/^[a-z0-9.-]+(?::\d+)?$/i.test(u.host) || u.hostname.includes("*"))
      throw new Error("HOMELENS_PHOTO_ORIGINS must contain exact HTTPS origins only");
    origins.add(u.origin);
  }
  return [...origins];
}
