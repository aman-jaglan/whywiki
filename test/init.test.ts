import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { agentInstruction, initWiki, wireAgents } from "../src/init.js";
import { commits, read, tempDir } from "./helpers.js";

const block = `<!-- whywiki:start -->\n${agentInstruction("~/wiki/RULES.md")}\n<!-- whywiki:end -->`;

describe("initWiki", () => {
  it("creates the layout as a git repo with one commit", async () => {
    const root = path.join(tempDir(), "wiki");
    expect(await initWiki(root)).toBe(true);
    for (const f of ["RULES.md", "house-rules.md", "index.md", "log.md", ".whywiki", "templates/decision.md", "topics/.gitkeep", "open-loops/.gitkeep", "projects/.gitkeep"]) {
      expect(fs.existsSync(path.join(root, f)), f).toBe(true);
    }
    expect(await commits(root)).toEqual(["init: whywiki"]);
  });

  it("leaves an existing whywiki folder untouched", async () => {
    const root = path.join(tempDir(), "wiki");
    await initWiki(root);
    fs.writeFileSync(path.join(root, "house-rules.md"), "custom");
    expect(await initWiki(root)).toBe(false);
    expect(read(root, "house-rules.md")).toBe("custom");
  });

  it("refuses a folder it did not create and changes nothing", async () => {
    const root = path.join(tempDir(), "wiki");
    fs.mkdirSync(root);
    fs.writeFileSync(path.join(root, "notes.md"), "mine");
    await expect(initWiki(root)).rejects.toThrow(/not created by whywiki/);
    expect(fs.readdirSync(root)).toEqual(["notes.md"]);
  });
});

describe("wireAgents", () => {
  it("creates a missing file, appends to an existing one, and prints for Cursor", () => {
    const home = tempDir();
    fs.mkdirSync(path.join(home, ".claude"));
    fs.mkdirSync(path.join(home, ".codex"));
    fs.writeFileSync(path.join(home, ".codex", "AGENTS.md"), "# Mine\n");
    const results = wireAgents(path.join(home, "wiki"), home, {});
    expect(results.map((r) => [r.tool, r.status])).toEqual([
      ["Claude Code", "created"],
      ["Codex", "updated"],
      ["Cursor", "manual"],
    ]);
    expect(read(home, ".claude/CLAUDE.md")).toBe(`${block}\n`);
    expect(read(home, ".codex/AGENTS.md")).toBe(`# Mine\n\n${block}\n`);
  });

  it("is idempotent", () => {
    const home = tempDir();
    fs.mkdirSync(path.join(home, ".claude"));
    wireAgents(path.join(home, "wiki"), home, {});
    const again = wireAgents(path.join(home, "wiki"), home, {});
    expect(again[0].status).toBe("unchanged");
    expect(read(home, ".claude/CLAUDE.md").match(/whywiki:start/g)).toHaveLength(1);
  });

  it("reports tools that are not installed", () => {
    const home = tempDir();
    expect(wireAgents(path.join(home, "wiki"), home, {}).slice(0, 2)).toEqual([
      { tool: "Claude Code", status: "manual", reason: "~/.claude not found (Claude Code may not be installed)" },
      { tool: "Codex", status: "manual", reason: "~/.codex not found (Codex may not be installed)" },
    ]);
  });

  it("honors CLAUDE_CONFIG_DIR and CODEX_HOME", () => {
    const home = tempDir();
    const claude = path.join(home, "cc");
    const codex = path.join(home, "cx");
    fs.mkdirSync(claude);
    fs.mkdirSync(codex);
    wireAgents(path.join(home, "wiki"), home, { CLAUDE_CONFIG_DIR: claude, CODEX_HOME: codex });
    expect(fs.existsSync(path.join(claude, "CLAUDE.md"))).toBe(true);
    expect(fs.existsSync(path.join(codex, "AGENTS.md"))).toBe(true);
  });
});
