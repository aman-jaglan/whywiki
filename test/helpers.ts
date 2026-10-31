import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import * as git from "isomorphic-git";
import { initWiki } from "../src/init.js";
import { ASSETS_DIR } from "../src/layout.js";
import { Wiki, type WikiOptions } from "../src/wiki.js";

export function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), "whywiki-"));
}

export async function freshWiki(options: WikiOptions = {}): Promise<Wiki> {
  const root = path.join(tempDir(), "wiki");
  await initWiki(root);
  return new Wiki(root, { now: () => new Date(2026, 9, 31), ...options });
}

export function template(type: string, extra = ""): string {
  return fs.readFileSync(path.join(ASSETS_DIR, "templates", `${type}.md`), "utf8") + extra;
}

export function read(root: string, rel: string): string {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

export async function commits(root: string): Promise<string[]> {
  return (await git.log({ fs, dir: root })).map((c) => c.commit.message.trim());
}
