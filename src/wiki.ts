import fs from "node:fs";
import path from "node:path";
import { WikiError } from "./errors.js";
import { parseFrontmatter, stringifyFrontmatter } from "./frontmatter.js";
import { commitFiles } from "./git.js";
import { DATED, FOLDER, INDEX_SECTION, MARKER, PAGE_TYPES, SLUG, type PageType } from "./layout.js";
import { withLock } from "./lock.js";
import { isTeamWiki, teamPath, writeTeamFile } from "./team.js";
import { normalizeRemote } from "./remote.js";

export interface Project {
  name: string;
  description: string;
  repos: string[];
}

export interface SearchHit {
  path: string;
  title: string;
  excerpt: string;
}

export interface WriteInput {
  scope: string;
  type: string;
  slug: string;
  summary: string;
  content: string;
}

export interface WikiOptions {
  now?: () => Date;
  commit?: (dir: string, files: string[], message: string) => Promise<unknown>;
}

export class Wiki {
  private readonly team: boolean;
  private readonly now: () => Date;
  private readonly commit: (dir: string, files: string[], message: string) => Promise<unknown>;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(readonly root: string, options: WikiOptions = {}) {
    this.team = isTeamWiki(root);
    this.now = options.now ?? (() => new Date());
    this.commit = options.commit ?? commitFiles;
  }

  // Throws unless the root was created by whywiki.
  assertInitialized(): void {
    if (!fs.existsSync(path.join(this.root, MARKER))) {
      throw new WikiError(`No wiki at ${this.root}. Run "npx whywiki init" first.`);
    }
  }

  // Returns RULES.md followed by house-rules.md.
  readRules(): string {
    return `${this.read("RULES.md").trimEnd()}\n\n${this.read("house-rules.md")}`;
  }

  // Lists projects sorted by name.
  listProjects(): Project[] {
    if (this.team) return [];
    const dir = path.join(this.root, "projects");
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && SLUG.test(e.name) && fs.existsSync(path.join(dir, e.name, "index.md")))
      .map((e) => this.project(e.name))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  // Returns the project listing the given git remote, or null.
  findProject(remote: string): Project | null {
    const wanted = normalizeRemote(remote);
    return this.listProjects().find((p) => p.repos.some((r) => normalizeRemote(r) === wanted)) ?? null;
  }

  // Creates projects/<name>/ with the standard layout.
  createProject(input: { name: string; description?: string; repos?: string[] }): Promise<Project> {
    return this.exclusive(async () => {
      if (this.team) throw new WikiError("This repository has one team wiki. Use scope main.");
      const { name } = input;
      if (!SLUG.test(name)) {
        throw new WikiError(`Invalid project name "${name}". Use lowercase letters, digits and hyphens.`);
      }
      const dir = path.join(this.root, "projects", name);
      if (fs.existsSync(dir)) throw new WikiError(`Project "${name}" already exists.`);
      const project: Project = { name, description: oneLine(input.description ?? "") || name, repos: input.repos ?? [] };
      const mainIndex = this.abs("index.md");
      const mainLog = this.abs("log.md");
      const keeps = Object.values(FOLDER).map((folder) => path.join(dir, folder, ".gitkeep"));
      const projectIndexFile = path.join(dir, "index.md");
      const projectLog = path.join(dir, "log.md");
      await this.transaction([mainIndex, mainLog, projectIndexFile, projectLog, ...keeps], `project: ${name} — created`, () => {
        for (const keep of keeps) {
          fs.mkdirSync(path.dirname(keep), { recursive: true });
          fs.writeFileSync(keep, "");
        }
        fs.writeFileSync(projectIndexFile, projectIndex(project));
        fs.writeFileSync(projectLog, `# ${name} log\n`);
        upsertIndexLine(mainIndex, "Projects", `projects/${name}/index`, project.description);
        this.appendLog(mainLog, "project", name, "created");
      }, dir);
      return project;
    });
  }

