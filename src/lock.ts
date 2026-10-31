import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { WikiError } from "./errors.js";

export const LOCK = ".whywiki.lock";
const STALE_MS = 30_000;
const WAIT_MS = 10_000;

// Runs a task while holding a lock file shared by every process using the wiki.
export async function withLock<T>(root: string, task: () => Promise<T>): Promise<T> {
  const file = path.join(root, LOCK);
  const deadline = Date.now() + WAIT_MS;
  for (;;) {
    try {
      fs.writeFileSync(file, String(process.pid), { flag: "wx" });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      const held = fs.statSync(file, { throwIfNoEntry: false });
      if (held && Date.now() - held.mtimeMs > STALE_MS) {
        fs.rmSync(file, { force: true });
        continue;
      }
      if (Date.now() > deadline) throw new WikiError("The wiki is busy with another write. Try again.");
      await sleep(25);
    }
  }
  try {
    return await task();
  } finally {
    fs.rmSync(file, { force: true });
  }
}
