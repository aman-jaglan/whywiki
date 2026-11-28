import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import * as git from "isomorphic-git";
import { describe, expect, it } from "vitest";
import { parseFrontmatter } from "../src/frontmatter.js";
import { initWiki } from "../src/init.js";
import { LOCK, withLock } from "../src/lock.js";
import { serveHttp } from "../src/mcp.js";
import { Wiki } from "../src/wiki.js";
import { commits, freshWiki, read, tempDir, template } from "./helpers.js";

const decision = (slug: string, summary = slug) => ({ scope: "main", type: "decision", slug, summary, content: template("decision") });

function post(port: number, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: "127.0.0.1", port, path: "/mcp", method: "POST", headers: { host, "content-type": "application/json", accept: "application/json, text/event-stream" } },
      (res) => {
        res.resume();
        resolve(res.statusCode ?? 0);
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }));
  });
}

describe("writes across processes", () => {
  it("keeps every index line and one commit per write when separate instances write at once", async () => {
    const first = await freshWiki();
    const others = ["b", "c", "d"].map(() => new Wiki(first.root, { now: () => new Date(2026, 9, 31) }));
    await Promise.all([first, ...others].map((w, i) => w.writePage(decision(`page-${i}`))));
    const index = read(first.root, "index.md");
    for (let i = 0; i < 4; i++) expect(index).toContain(`decisions/2026-10-31-page-${i}]]`);
    expect(await commits(first.root)).toHaveLength(5);
    expect(fs.existsSync(path.join(first.root, LOCK))).toBe(false);
  });

  it("takes over a lock left behind by a crashed process", async () => {
    const root = tempDir();
    const lock = path.join(root, LOCK);
    fs.writeFileSync(lock, "12345");
    const old = new Date(Date.now() - 60_000);
    fs.utimesSync(lock, old, old);
    expect(await withLock(root, async () => "ran")).toBe("ran");
  });

  it("commits only the files a write touched", async () => {
    const wiki = await freshWiki();
    fs.writeFileSync(path.join(wiki.root, "stray.md"), "not mine");
    await wiki.writePage(decision("use-git"));
    const tracked = await git.listFiles({ fs, dir: wiki.root });
    expect(tracked).toContain("decisions/2026-10-31-use-git.md");
    expect(tracked).not.toContain("stray.md");
  });
});

describe("dated slugs", () => {
  it("refuses an undated slug that already exists from an earlier day", async () => {
    const wiki = await freshWiki();
    await wiki.writePage({ ...decision("rate-limit"), type: "open-loop", content: template("open-loop") });
    const later = new Wiki(wiki.root, { now: () => new Date(2026, 10, 3) });
    await expect(later.writePage({ ...decision("rate-limit"), type: "open-loop", content: template("open-loop") })).rejects.toThrow(
      /already exists at open-loops\/2026-10-31-rate-limit.md\. Pass slug "2026-10-31-rate-limit"/,
    );
  });

  it("refuses a second page with the same slug on the same day", async () => {
    const wiki = await freshWiki();
    await wiki.writePage(decision("use-postgres", "first"));
    await expect(wiki.writePage(decision("use-postgres", "second"))).rejects.toThrow(/already exists/);
    expect(read(wiki.root, "index.md")).toContain("— first");
  });
});

describe("paths and projects", () => {
  it("rejects backslash traversal", async () => {
    const wiki = await freshWiki();
    expect(() => wiki.readPage("decisions\\..\\..\\secret")).toThrow(/Invalid page path/);
  });

  it("ignores project folders whose names are not slugs", async () => {
    const wiki = await freshWiki();
    fs.mkdirSync(path.join(wiki.root, "projects", "My_Repo"));
    fs.writeFileSync(path.join(wiki.root, "projects", "My_Repo", "index.md"), "# mine\npostgres");
    expect(wiki.listProjects()).toEqual([]);
    expect(() => wiki.search("postgres")).not.toThrow();
  });

  it("reads CRLF frontmatter so find_project still matches", async () => {
    expect(parseFrontmatter("---\r\nrepos: [git@github.com:a/b.git]\r\n---\r\n# b\r\n").data).toEqual({ repos: ["git@github.com:a/b.git"] });
    const wiki = await freshWiki();
    await wiki.createProject({ name: "b", repos: ["git@github.com:a/b.git"] });
    const index = path.join(wiki.root, "projects", "b", "index.md");
    fs.writeFileSync(index, fs.readFileSync(index, "utf8").replace(/\n/g, "\r\n"));
    expect(wiki.findProject("https://github.com/a/b")?.name).toBe("b");
  });
});

describe("init refresh", () => {
  it("restores whywiki-owned templates and commits only them", async () => {
    const root = path.join(tempDir(), "wiki");
    await initWiki(root);
    fs.writeFileSync(path.join(root, "templates", "decision.md"), "old");
    fs.writeFileSync(path.join(root, "house-rules.md"), "# House rules\n- mine\n");
    expect(await initWiki(root)).toBe("updated");
    expect(read(root, "templates/decision.md")).toBe(template("decision"));
    expect(read(root, "house-rules.md")).toBe("# House rules\n- mine\n");
    expect((await commits(root))[0]).toBe("update: templates/decision.md");
  });
});

describe("init upgrade", () => {
  it("adds the meeting type to a wiki created before it existed", async () => {
    const root = path.join(tempDir(), "wiki");
    await initWiki(root);
    fs.rmSync(path.join(root, "templates", "meeting.md"));
    fs.rmSync(path.join(root, "meetings"), { recursive: true });
    fs.writeFileSync(path.join(root, "index.md"), read(root, "index.md").replace("\n## Meetings\n", ""));
    expect(await initWiki(root)).toBe("updated");
    const wiki = new Wiki(root);
    const result = await wiki.writePage({ scope: "main", type: "meeting", slug: "2026-10-30-kickoff", summary: "Kickoff", content: template("meeting") });
    expect(result).toEqual({ path: "meetings/2026-10-30-kickoff.md" });
    expect(read(root, "index.md")).toContain("## Meetings\n- [[meetings/2026-10-30-kickoff]] — Kickoff");
  });
});

describe("HTTP server", () => {
  it("listens on localhost and rejects unknown Host headers", async () => {
    const server = await serveHttp(await freshWiki(), 0, ["tunnel.example.com"]);
    const { address, port } = server.address() as AddressInfo;
    expect(address).toBe("127.0.0.1");
    expect(await post(port, "evil.example.com")).toBe(403);
    expect(await post(port, "tunnel.example.com")).toBe(200);
    expect(await post(port, `localhost:${port}`)).toBe(200);
    await new Promise((resolve) => server.close(resolve));
  });

  it("reports a busy port instead of crashing", async () => {
    const wiki = await freshWiki();
    const first = await serveHttp(wiki, 0);
    const { port } = first.address() as AddressInfo;
    await expect(serveHttp(wiki, port)).rejects.toThrow(`Port ${port} is already in use`);
    await new Promise((resolve) => first.close(resolve));
  });
});
