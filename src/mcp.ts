import http from "node:http";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { VERSION } from "./layout.js";
import { OPERATIONS, callOperation } from "./ops.js";
import type { Wiki } from "./wiki.js";

// Builds an MCP server exposing every operation as a tool.
export function createServer(wiki: Wiki): McpServer {
  const server = new McpServer(
    { name: "whywiki", version: VERSION },
    { instructions: "Call read_rules before non-trivial work and follow it." },
  );
  for (const [name, op] of Object.entries(OPERATIONS)) {
    server.registerTool(name, { description: op.description, inputSchema: op.input }, async (args: unknown) => {
      try {
        return { content: [{ type: "text" as const, text: await callOperation(wiki, name, args) }] };
      } catch (error) {
        return { content: [{ type: "text" as const, text: (error as Error).message }], isError: true };
      }
    });
  }
  return server;
}

// Serves MCP over stdin/stdout.
export async function serveStdio(wiki: Wiki): Promise<void> {
  await createServer(wiki).connect(new StdioServerTransport());
}

// Serves stateless streamable HTTP MCP at /mcp.
export function serveHttp(wiki: Wiki, port: number): Promise<http.Server> {
  const httpServer = http.createServer(async (req, res) => {
    if (!req.url?.startsWith("/mcp")) {
      res.writeHead(404).end();
      return;
    }
    const server = createServer(wiki);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    res.on("close", () => {
      void transport.close();
      void server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req, res);
  });
  return new Promise((resolve) => httpServer.listen(port, () => resolve(httpServer)));
}
