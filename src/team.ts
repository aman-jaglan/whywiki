import fs from "node:fs";
import path from "node:path";
import { WikiError } from "./errors.js";
import { MARKER } from "./layout.js";

export function repoRoot(cwd: string): string | undefined {
  let dir = fs.realpathSync(cwd);
  for (;;) {
    if (fs.existsSync(path.join(dir, ".git"))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// Shared checkouts can contain symlinks. Keep reads and writes inside the wiki.
export function teamPath(root: string, rel: string): string {
  root = path.resolve(root);
  const file = path.resolve(root, rel);
  if (file !== root && !file.startsWith(root + path.sep)) throw new WikiError(`Invalid team wiki path: ${rel}`);
  for (let current = file; ; current = path.dirname(current)) {
    if (fs.lstatSync(current, { throwIfNoEntry: false })?.isSymbolicLink()) {
      throw new WikiError(`Team wiki path is a symbolic link: ${current}`);
    }
    if (current === root) break;
  }
  return file;
}

export function isTeamWiki(root: string): boolean {
  const file = path.join(root, MARKER);
  const stat = fs.lstatSync(file, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isFile()) throw new WikiError(`Expected a regular wiki marker at ${file}.`);
  const marker = JSON.parse(fs.readFileSync(file, "utf8"));
  if (marker.mode === undefined && marker.version === 1) return false;
  if (marker.mode !== "team" || marker.version !== 1) throw new WikiError(`Unrecognized wiki marker at ${file}.`);
  teamPath(root, MARKER);
  return true;
}

export function discoverTeam(cwd: string): string | undefined {
  const repo = repoRoot(cwd);
  if (!repo) return undefined;
  const root = path.join(repo, "wiki");
  return isTeamWiki(root) ? root : undefined;
}

export function writeTeamFile(root: string, rel: string, content: string): void {
  const file = teamPath(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const stage = fs.mkdtempSync(path.join(path.dirname(file), ".whywiki-write-"));
  try {
    const staged = path.join(stage, "file");
    fs.writeFileSync(staged, content, { mode: fs.statSync(file, { throwIfNoEntry: false })?.mode });
    fs.renameSync(staged, file);
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
