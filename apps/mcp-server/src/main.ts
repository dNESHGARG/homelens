import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import type { ErrorRequestHandler, Request, Response } from "express";
import { createHomeLensServer } from "./server.ts";
import { loadServerConfig } from "./config.ts";

const { host, port } = loadServerConfig();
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

app.all("/mcp", async (req: Request, res: Response) => {
  const server = createHomeLensServer();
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
