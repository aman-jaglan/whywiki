import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { WikiError } from "./errors.js";
import { commitAll, commitFiles, gitInit } from "./git.js";
import { ASSETS_DIR, FOLDER, MARKER } from "./layout.js";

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
    return refreshOwnedFiles(root, home);
  }
  try {
    fs.cpSync(ASSETS_DIR, root, { recursive: true });
    fs.writeFileSync(path.join(root, "RULES.md"), renderRules(root, home));
    for (const folder of [...Object.values(FOLDER), "projects"]) {
      fs.mkdirSync(path.join(root, folder), { recursive: true });
      fs.writeFileSync(path.join(root, folder, ".gitkeep"), "");
    }
    fs.writeFileSync(path.join(root, MARKER), `${JSON.stringify({ version: 1 })}\n`);
    await gitInit(root);
    await commitAll(root, "init: whywiki");
  } catch (error) {
    fs.rmSync(root, { recursive: true, force: true });
    throw error;
  }
  return "created";
}

async function refreshOwnedFiles(root: string, home: string): Promise<InitStatus> {
  const owned: [string, string][] = [
    ["RULES.md", renderRules(root, home)],
    ...fs.readdirSync(path.join(ASSETS_DIR, "templates")).sort().map((f): [string, string] => [
      `templates/${f}`,
      fs.readFileSync(path.join(ASSETS_DIR, "templates", f), "utf8"),
    ]),
  ];
  const changed = owned.filter(([rel, content]) => {
    const file = path.join(root, rel);
    return !fs.existsSync(file) || fs.readFileSync(file, "utf8") !== content;
  });
  if (changed.length === 0) return "unchanged";
  for (const [rel, content] of changed) fs.writeFileSync(path.join(root, rel), content);
  const files = changed.map(([rel]) => rel);
  await commitFiles(root, files, `update: ${files.join(", ")}`);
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
    return { tool, status: upsertBlock(target, `${START}\n${body}\n${END}`), path: target };
  });
  results.push({ tool: "Cursor", status: "manual", reason: "Cursor keeps global rules in Settings → Rules" });
  return results;
}

// Shows paths under the home folder as ~/...
export function displayPath(p: string, home: string): string {
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

function renderRules(root: string, home: string): string {
  return fs.readFileSync(path.join(ASSETS_DIR, "RULES.md"), "utf8").replaceAll("{{WIKI}}", displayPath(root, home));
}

function upsertBlock(file: string, block: string): InitStatus {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, `${block}\n`);
    return "created";
  }
  const current = fs.readFileSync(file, "utf8");
  const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
  const trimmed = current.trimEnd();
  const next = pattern.test(current)
    ? current.replace(pattern, () => block)
    : `${trimmed ? `${trimmed}\n\n` : ""}${block}\n`;
  if (next === current) return "unchanged";
  fs.writeFileSync(file, next);
  return "updated";
}
