import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "../src/cli.js";
import { tempDir, template } from "./helpers.js";

const git = (repo: string, ...args: string[]) => execFileSync("git", [
  "-C", repo, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.org",
  "-c", "commit.gpgsign=false", "-c", "core.hooksPath=/dev/null", ...args,
], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

function repository() {
  const root = tempDir();
  git(root, "init", "-b", "main");
  return root;
}

function client(cwd: string, home = tempDir(), env: NodeJS.ProcessEnv = {}) {
  return async (args: string[], stdin = "") => {
    const output: string[] = [], errors: string[] = [];
    const code = await run(args, { cwd, home, env, readStdin: async () => stdin,
      stdout: text => output.push(text), stderr: text => errors.push(text) });
    return { code, output: output.join("\n"), error: errors.join("\n") };
  };
}

describe("team wiki onboarding", () => {
  it("shares a decision and the protocol through a normal clone without personal setup", async () => {
    const repo = repository();
    const home = tempDir();
    const owner = client(repo, home);
    fs.mkdirSync(path.join(repo, "src"));
    fs.writeFileSync(path.join(repo, "AGENTS.md"), "# Project instructions\n");
    fs.writeFileSync(path.join(repo, "src", ".keep"), "");
    expect((await client(path.join(repo, "src"), home)(["init", "--team"])).code).toBe(0);
    expect(fs.readdirSync(home)).toEqual([]);
    for (const file of ["AGENTS.md", "CLAUDE.md"]) {
      expect(fs.readFileSync(path.join(repo, file), "utf8")).toContain("wiki/RULES.md");
    }
    expect(fs.readFileSync(path.join(repo, "AGENTS.md"), "utf8")).toMatch(/^# Project instructions/);
    expect(fs.existsSync(path.join(repo, "wiki", ".git"))).toBe(false);
    git(repo, "add", ".");
    git(repo, "commit", "-m", "Set up the team wiki");
    expect((await owner(["init", "--team"])).code).toBe(0);
    expect(git(repo, "status", "--porcelain")).toBe("");
    const page = await owner(["write", "--scope", "main", "--type", "decision", "--slug", "annual-billing",
      "--summary", "Annual billing"], template("decision", "\nWe bill annually because manual invoices are expensive.\n"));
    expect(page.code, page.error).toBe(0);
    const { path: rel } = JSON.parse(page.output);
    expect(git(repo, "status", "--porcelain")).toBe("?? wiki/" + rel);
    git(repo, "add", "wiki");
    git(repo, "commit", "-m", "Record the billing decision");
    const clone = path.join(tempDir(), "clone");
    git(repo, "clone", "--quiet", repo, clone);
    const teammate = client(path.join(clone, "src"));
    const search = await teammate(["search", "manual invoices"]);
    expect(search.code, search.error).toBe(0);
    expect(JSON.parse(search.output).map((hit: {path: string}) => hit.path)).toContain(rel);
    expect((await teammate(["read", rel])).output).toContain("because manual invoices are expensive");
    expect((await teammate(["rules"])).output).toContain("team");
    expect(git(clone, "status", "--porcelain")).toBe("");
  });

  it("preserves a foreign wiki and refuses setup outside a repository", async () => {
    const repo = repository();
    fs.mkdirSync(path.join(repo, "wiki"));
    fs.writeFileSync(path.join(repo, "wiki", "keep.md"), "owned by the team");
    expect((await client(repo)(["init", "--team"])).code).toBe(1);
    expect(fs.readdirSync(path.join(repo, "wiki"))).toEqual(["keep.md"]);
    expect(fs.existsSync(path.join(repo, "AGENTS.md"))).toBe(false);
    expect((await client(tempDir())(["init", "--team"])).code).toBe(1);
  });

  it("keeps independent decisions mergeable across branches and worktrees", async () => {
    const repo = repository();
    await client(repo)(["init", "--team"]);
    git(repo, "add", ".");
    git(repo, "commit", "-m", "Enable team wiki");
    const linked = path.join(tempDir(), "second");
    git(repo, "worktree", "add", "-b", "second-decision", linked);
    for (const [cwd, slug] of [[repo, "billing"], [linked, "renewals"]]) {
      const result = await client(cwd)(["write", "--scope", "main", "--type", "decision",
        "--slug", slug, "--summary", slug], template("decision", slug));
      expect(result.code, result.error).toBe(0);
      git(cwd, "add", ".");
      git(cwd, "commit", "-m", slug);
    }
    git(repo, "merge", "--no-edit", "second-decision");
    const pages = fs.readdirSync(path.join(repo, "wiki", "decisions")).filter(file => file.endsWith(".md"));
    expect(pages).toHaveLength(2);
    expect(git(repo, "status", "--porcelain")).toBe("");
  });

  it("honors an explicit wiki and stops discovery at a nested repo", async () => {
    const repo = repository();
    const home = tempDir();
    const personalRoot = path.join(home, "wiki");
    const owner = client(repo, home);
    await owner(["init"]);
    await owner(["init", "--team"]);
    fs.writeFileSync(path.join(personalRoot, "house-rules.md"), "private house rule");
    fs.writeFileSync(path.join(repo, "wiki", "house-rules.md"), "shared house rule");
    expect((await owner(["rules"])).output).toContain("shared house rule");
    expect((await owner(["rules"])).output).not.toContain("private house rule");
    expect((await owner(["rules", "--root", personalRoot])).output).toContain("private house rule");
    const overridden = client(repo, home, { WHYWIKI_ROOT: personalRoot });
    expect((await overridden(["rules"])).output).toContain("private house rule");
    expect((await overridden(["rules", "--root", "./wiki"])).output).toContain("shared house rule");
    const nested = path.join(repo, "separate");
    fs.mkdirSync(nested);
    git(nested, "init");
    expect((await client(nested, home)(["rules"])).output).toContain("private house rule");
  });

  it("preserves linked project instructions and refuses links outside the repo before setup", async () => {
    const repo = repository();
    const owner = client(repo);
    const privateFile = path.join(tempDir(), "instructions.md");
    fs.writeFileSync(privateFile, "personal rules");
    fs.symlinkSync(privateFile, path.join(repo, "CLAUDE.md"));
    expect((await owner(["init", "--team"])).code).toBe(1);
    expect(fs.existsSync(path.join(repo, "wiki"))).toBe(false);
    expect(fs.readFileSync(privateFile, "utf8")).toBe("personal rules");
    fs.unlinkSync(path.join(repo, "CLAUDE.md"));
    fs.writeFileSync(path.join(repo, "AGENTS.md"), "existing instruction  \n\n");
    fs.symlinkSync("AGENTS.md", path.join(repo, "CLAUDE.md"));
    expect((await owner(["init", "--team"])).code).toBe(0);
    const rules = fs.readFileSync(path.join(repo, "CLAUDE.md"), "utf8");
    expect(rules.startsWith("existing instruction  \n\n")).toBe(true);
    expect(rules.match(/whywiki:start/g)).toHaveLength(1);
  });

  it("identifies ignored setup files before reporting a shareable wiki", async () => {
    const repo = repository();
    fs.writeFileSync(path.join(repo, ".gitignore"), "wiki/.whywiki\n");
    const result = await client(repo)(["init", "--team"]);
    expect(result.error).toContain("wiki/.whywiki");
    expect(result.code).toBe(1);
    expect(fs.existsSync(path.join(repo, "wiki"))).toBe(false);
  });

  it("preserves project instructions when an existing managed block is incomplete", async () => {
    const repo = repository();
    const file = path.join(repo, "CLAUDE.md");
    const original = "<!-- whywiki:start -->\nInstructions written by the team\n";
    fs.writeFileSync(file, original);
    expect((await client(repo)(["init", "--team"])).code).toBe(1);
    expect(fs.readFileSync(file, "utf8")).toBe(original);
    expect(fs.existsSync(path.join(repo, "AGENTS.md"))).toBe(false);
    expect(fs.existsSync(path.join(repo, "wiki"))).toBe(false);
  });
});
