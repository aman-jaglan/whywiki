import { z } from "zod";
import { WikiError } from "./errors.js";
import type { Wiki } from "./wiki.js";

export interface Operation {
  description: string;
  input: z.ZodRawShape;
  run: (wiki: Wiki, args: any) => unknown;
}

export const OPERATIONS: Record<string, Operation> = {
  read_rules: {
    description: "Read the wiki rules and house rules. Call before every task.",
    input: {},
    run: (w) => w.readRules(),
  },
  list_projects: {
    description: "List projects with description and repos.",
    input: {},
    run: (w) => w.listProjects(),
  },
  find_project: {
    description: "Find the project that lists a git remote URL. Returns null when none does.",
    input: { remote: z.string() },
    run: (w, a) => w.findProject(a.remote),
  },
  create_project: {
    description: "Create a project folder for a repo.",
    input: { name: z.string(), description: z.string().optional(), repos: z.array(z.string()).optional() },
    run: (w, a) => w.createProject(a),
  },
  search: {
    description: "Search pages by keywords. scope: all (default), main, or project:<name>.",
    input: { query: z.string(), scope: z.string().optional() },
    run: (w, a) => w.search(a.query, a.scope),
  },
  read_page: {
    description: "Read a page by path relative to the wiki root, e.g. decisions/2026-10-31-use-git.",
    input: { path: z.string() },
    run: (w, a) => w.readPage(a.path),
  },
  write_page: {
    description:
      "Write a page following templates/<type>.md. Personal writes are committed to the logbook. Team pages are saved in the checkout for normal Git review. type: topic, decision, dropped, open-loop, plan, meeting, house-rules. scope: main or project:<name>.",
    input: { scope: z.string(), type: z.string(), slug: z.string(), summary: z.string(), content: z.string() },
    run: (w, a) => w.writePage(a),
  },
};

// Validates input, runs one operation, and formats its result as text.
export async function callOperation(wiki: Wiki, name: string, args: unknown): Promise<string> {
  const op = OPERATIONS[name];
  if (!op) throw new WikiError(`Unknown operation "${name}".`);
  wiki.assertInitialized();
  const parsed = z.object(op.input).strict().safeParse(args ?? {});
  if (!parsed.success) {
    throw new WikiError(parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "));
  }
  const result = await op.run(wiki, parsed.data);
  return typeof result === "string" ? result : JSON.stringify(result, null, 2);
}
