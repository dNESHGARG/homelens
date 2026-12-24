import {workspaceRedisConfig} from "../../../packages/data/src/redis-workspace-repository.ts";
import {configureLocalWorkspaceRetention,configureRedisWorkspaceRetention} from "../../../packages/application/src/home-workspace.ts";
import {createMapLocator} from "./map-locator.ts";
import {createCensusGeocoder} from "../../../packages/providers/src/census-geocoder.ts";
import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import type { ErrorRequestHandler, Request, Response } from "express";
import { loadCaliforniaAcademics } from "../../../packages/providers/src/california-school-academics.ts";
import { createPublicSchoolProvider } from "../../../packages/providers/src/public-schools.ts";
import { createSchoolEnrichment } from "./school-enrichment.ts";
import { createHomeLensServer } from "./server.ts";
import { loadServerConfig } from "./config.ts";
import { hostedDemoConfig, hostedDemoGuards } from "./public-demo.ts";

const { host, port } = loadServerConfig();
const publicDemo = hostedDemoConfig();
if (process.env.RENDER === "true" && !publicDemo) throw new Error("Render requires explicit public demo configuration");
// Explicit operator opt-in; hosted retention remains disabled by default.
const redisConfig=workspaceRedisConfig(process.env);
if(redisConfig)configureRedisWorkspaceRetention(redisConfig);
if(process.env.HOMELENS_LOCAL_WORKSPACE_DIR){
  if(publicDemo||host!=="127.0.0.1"||process.env.RENDER==="true")throw new Error("Local workspace retention requires a private loopback server");
  configureLocalWorkspaceRetention(process.env.HOMELENS_LOCAL_WORKSPACE_DIR);
}
// Bounded transport envelope, including JSON escaping and legacy properties.
const app = createMcpExpressApp({ host, jsonLimit: "2mb" });
// Parser errors may carry the submitted body. Never log or echo it.
const rejectInvalidBody: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) { next(error); return; }
  const status = error?.status === 413 ? 413 : error?.status === 415 ? 415 : 400;
  res.status(status).json({jsonrpc:"2.0",error:{code:-32600,
    message:status===413?"Request body exceeds transport limit; no changes saved":"Invalid request body; no changes saved"},id:null});
};
app.use(rejectInvalidBody);

app.get("/health", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "homelens-mcp" });
});

if (publicDemo) {
  app.get("/.well-known/openai-apps-challenge", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    if (publicDemo.challenge === undefined) { res.sendStatus(404); return; }
    res.type("text/plain").send(publicDemo.challenge);
  });
  app.use("/mcp", ...hostedDemoGuards(publicDemo.hostname));
}

// Shared across incoming MCP transports; no paid provider or credential required.
const schoolEnrichment=createSchoolEnrichment(process.env.HOMELENS_PUBLIC_SCHOOLS==="off"
  ?async task=>({propertyId:task.propertyId,outcome:"source-inaccessible",schools:[],checkedAt:new Date().toISOString(),note:"Public school lookup disabled by server configuration."})
  :createPublicSchoolProvider(fetch,()=>new Date().toISOString(),loadCaliforniaAcademics(process.env.HOMELENS_CA_ACADEMICS_PATH||".homelens-data/ca-school-academics.json")));
const mapLocator=createMapLocator(process.env.HOMELENS_PUBLIC_MAPS==="off"?[]:[createCensusGeocoder()]);
app.all("/mcp", async (req: Request, res: Response) => {
  const server = createHomeLensServer(schoolEnrichment,mapLocator);
  const transport = new NodeStreamableHTTPServerTransport({
    sessionIdGenerator: undefined
  });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error("HomeLens MCP request failed");
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: { code: -32603, message: "Internal server error" },
        id: null
      });
    }
  }
});

const listener = app.listen(port, host, () => {
  console.log(`HomeLens MCP listening at http://${host}:${port}/mcp`);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => listener.close());
}
