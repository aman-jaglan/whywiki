import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { Wiki } from "../src/wiki.js";
import { commits, freshWiki, read, template } from "./helpers.js";

const decision = (extra = "") => ({ scope: "main", type: "decision", slug: "use-git", summary: "Use git for history", content: template("decision", extra) });

describe("writePage", () => {
  it("writes a dated decision with an index line, a log line and a commit", async () => {
    const wiki = await freshWiki();
    expect(await wiki.writePage(decision())).toEqual({ path: "decisions/2026-10-31-use-git.md" });
    expect(read(wiki.root, "decisions/2026-10-31-use-git.md")).toBe(template("decision"));
    expect(read(wiki.root, "index.md")).toContain("## Decisions\n- [[decisions/2026-10-31-use-git]] — Use git for history");
    expect(read(wiki.root, "log.md")).toContain("## [2026-10-31] decision | 2026-10-31-use-git — Use git for history");
    expect((await commits(wiki.root))[0]).toBe("decision: 2026-10-31-use-git — Use git for history");
  });

  it("rewrites a topic in place without duplicating its index line", async () => {
    const wiki = await freshWiki();
    const topic = { scope: "main", type: "topic", slug: "job-search", content: template("topic") };
    await wiki.writePage({ ...topic, summary: "first" });
    await wiki.writePage({ ...topic, summary: "second" });
    const index = read(wiki.root, "index.md");
    expect(index).toContain("- [[topics/job-search]] — second");
    expect(index.match(/topics\/job-search/g)).toHaveLength(1);
    expect(await commits(wiki.root)).toHaveLength(3);
  });

  it("updates a dated page when given its full dated slug", async () => {
    const wiki = await freshWiki();
    await wiki.writePage(decision());
    const later = new Wiki(wiki.root, { now: () => new Date(2026, 10, 2) });
    expect(await later.writePage({ ...decision("superseded"), slug: "2026-10-31-use-git" })).toEqual({ path: "decisions/2026-10-31-use-git.md" });
    expect(fs.readdirSync(path.join(wiki.root, "decisions")).filter((f) => f.endsWith(".md"))).toEqual(["2026-10-31-use-git.md"]);
  });

  it("files a recurring meeting under each meeting date", async () => {
    const wiki = await freshWiki();
    const meeting = (date: string) => ({ scope: "main", type: "meeting", slug: `${date}-weekly-sync`, summary: `Weekly sync ${date}`, content: template("meeting") });
    expect(await wiki.writePage(meeting("2026-10-20"))).toEqual({ path: "meetings/2026-10-20-weekly-sync.md" });
    expect(await wiki.writePage(meeting("2026-10-27"))).toEqual({ path: "meetings/2026-10-27-weekly-sync.md" });
    await wiki.writePage(meeting("2026-10-27"));
    const index = read(wiki.root, "index.md");
    expect(index).toContain("## Meetings\n- [[meetings/2026-10-27-weekly-sync]] — Weekly sync 2026-10-27\n- [[meetings/2026-10-20-weekly-sync]]");
    expect(index.match(/meetings\/2026-10-27-weekly-sync/g)).toHaveLength(1);
    expect(wiki.search("attendees", "main").map((h) => h.path)).toEqual(["meetings/2026-10-20-weekly-sync.md", "meetings/2026-10-27-weekly-sync.md"]);
  });

  it("keeps meetings in the main scope", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "side-app" });
    const meeting = { scope: "project:side-app", type: "meeting", slug: "2026-10-20-kickoff", summary: "Kickoff", content: template("meeting") };
    await expect(wiki.writePage(meeting)).rejects.toThrow('meeting is main-only. Use scope "main".');
    expect(fs.existsSync(path.join(wiki.root, "projects/side-app/meetings/2026-10-20-kickoff.md"))).toBe(false);
  });

  it("writes into a project's own folder, index and log", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "side-app" });
    const result = await wiki.writePage({ scope: "project:side-app", type: "topic", slug: "auth", summary: "Auth flow", content: template("topic") });
    expect(result).toEqual({ path: "projects/side-app/topics/auth.md" });
    expect(read(wiki.root, "projects/side-app/index.md")).toContain("## Topics\n- [[projects/side-app/topics/auth]] — Auth flow");
    expect(read(wiki.root, "projects/side-app/log.md")).toContain("topic | auth — Auth flow");
    expect(read(wiki.root, "log.md")).not.toContain("auth");
  });

  it("rejects a page missing template sections and writes nothing", async () => {
    const wiki = await freshWiki();
    const before = await commits(wiki.root);
    await expect(wiki.writePage({ ...decision(), content: "# Title\n## Context\n" })).rejects.toThrow(/Missing sections for decision: ## Evidence/);
    expect(fs.existsSync(path.join(wiki.root, "decisions/2026-10-31-use-git.md"))).toBe(false);
    expect(await commits(wiki.root)).toEqual(before);
  });

  it.each([
    [{ type: "note" }, /Unknown type "note"/],
    [{ scope: "project:nope" }, /Unknown project "nope"/],
    [{ scope: "everything" }, /Invalid scope/],
    [{ slug: "Bad Slug" }, /Invalid slug/],
    [{ summary: "  " }, /Summary is required/],
  ])("rejects %o", async (override, error) => {
    const wiki = await freshWiki();
    await expect(wiki.writePage({ ...decision(), ...override })).rejects.toThrow(error);
  });

  it("writes house rules in main scope only", async () => {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "app" });
    const rules = { type: "house-rules", slug: "house-rules", summary: "No em-dashes", content: "# House rules\n- No em-dashes" };
    expect(await wiki.writePage({ ...rules, scope: "main" })).toEqual({ path: "house-rules.md" });
    expect(read(wiki.root, "house-rules.md")).toBe("# House rules\n- No em-dashes\n");
    await expect(wiki.writePage({ ...rules, scope: "project:app" })).rejects.toThrow(/main-only/);
  });

  it("restores files when the commit fails", async () => {
    const wiki = await freshWiki();
    const index = read(wiki.root, "index.md");
    const log = read(wiki.root, "log.md");
    const failing = new Wiki(wiki.root, { now: () => new Date(2026, 9, 31), commit: async () => { throw new Error("disk full"); } });
    await expect(failing.writePage(decision())).rejects.toThrow("disk full");
    expect(fs.existsSync(path.join(wiki.root, "decisions/2026-10-31-use-git.md"))).toBe(false);
    expect(read(wiki.root, "index.md")).toBe(index);
    expect(read(wiki.root, "log.md")).toBe(log);
  });

  it("serializes concurrent writes", async () => {
    const wiki = await freshWiki();
    await Promise.all(["a", "b", "c"].map((slug) => wiki.writePage({ ...decision(), slug, summary: slug })));
    expect(await commits(wiki.root)).toHaveLength(4);
  });
});

