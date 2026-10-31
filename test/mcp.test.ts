import type { AddressInfo } from "node:net";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, it } from "vitest";
import { createServer, serveHttp } from "../src/mcp.js";
import { OPERATIONS, callOperation } from "../src/ops.js";
import type { Wiki } from "../src/wiki.js";
import { freshWiki, template } from "./helpers.js";

async function connect(wiki: Wiki): Promise<Client> {
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await createServer(wiki).connect(serverSide);
  const client = new Client({ name: "test", version: "1" });
  await client.connect(clientSide);
  return client;
}

function text(result: unknown): string {
  return (result as { content: { text: string }[] }).content[0].text;
}

async function seeded(): Promise<Wiki> {
  const wiki = await freshWiki();
  await wiki.createProject({ name: "side-app", repos: ["git@github.com:a/side-app.git"] });
  await wiki.writePage({ scope: "main", type: "decision", slug: "db", summary: "Postgres", content: template("decision", "\npostgres\n") });
  return wiki;
}

describe("MCP server", () => {
  it("exposes every operation as a tool", async () => {
    const client = await connect(await freshWiki());
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(Object.keys(OPERATIONS).sort());
  });

  it("returns the same text as the core for every read operation", async () => {
    const wiki = await seeded();
    const client = await connect(wiki);
    const cases: [string, Record<string, unknown>][] = [
      ["read_rules", {}],
      ["list_projects", {}],
      ["find_project", { remote: "https://github.com/a/side-app" }],
      ["search", { query: "postgres" }],
      ["search", { query: "postgres", scope: "project:side-app" }],
      ["read_page", { path: "decisions/2026-10-31-db" }],
    ];
    for (const [name, args] of cases) {
      expect(text(await client.callTool({ name, arguments: args })), name).toBe(await callOperation(wiki, name, args));
    }
  });

  it("writes through write_page and create_project", async () => {
    const wiki = await freshWiki();
    const client = await connect(wiki);
    await client.callTool({ name: "create_project", arguments: { name: "app" } });
    const result = await client.callTool({
      name: "write_page",
      arguments: { scope: "project:app", type: "topic", slug: "auth", summary: "Auth", content: template("topic") },
    });
    expect(JSON.parse(text(result))).toEqual({ path: "projects/app/topics/auth.md" });
  });

  it("returns failures as tool errors", async () => {
    const client = await connect(await freshWiki());
    const result = await client.callTool({
      name: "write_page",
      arguments: { scope: "main", type: "decision", slug: "x", summary: "x", content: "# x" },
    });
    expect(result.isError).toBe(true);
    expect(text(result)).toMatch(/Missing sections/);
  });

  it("serves the same tools over HTTP", async () => {
    const wiki = await seeded();
    const server = await serveHttp(wiki, 0);
    const { port } = server.address() as AddressInfo;
    const client = new Client({ name: "test", version: "1" });
    await client.connect(new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`)));
    expect(text(await client.callTool({ name: "list_projects", arguments: {} }))).toBe(await callOperation(wiki, "list_projects", {}));
    await client.close();
    await new Promise((resolve) => server.close(resolve));
  });
});
