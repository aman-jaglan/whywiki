import fs from "node:fs";
import path from "node:path";
import * as git from "isomorphic-git";

const author = { name: "whywiki", email: "whywiki@localhost" };

// Creates a git repository with a main branch.
export async function gitInit(dir: string): Promise<void> {
  await git.init({ fs, dir, defaultBranch: "main" });
}

// Stages every change in the working tree and commits it.
export async function commitAll(dir: string, message: string): Promise<string> {
  for (const [filepath, head, workdir, stage] of await git.statusMatrix({ fs, dir })) {
    if (workdir === 0) {
      if (head !== 0 || stage !== 0) await git.remove({ fs, dir, filepath });
    } else if (!(head === 1 && workdir === 1 && stage === 1)) {
      await git.add({ fs, dir, filepath });
    }
  }
  return git.commit({ fs, dir, message, author });
}

// Stages only the given root-relative paths and commits them.
export async function commitFiles(dir: string, files: string[], message: string): Promise<string> {
  for (const filepath of files) {
    if (fs.existsSync(path.join(dir, filepath))) await git.add({ fs, dir, filepath });
    else await git.remove({ fs, dir, filepath });
  }
  return git.commit({ fs, dir, message, author });
}
