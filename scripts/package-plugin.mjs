import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const source = fileURLToPath(new URL("../plugins/homelens/", import.meta.url));
const output = fileURLToPath(new URL("../dist/plugin/homelens/", import.meta.url));
export function validateEndpoint(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Provide an actual MCP endpoint URL."); }
  const loopback = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:"))
      || (!loopback && !/^[a-z0-9.-]+$/i.test(url.hostname))
      || url.username || url.password || url.search || url.hash || url.pathname !== "/mcp") {
    throw new Error("Use HTTPS /mcp or local HTTP loopback /mcp, without credentials, query or fragment.");
  }
  return url.href;
}
export function packageHomeLens(destination, endpoint) {
  const manifest = JSON.parse(readFileSync(resolve(source, "mcp.json"), "utf8"));
  const server = manifest.mcpServers.homelens;
  server.url = validateEndpoint(endpoint ?? server.url);
  mkdirSync(destination, {recursive:true});
  for (const entry of ["plugin.json", "README.md", "skills"]) {
    cpSync(resolve(source, entry), resolve(destination, entry), {recursive:true});
  }
  writeFileSync(resolve(destination, "mcp.json"), JSON.stringify(manifest, null, 2) + "\n");
  return server.url;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== "--endpoint")) {
    throw new Error("Usage: npm run package:plugin -- [--endpoint https://YOUR_ACTUAL_HOST/mcp]");
  }
  // Validate before replacing the fixed generated output directory. Never touch source.
  const endpoint = args.length ? validateEndpoint(args[1]) : undefined;
  rmSync(output, { recursive: true, force: true });
  const url = packageHomeLens(output, endpoint);
  console.log("HomeLens package: dist/plugin/homelens/ (" + url + ")");
}