  // Searches pages by keywords; scope is all, main or project:<name>.
  search(query: string, scope = "all"): SearchHit[] {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) throw new WikiError("Search query is empty.");
    const scored = this.scopeFiles(scope).flatMap((rel) => {
      const text = this.read(rel);
      const lower = text.toLowerCase();
      const found = terms.filter((t) => lower.includes(t));
      if (found.length === 0) return [];
      const occurrences = found.reduce((n, t) => n + lower.split(t).length - 1, 0);
      const line = text.split("\n").find((l) => found.some((t) => l.toLowerCase().includes(t))) ?? "";
      return [{ score: found.length * 1000 + occurrences, hit: { path: rel, title: title(text, rel), excerpt: line.trim().slice(0, 200) } }];
    });
    return scored
      .sort((a, b) => b.score - a.score || a.hit.path.localeCompare(b.hit.path))
      .slice(0, 20)
      .map((s) => s.hit);
  }

  // Returns a page's content by path relative to the root.
  readPage(page: string): string {
    const rel = `${page.trim().replace(/^\[\[|\]\]$/g, "").replace(/^\/+/, "").replace(/\.md$/, "")}.md`;
    const inside = path.relative(this.root, path.resolve(this.root, rel));
    if (
      rel.split(/[\\/]/).some((part) => part === "" || part === ".." || part.startsWith(".")) ||
      inside.startsWith("..") ||
      path.isAbsolute(inside)
    ) {
      throw new WikiError(`Invalid page path "${page}".`);
    }
    if (!fs.existsSync(this.abs(rel))) throw new WikiError(`Page "${rel}" not found.`);
    return this.read(rel);
  }

  // Validates and writes a page, updates index and log, and commits.
  writePage(input: WriteInput): Promise<{ path: string }> {
    return this.exclusive(async () => {
      const prefix = this.scopePrefix(input.scope);
      const summary = oneLine(input.summary);
      if (!summary) throw new WikiError("Summary is required.");
      const logFile = this.abs(`${prefix}log.md`);
      if (input.type === "house-rules") {
        if (prefix !== "") throw new WikiError('house-rules is main-only. Use scope "main".');
        const file = this.abs("house-rules.md");
        if (this.team) {
          writeTeamFile(this.root, "house-rules.md", withNewline(input.content));
          return { path: "house-rules.md" };
        }
        await this.transaction([file, logFile], `house-rules: ${summary}`, () => {
          fs.writeFileSync(file, withNewline(input.content));
          this.appendLog(logFile, "house-rules", "house-rules", summary);
        });
        return { path: "house-rules.md" };
      }
      if (!isPageType(input.type)) {
        throw new WikiError(`Unknown type "${input.type}". Use one of: ${[...PAGE_TYPES, "house-rules"].join(", ")}.`);
      }
      const type = input.type;
      if (type === "meeting" && prefix !== "") throw new WikiError('meeting is main-only. Use scope "main".');
      if (!SLUG.test(input.slug.replace(DATED, ""))) {
        throw new WikiError(`Invalid slug "${input.slug}". Use lowercase letters, digits and hyphens.`);
      }
      const name = this.pageName(type, prefix, input.slug);
      const missing = this.requiredSections(type).filter((s) => !hasHeading(input.content, s));
      if (missing.length > 0) {
        throw new WikiError(`Missing sections for ${type}: ${missing.map((s) => `## ${s}`).join(", ")}.`);
      }
      const rel = `${prefix}${FOLDER[type]}/${name}.md`;
      const file = this.abs(rel);
      if (this.team) {
        writeTeamFile(this.root, rel, withNewline(input.content));
        return { path: rel };
      }
      const indexFile = this.abs(`${prefix}index.md`);
      await this.transaction([file, indexFile, logFile], `${type}: ${name} — ${summary}`, () => {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, withNewline(input.content));
        upsertIndexLine(indexFile, INDEX_SECTION[type], rel.replace(/\.md$/, ""), summary);
        this.appendLog(logFile, type, name, summary);
      });
      return { path: rel };
    });
  }

  private pageName(type: PageType, prefix: string, slug: string): string {
    if (type === "topic" || DATED.test(slug)) return slug;
    const dir = this.abs(`${prefix}${FOLDER[type]}`);
    const existing = fs.existsSync(dir)
      ? fs.readdirSync(dir).find((f) => DATED.test(f) && f.replace(DATED, "") === `${slug}.md`)
      : undefined;
    if (existing) {
      const dated = existing.replace(/\.md$/, "");
      throw new WikiError(
        `A ${type} "${slug}" already exists at ${prefix}${FOLDER[type]}/${existing}. Pass slug "${dated}" to update it, or pick a new slug.`,
      );
    }
    return `${this.today()}-${slug}`;
  }

  private project(name: string): Project {
    const { data } = parseFrontmatter(this.read(`projects/${name}/index.md`));
    const repos = data.repos ?? [];
    return {
      name,
      description: typeof data.description === "string" ? data.description : name,
      repos: Array.isArray(repos) ? repos : [repos],
    };
  }

  private scopePrefix(scope: string): string {
    if (scope === "main") return "";
    if (this.team) throw new WikiError("This repository has one team wiki. Use scope main.");
    const match = /^project:(.+)$/.exec(scope);
    if (!match) throw new WikiError(`Invalid scope "${scope}". Use "main" or "project:<name>".`);
    const name = match[1];
    if (!SLUG.test(name) || !fs.existsSync(this.abs(`projects/${name}/index.md`))) {
      throw new WikiError(`Unknown project "${name}".`);
    }
    return `projects/${name}/`;
  }

  private scopeFiles(scope: string): string[] {
    if (scope === "all") {
      return [
        ...this.scopeFiles("main"),
        ...this.listProjects().flatMap((p) => this.scopeFiles(`project:${p.name}`)),
      ];
    }
    const prefix = this.scopePrefix(scope);
    const top = prefix === "" ? ["index.md", "house-rules.md"] : ["index.md"];
    const files = top.map((f) => `${prefix}${f}`).filter((rel) => fs.existsSync(this.abs(rel)));
    for (const folder of Object.values(FOLDER)) {
      const dir = this.abs(`${prefix}${folder}`);
      if (!fs.existsSync(dir)) continue;
      for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
        files.push(`${prefix}${folder}/${f}`);
      }
    }
    return files;
  }

  private requiredSections(type: PageType): string[] {
    return this.read(`templates/${type}.md`)
      .split("\n")
      .map((l) => /^## (.+?)\s*$/.exec(l)?.[1])
      .filter((s): s is string => Boolean(s));
  }

  private async transaction(files: string[], message: string, change: () => void, createdDir?: string): Promise<void> {
    const before = files.map((f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null));
    try {
      change();
      await this.commit(this.root, files.map((f) => path.relative(this.root, f).split(path.sep).join("/")), message);
    } catch (error) {
      files.forEach((f, i) => {
        const old = before[i];
        if (old === null) fs.rmSync(f, { force: true });
        else fs.writeFileSync(f, old);
      });
      if (createdDir) fs.rmSync(createdDir, { recursive: true, force: true });
      throw error;
    }
  }

  private exclusive<T>(task: () => Promise<T>): Promise<T> {
    const locked = () => withLock(this.root, task);
    const run = this.queue.then(locked, locked);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private appendLog(file: string, type: string, slug: string, summary: string): void {
    const current = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    fs.writeFileSync(file, `${current.trimEnd()}\n\n## [${this.today()}] ${type} | ${slug} — ${summary}\n`);
  }

  private today(): string {
    const d = this.now();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  private abs(rel: string): string {
    return this.team ? teamPath(this.root, rel) : path.join(this.root, ...rel.split("/"));
  }

  private read(rel: string): string {
    return fs.readFileSync(this.abs(rel), "utf8");
  }
}

function isPageType(type: string): type is PageType {
  return (PAGE_TYPES as readonly string[]).includes(type);
}

function hasHeading(content: string, section: string): boolean {
  return content.split("\n").some((l) => l.trim() === `## ${section}`);
}

function oneLine(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function withNewline(text: string): string {
  return text.endsWith("\n") ? text : `${text}\n`;
}

function title(text: string, rel: string): string {
  return /^# (.+)$/m.exec(text)?.[1].trim() ?? rel;
}

function projectIndex(p: Project): string {
  const sections = Object.values(INDEX_SECTION).map((s) => `## ${s}\n`).join("\n");
  return `${stringifyFrontmatter({ project: p.name, description: p.description, repos: p.repos })}\n# ${p.name}\n\n${sections}`;
}

function upsertIndexLine(file: string, section: string, target: string, summary: string): void {
  const line = `- [[${target}]] — ${summary}`;
  const lines = fs.readFileSync(file, "utf8").split("\n");
  const existing = lines.findIndex((l) => l.startsWith(`- [[${target}]]`));
  if (existing >= 0) {
    lines[existing] = line;
  } else {
    let heading = lines.findIndex((l) => l.trim() === `## ${section}`);
    if (heading < 0) {
      lines.push("", `## ${section}`);
      heading = lines.length - 1;
    }
    lines.splice(heading + 1, 0, line);
  }
  fs.writeFileSync(file, lines.join("\n"));
}
