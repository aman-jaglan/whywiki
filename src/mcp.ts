import http from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { WikiError } from "./errors.js";
import { VERSION } from "./layout.js";
import { OPERATIONS, callOperation } from "./ops.js";
import type { Wiki } from "./wiki.js";

// Builds an MCP server exposing every operation as a tool.
export function createServer(wiki: Wiki): McpServer {
  const server = new McpServer(
    { name: "whywiki", version: VERSION },
    { instructions: "Call read_rules before every task and follow it." },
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

// Serves stateless streamable HTTP MCP at /mcp on localhost, accepting only known Host headers.
export function serveHttp(wiki: Wiki, port: number, allowHosts: string[] = []): Promise<http.Server> {
  const httpServer = http.createServer(async (req, res) => {
    try {
      if (!req.url?.startsWith("/mcp")) {
        res.writeHead(404).end();
        return;
      }
      const { port: bound } = httpServer.address() as AddressInfo;
      const server = createServer(wiki);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableDnsRebindingProtection: true,
        allowedHosts: [`localhost:${bound}`, `127.0.0.1:${bound}`, ...allowHosts],
      });
      res.on("close", () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain" });
      res.end((error as Error).message);
    }
  });
  return new Promise((resolve, reject) => {
    httpServer.once("error", (error: NodeJS.ErrnoException) =>
      reject(error.code === "EADDRINUSE" ? new WikiError(`Port ${port} is already in use. Pick another with --port.`) : error),
    );
    httpServer.listen(port, "127.0.0.1", () => resolve(httpServer));
  });
}
