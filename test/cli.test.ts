import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { run, type Io } from "../src/cli.js";
import { callOperation } from "../src/ops.js";
import { Wiki } from "../src/wiki.js";
import { tempDir, template } from "./helpers.js";

function harness(home: string, stdin = "") {
  const out: string[] = [];
  const err: string[] = [];
  const io: Io = { stdout: (t) => out.push(t), stderr: (t) => err.push(t), readStdin: async () => stdin, env: {}, home };
  return { out, err, io };
}

describe("cli", () => {
  it("init creates ~/wiki and reports each agent", async () => {
    const home = tempDir();
    fs.mkdirSync(path.join(home, ".claude"));
    const t = harness(home);
    expect(await run(["init"], t.io)).toBe(0);
    expect(fs.existsSync(path.join(home, "wiki", "RULES.md"))).toBe(true);
    expect(fs.readFileSync(path.join(home, ".claude", "CLAUDE.md"), "utf8")).toContain("read ~/wiki/RULES.md");
    const output = t.out.join("\n");
    expect(output).toContain("✓ Created ~/wiki");
    expect(output).toContain("✓ Claude Code: created ~/.claude/CLAUDE.md");
    expect(output).toContain("✗ Codex: ~/.codex not found (Codex may not be installed). Add this to its instructions:\n  Before non-trivial work, read ~/wiki/RULES.md and follow it.");
  });

  it("init on a foreign ~/wiki fails and changes nothing", async () => {
    const home = tempDir();
    fs.mkdirSync(path.join(home, "wiki"));
    const t = harness(home);
    expect(await run(["init"], t.io)).toBe(1);
    expect(t.err.join("\n")).toMatch(/not created by whywiki/);
    expect(fs.readdirSync(path.join(home, "wiki"))).toEqual([]);
  });

  it("prints the same output as the core for each operation", async () => {
    const home = tempDir();
    await run(["init"], harness(home).io);
    const wiki = new Wiki(path.join(home, "wiki"));
    const steps: [string[], string, Record<string, unknown>, string?][] = [
      [["create-project", "side-app", "--repo", "git@github.com:a/side-app.git"], "", {}],
      [["write", "--scope", "main", "--type", "decision", "--slug", "db", "--summary", "Postgres"], "", {}, template("decision", "\npostgres\n")],
      [["projects"], "list_projects", {}],
      [["find-project", "https://github.com/a/side-app"], "find_project", { remote: "https://github.com/a/side-app" }],
      [["search", "postgres"], "search", { query: "postgres" }],
      [["search", "postgres", "--scope", "main"], "search", { query: "postgres", scope: "main" }],
      [["rules"], "read_rules", {}],
    ];
    for (const [argv, op, args, stdin] of steps) {
      const t = harness(home, stdin);
      expect(await run(argv, t.io), argv.join(" ")).toBe(0);
      if (op) expect(t.out.join("\n")).toBe(await callOperation(wiki, op, args));
    }
    const [hit] = JSON.parse(await callOperation(wiki, "search", { query: "postgres" }));
    const t = harness(home);
    await run(["read", hit.path], t.io);
    expect(t.out.join("\n")).toBe(wiki.readPage(hit.path));
  });

  it("write reads content from --file", async () => {
    const home = tempDir();
    await run(["init"], harness(home).io);
    const file = path.join(home, "page.md");
    fs.writeFileSync(file, template("topic"));
    const t = harness(home);
    expect(await run(["write", "--scope", "main", "--type", "topic", "--slug", "x", "--summary", "X", "--file", file], t.io)).toBe(0);
    expect(JSON.parse(t.out[0])).toEqual({ path: "topics/x.md" });
  });

  it("fails clearly before init and on bad usage", async () => {
    const home = tempDir();
    const t = harness(home);
    expect(await run(["projects"], t.io)).toBe(1);
    expect(t.err[0]).toMatch(/No wiki at .*Run "npx whywiki init" first/);
    expect(await run(["--bogus"], harness(home).io)).toBe(1);
    expect(await run([], harness(home).io)).toBe(1);
    expect(await run(["unknown"], harness(home).io)).toBe(1);
  });
});
