import fs from "node:fs";
import path from "node:path";
import { WikiError } from "./errors.js";
import { commitAll, gitInit } from "./git.js";
import { ASSETS_DIR, FOLDER, MARKER } from "./layout.js";

const START = "<!-- whywiki:start -->";
const END = "<!-- whywiki:end -->";

export interface AgentResult {
  tool: string;
  status: "created" | "updated" | "unchanged" | "manual";
  path?: string;
  reason?: string;
}

// Creates the wiki folder as a git repo; returns false when it already exists.
export async function initWiki(root: string): Promise<boolean> {
  if (fs.existsSync(root)) {
    if (fs.existsSync(path.join(root, MARKER))) return false;
    throw new WikiError(`${root} already exists and was not created by whywiki. Nothing was changed.`);
  }
  fs.cpSync(ASSETS_DIR, root, { recursive: true });
  for (const folder of [...Object.values(FOLDER), "projects"]) {
    fs.mkdirSync(path.join(root, folder), { recursive: true });
    fs.writeFileSync(path.join(root, folder, ".gitkeep"), "");
  }
  fs.writeFileSync(path.join(root, MARKER), `${JSON.stringify({ version: 1 })}\n`);
  await gitInit(root);
  await commitAll(root, "init: whywiki");
  return true;
}

// The one line every agent needs.
export function agentInstruction(rulesPath: string): string {
  return `Before non-trivial work, read ${rulesPath} and follow it.`;
}

// Adds the whywiki block to each installed agent's global instructions file.
export function wireAgents(root: string, home: string, env: NodeJS.ProcessEnv): AgentResult[] {
  const block = `${START}\n${agentInstruction(displayPath(path.join(root, "RULES.md"), home))}\n${END}`;
  const targets = [
    { tool: "Claude Code", dir: env.CLAUDE_CONFIG_DIR ?? path.join(home, ".claude"), file: "CLAUDE.md" },
    { tool: "Codex", dir: env.CODEX_HOME ?? path.join(home, ".codex"), file: "AGENTS.md" },
  ];
  const results: AgentResult[] = targets.map(({ tool, dir, file }) => {
    if (!fs.existsSync(dir)) {
      return { tool, status: "manual", reason: `${displayPath(dir, home)} not found (${tool} may not be installed)` };
    }
    const target = path.join(dir, file);
    return { tool, status: upsertBlock(target, block), path: target };
  });
  results.push({ tool: "Cursor", status: "manual", reason: "Cursor keeps global rules in Settings → Rules" });
  return results;
}

// Shows paths under the home folder as ~/...
export function displayPath(p: string, home: string): string {
  return p === home || p.startsWith(home + path.sep) ? `~${p.slice(home.length)}` : p;
}

function upsertBlock(file: string, block: string): AgentResult["status"] {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, `${block}\n`);
    return "created";
  }
  const current = fs.readFileSync(file, "utf8");
  const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
  const trimmed = current.trimEnd();
  const next = pattern.test(current)
    ? current.replace(pattern, block)
    : `${trimmed ? `${trimmed}\n\n` : ""}${block}\n`;
  if (next === current) return "unchanged";
  fs.writeFileSync(file, next);
  return "updated";
}