describe("search, read and rules", () => {
  async function seeded() {
    const wiki = await freshWiki();
    await wiki.createProject({ name: "side-app" });
    await wiki.writePage(decision("\nWe chose postgres over sqlite.\n"));
    await wiki.writePage({ scope: "project:side-app", type: "topic", slug: "db", summary: "Database", content: template("topic", "\npostgres runs locally\n") });
    return wiki;
  }

  it("searches everything, main only, or one project", async () => {
    const wiki = await seeded();
    expect(wiki.search("postgres").map((h) => h.path).sort()).toEqual(["decisions/2026-10-31-use-git.md", "projects/side-app/topics/db.md"]);
    expect(wiki.search("postgres", "main").map((h) => h.path)).toEqual(["decisions/2026-10-31-use-git.md"]);
    expect(wiki.search("postgres", "project:side-app").map((h) => h.path)).toEqual(["projects/side-app/topics/db.md"]);
  });

  it("ranks pages matching more terms first and returns an excerpt", async () => {
    const wiki = await seeded();
    const [first] = wiki.search("postgres sqlite");
    expect(first).toEqual({ path: "decisions/2026-10-31-use-git.md", title: "<Title>", excerpt: "We chose postgres over sqlite." });
  });

  it("reads pages by path, with or without .md or [[ ]]", async () => {
    const wiki = await seeded();
    const content = read(wiki.root, "decisions/2026-10-31-use-git.md");
    expect(wiki.readPage("decisions/2026-10-31-use-git")).toBe(content);
    expect(wiki.readPage("[[decisions/2026-10-31-use-git]]")).toBe(content);
  });

  it("refuses paths outside the wiki", async () => {
    const wiki = await seeded();
    expect(() => wiki.readPage("../secret")).toThrow(/Invalid page path/);
    expect(() => wiki.readPage(".git/config")).toThrow(/Invalid page path/);
    expect(() => wiki.readPage("missing")).toThrow(/not found/);
  });

  it("returns rules followed by house rules", async () => {
    const wiki = await freshWiki();
    const rules = wiki.readRules();
    expect(rules.startsWith("# Wiki rules")).toBe(true);
    expect(rules.trimEnd().endsWith("# House rules")).toBe(true);
  });
});
