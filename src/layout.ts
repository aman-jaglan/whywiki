import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PAGE_TYPES = ["topic", "decision", "dropped", "open-loop", "plan", "meeting"] as const;
export type PageType = (typeof PAGE_TYPES)[number];

export const FOLDER: Record<PageType, string> = {
  topic: "topics",
  decision: "decisions",
  dropped: "dropped",
  "open-loop": "open-loops",
  plan: "plans",
  meeting: "meetings",
};

export const INDEX_SECTION: Record<PageType, string> = {
  topic: "Topics",
  decision: "Decisions",
  dropped: "Dropped",
  "open-loop": "Open loops",
  plan: "Plans",
  meeting: "Meetings",
};

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATED = /^\d{4}-\d{2}-\d{2}-/;
export const MARKER = ".whywiki";
export const ASSETS_DIR = fileURLToPath(new URL("../assets/", import.meta.url));
export const VERSION: string = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;

// Resolves the wiki folder from $WHYWIKI_ROOT or ~/wiki.
export function defaultRoot(env: NodeJS.ProcessEnv, home = os.homedir()): string {
  return env.WHYWIKI_ROOT ? path.resolve(env.WHYWIKI_ROOT) : path.join(home, "wiki");
}
