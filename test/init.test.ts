import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { initWiki, wireAgents } from "../src/init.js";
import { commits, read, tempDir } from "./helpers.js";

const claudeBlock = "<!-- whywiki:start -->\n@~/wiki/RULES.md\n@~/wiki/house-rules.md\n<!-- whywiki:end -->";

async function home(...dirs: string[]): Promise<string> {
  const h = tempDir();
  for (const d of dirs) fs.mkdirSync(path.join(h, d));
  await initWiki(path.join(h, "wiki"), h);
  return h;
}

describe("initWiki", () => {
  it("creates the layout as a git repo with one commit", async () => {
    const root = path.join(tempDir(), "wiki");
    expect(await initWiki(root)).toBe("created");
    for (const f of ["RULES.md", "house-rules.md", "index.md", "log.md", ".whywiki", "templates/decision.md", "topics/.gitkeep", "open-loops/.gitkeep", "meetings/.gitkeep", "templates/meeting.md", "projects/.gitkeep"]) {
      expect(fs.existsSync(path.join(root, f)), f).toBe(true);
    }
    expect(await commits(root)).toEqual(["init: whywiki"]);
  });

  it("writes the wiki folder into RULES.md", async () => {
    const h = await home();
    expect(read(h, "wiki/RULES.md")).toContain("Wiki folder: `~/wiki`.");
    expect(read(h, "wiki/RULES.md")).not.toContain("{{WIKI}}");
  });

  it("leaves an up-to-date wiki untouched", async () => {
    const root = path.join(tempDir(), "wiki");
    await initWiki(root);
    fs.writeFileSync(path.join(root, "house-rules.md"), "custom");
    expect(await initWiki(root)).toBe("unchanged");
    expect(read(root, "house-rules.md")).toBe("custom");
  });

  it("refreshes an outdated RULES.md and commits it", async () => {
    const root = path.join(tempDir(), "wiki");
    await initWiki(root);
    const rules = read(root, "RULES.md");
    fs.writeFileSync(path.join(root, "RULES.md"), "old rules");
    expect(await initWiki(root)).toBe("updated");
    expect(read(root, "RULES.md")).toBe(rules);
    expect((await commits(root))[0]).toBe("update: RULES.md");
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
  it("imports the rules into Claude Code, inlines them into Codex, and prints for Cursor", async () => {
    const h = await home(".claude", ".codex");
    fs.writeFileSync(path.join(h, ".codex", "AGENTS.md"), "# Mine\n");
    const results = wireAgents(path.join(h, "wiki"), h, {});
    expect(results.map((r) => [r.tool, r.status])).toEqual([
      ["Claude Code", "created"],
      ["Codex", "updated"],
      ["Cursor", "manual"],
    ]);
    expect(read(h, ".claude/CLAUDE.md")).toBe(`${claudeBlock}\n`);
    const rules = read(h, "wiki/RULES.md").trimEnd();
    expect(read(h, ".codex/AGENTS.md")).toBe(`# Mine\n\n<!-- whywiki:start -->\n${rules}\n<!-- whywiki:end -->\n`);
  });

  it("is idempotent", async () => {
    const h = await home(".claude", ".codex");
    wireAgents(path.join(h, "wiki"), h, {});
    const again = wireAgents(path.join(h, "wiki"), h, {});
    expect(again.slice(0, 2).map((r) => r.status)).toEqual(["unchanged", "unchanged"]);
    expect(read(h, ".codex/AGENTS.md").match(/whywiki:start/g)).toHaveLength(1);
  });

  it("refreshes the inlined Codex rules when RULES.md changes", async () => {
    const h = await home(".codex");
    wireAgents(path.join(h, "wiki"), h, {});
    fs.appendFileSync(path.join(h, "wiki", "RULES.md"), "\nNew rule.\n");
    expect(wireAgents(path.join(h, "wiki"), h, {})[1].status).toBe("updated");
    expect(read(h, ".codex/AGENTS.md")).toContain("New rule.\n<!-- whywiki:end -->");
  });

  it("reports tools that are not installed", async () => {
    const h = await home();
    expect(wireAgents(path.join(h, "wiki"), h, {}).slice(0, 2)).toEqual([
      { tool: "Claude Code", status: "manual", reason: "~/.claude not found (Claude Code may not be installed)" },
      { tool: "Codex", status: "manual", reason: "~/.codex not found (Codex may not be installed)" },
    ]);
  });

  it("honors CLAUDE_CONFIG_DIR and CODEX_HOME", async () => {
    const h = await home("cc", "cx");
    wireAgents(path.join(h, "wiki"), h, { CLAUDE_CONFIG_DIR: path.join(h, "cc"), CODEX_HOME: path.join(h, "cx") });
    expect(fs.existsSync(path.join(h, "cc", "CLAUDE.md"))).toBe(true);
    expect(fs.existsSync(path.join(h, "cx", "AGENTS.md"))).toBe(true);
  });
});
