import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { WikiError } from "./errors.js";
import { commitAll, commitFiles, gitInit } from "./git.js";
import { withLock } from "./lock.js";
import { isTeamWiki, repoRoot, teamPath, writeTeamFile } from "./team.js";
import { ASSETS_DIR, FOLDER, MARKER, VERSION } from "./layout.js";

const START = "<!-- whywiki:start -->";
const END = "<!-- whywiki:end -->";

export type InitStatus = "created" | "updated" | "unchanged";

export interface AgentResult {
  tool: string;
  status: InitStatus | "manual";
  path?: string;
  reason?: string;
}

// Creates the wiki as a git repo, or refreshes whywiki's own files in an existing one.
export async function initWiki(root: string, home = os.homedir()): Promise<InitStatus> {
  if (fs.existsSync(root)) {
    if (!fs.existsSync(path.join(root, MARKER))) {
      throw new WikiError(`${root} already exists and was not created by whywiki. Nothing was changed.`);
    }
    if (isTeamWiki(root)) throw new WikiError("Use init --team to update this repository’s team wiki.");
    return refreshOwnedFiles(root, displayPath(root, home), "personal");
  }
  await createWiki(root, displayPath(root, home), "personal");
  return "created";
}

type WikiMode = "personal" | "team";

async function createWiki(root: string, shown: string, mode: WikiMode): Promise<void> {
  const parent = path.dirname(root);
  fs.mkdirSync(parent, { recursive: true });
  const stage = fs.mkdtempSync(path.join(parent, ".whywiki-init-"));
  try {
    fs.cpSync(path.join(ASSETS_DIR, "templates"), path.join(stage, "templates"), { recursive: true });
    fs.copyFileSync(path.join(ASSETS_DIR, "house-rules.md"), path.join(stage, "house-rules.md"));
    fs.writeFileSync(path.join(stage, "RULES.md"), renderRules(shown, mode));
    const folders: string[] = Object.values(FOLDER);
    if (mode === "personal") folders.push("projects");
    for (const folder of folders) {
      fs.mkdirSync(path.join(stage, folder));
      fs.writeFileSync(path.join(stage, folder, ".gitkeep"), "");
    }
    const marker = mode === "team" ? { version: 1, mode } : { version: 1 };
    fs.writeFileSync(path.join(stage, MARKER), JSON.stringify(marker) + "\n");
    if (mode === "personal") {
      for (const file of ["index.md", "log.md"]) fs.copyFileSync(path.join(ASSETS_DIR, file), path.join(stage, file));
      await gitInit(stage);
      await commitAll(stage, "init: whywiki");
    } else {
      fs.writeFileSync(path.join(stage, ".gitignore"), ".whywiki.lock\n.whywiki-write-*\n");
      const index = ["# Team wiki", "", "Search the wiki using the command in [RULES.md](./RULES.md).", "",
        ...folders.map(folder => `- [${folder}](./${folder}/)`)];
      fs.writeFileSync(path.join(stage, "index.md"), index.join("\n") + "\n");
    }
    fs.renameSync(stage, root);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

async function refreshOwnedFiles(root: string, shown: string, mode: WikiMode): Promise<InitStatus> {
  const owned: [string, string][] = [
    ["RULES.md", renderRules(shown, mode)],
    ...fs.readdirSync(path.join(ASSETS_DIR, "templates")).sort().map((f): [string, string] => [
      `templates/${f}`,
      fs.readFileSync(path.join(ASSETS_DIR, "templates", f), "utf8"),
    ]),
  ];
  const changed = owned.filter(([rel, content]) => {
    const file = mode === "team" ? teamPath(root, rel) : path.join(root, rel);
    return !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content;
  });
  if (changed.length === 0) return "unchanged";
  for (const [rel, content] of changed) {
    if (mode === "team") writeTeamFile(root, rel, content);
    else fs.writeFileSync(path.join(root, rel), content);
  }
  const files = changed.map(([rel]) => rel);
  if (mode === "personal") await commitFiles(root, files, `update: ${files.join(", ")}`);
  return "updated";
}

// The line to paste into tools whose instructions whywiki cannot edit.
export function agentInstruction(rulesPath: string): string {
  return `Before every task, read ${rulesPath} and follow it.`;
}

// Loads the rules into each installed agent's global instructions file.
export function wireAgents(root: string, home: string, env: NodeJS.ProcessEnv): AgentResult[] {
  const shown = (file: string) => displayPath(path.join(root, file), home);
  const targets = [
    {
      tool: "Claude Code",
      dir: env.CLAUDE_CONFIG_DIR ?? path.join(home, ".claude"),
      file: "CLAUDE.md",
      body: `@${shown("RULES.md")}\n@${shown("house-rules.md")}`,
    },
    {
      tool: "Codex",
      dir: env.CODEX_HOME ?? path.join(home, ".codex"),
      file: "AGENTS.md",
      body: fs.readFileSync(path.join(root, "RULES.md"), "utf8").trimEnd(),
    },
  ];
  const results: AgentResult[] = targets.map(({ tool, dir, file, body }) => {
    if (!fs.existsSync(dir)) {
      return { tool, status: "manual", reason: `${displayPath(dir, home)} not found (${tool} may not be installed)` };
    }
    const target = path.join(dir, file);
    const edit = planBlock(target, `${START}\n${body}\n${END}`);
    if (edit.status !== "unchanged") fs.writeFileSync(target, edit.content);
    return { tool, status: edit.status, path: target };
  });
  results.push({ tool: "Cursor", status: "manual", reason: "Cursor keeps global rules in Settings → Rules" });
  return results;
}

// Shows paths under the home folder as ~/...
export function displayPath(p: string, home: string): string {
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

function renderRules(shown: string, mode: WikiMode): string {
  const workspace = fs.readFileSync(path.join(ASSETS_DIR, "protocol", `${mode}.md`), "utf8").trimEnd();
  return fs.readFileSync(path.join(ASSETS_DIR, "RULES.md"), "utf8")
    .replace("{{WIKI}}", () => shown)
    .replace("{{WORKSPACE_RULES}}", () => workspace)
    .replace("{{COMMAND}}", mode === "team" ? `npx -y whywiki@${VERSION} <command> --root ./wiki` : "npx -y whywiki <command>");
}

function planBlock(file: string, block: string): { file: string; status: InitStatus; content: string } {
  if (!fs.existsSync(file)) return { file, status: "created", content: block + "\n" };
  const current = fs.readFileSync(file, "utf8");
  const start = current.indexOf(START);
  const end = current.indexOf(END);
  let content: string;
  if (start === -1 && end === -1) {
    const separator = !current || current.endsWith("\n\n") ? "" : current.endsWith("\n") ? "\n" : "\n\n";
    content = current + separator + block + "\n";
  } else {
    if (start === -1 || end < start || start !== current.lastIndexOf(START) || end !== current.lastIndexOf(END)) {
      throw new WikiError(`Repair the incomplete or duplicate whywiki instruction block in ${file} before setup.`);
    }
    content = current.slice(0, start) + block + current.slice(end + END.length);
  }
  return { file, status: content === current ? "unchanged" : "updated", content };
}

const TEAM_INSTRUCTIONS = `${START}
For work in this repository, read wiki/RULES.md and wiki/house-rules.md before each task.
Use this checkout's wiki for team work. Follow its read and write protocols.
${END}`;

function teamAgentFile(repo: string, name: string): string {
  const file = path.join(repo, name);
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat || stat.isFile()) return file;
  if (stat.isSymbolicLink()) {
    const target = fs.realpathSync(file);
    if (["AGENTS.md", "CLAUDE.md"].some(n => target === path.join(repo, n))) return target;
  }
  throw new WikiError(`Team setup needs a project instruction file at ${file}.`);
}

// An ignored setup file would disappear from the next teammate's clone.
function checkSharedFiles(repo: string): void {
  const files = [
    "AGENTS.md", "CLAUDE.md", `wiki/${MARKER}`, "wiki/index.md", "wiki/.gitignore", "wiki/RULES.md", "wiki/house-rules.md",
    ...Object.values(FOLDER).map(folder => `wiki/${folder}/.gitkeep`),
    ...fs.readdirSync(path.join(ASSETS_DIR, "templates")).map(file => `wiki/templates/${file}`),
  ];
  const result = spawnSync("git", ["-C", repo, "check-ignore", "--stdin", "-z"], {
    input: files.join("\0") + "\0", encoding: "utf8",
  });
  if (result.error) throw result.error;
  if (result.status === 1) return;
  if (result.status !== 0) throw new WikiError(result.stderr.trim() || "Could not check Git ignore rules.");
  throw new WikiError("Git ignores team setup files: " + result.stdout.split("\0").filter(Boolean).join(", ") +
    ". Update the ignore rules or explicitly track these files before sharing the wiki.");
}

// Team pages travel with the containing repository, including when cloned as a worktree.
export async function initTeam(cwd: string): Promise<string> {
  const repo = repoRoot(cwd);
  if (!repo) throw new WikiError("Run whywiki init --team inside the Git repository your team shares.");
  return withLock(repo, async () => {
    const agents = new Set(["AGENTS.md", "CLAUDE.md"].map(name => teamAgentFile(repo, name)));
    const edits = [...agents].map(file => planBlock(file, TEAM_INSTRUCTIONS));
    const root = teamPath(path.join(repo, "wiki"), "");
    checkSharedFiles(repo);
    if (fs.existsSync(root)) {
      if (!isTeamWiki(root)) throw new WikiError("wiki/ already exists and is not a whywiki team wiki.");
      await refreshOwnedFiles(root, "wiki/", "team");
    } else {
      await createWiki(root, "wiki/", "team");
    }
    for (const edit of edits) {
      if (edit.status !== "unchanged") writeTeamFile(repo, path.basename(edit.file), edit.content);
    }
    return repo;
  });
}
