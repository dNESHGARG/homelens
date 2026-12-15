import { createMcpExpressApp } from "@modelcontextprotocol/express";
import { NodeStreamableHTTPServerTransport } from "@modelcontextprotocol/node";
import type { Request, Response } from "express";
import { createHomeLensServer } from "./server.ts";
import { loadServerConfig } from "./config.ts";

const { host, port } = loadServerConfig();
const app = createMcpExpressApp({ host });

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
    console.error("HomeLens MCP request failed", error);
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
