import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { agentInstruction, displayPath, initTeam, initWiki, wireAgents } from "./init.js";
import { defaultRoot } from "./layout.js";
import { serveHttp, serveStdio } from "./mcp.js";
import { callOperation } from "./ops.js";
import { discoverTeam } from "./team.js";
import { Wiki } from "./wiki.js";

export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
  readStdin: () => Promise<string>;
  env: NodeJS.ProcessEnv;
  home: string;
  cwd?: string;
}

const USAGE = `Usage: whywiki <command> [--root <path>]

  init                                   create ~/wiki and wire Claude Code and Codex
  init --team                            set up wiki/ and agent instructions in this Git repo
  serve [--http] [--port 3333] [--allow-host <host>]...
                                         run the MCP server (stdio by default; --http
                                         listens on localhost, --allow-host adds a tunnel host)
  rules                                  print the rules and house rules
  projects                               list projects
  find-project <remote>                  find the project for a git remote
  create-project <name> [--description <text>] [--repo <remote>]...
  search <query...> [--scope all|main|project:<name>]
  read <path>
  write --scope <scope> --type <type> --slug <slug> --summary <text> [--file <path>]
                                         page content comes from --file or stdin`;

type Values = Record<string, string | boolean | string[] | undefined>;

// Runs one CLI command and returns the exit code.
export async function run(argv: string[], io: Io): Promise<number> {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        team: { type: "boolean" },
        root: { type: "string" },
        http: { type: "boolean" },
        port: { type: "string" },
        "allow-host": { type: "string", multiple: true },
        description: { type: "string" },
        repo: { type: "string", multiple: true },
        scope: { type: "string" },
        type: { type: "string" },
        slug: { type: "string" },
        summary: { type: "string" },
        file: { type: "string" },
        help: { type: "boolean", short: "h" },
      },
    });
    const [command, ...rest] = positionals;
    if (values.help) {
      io.stdout(USAGE);
      return 0;
    }
    const cwd = io.cwd ?? process.cwd();
    if (values.team) {
      if (command !== "init" || values.root) throw new Error("Use --team with init inside the target repo, without --root.");
      const repo = await initTeam(cwd);
      io.stdout(`Team wiki ready in ${repo}. Review and commit wiki/, AGENTS.md and CLAUDE.md to share it. Teammates can use it on their next pull.`);
      return 0;
    }
    const explicit = values.root ?? io.env.WHYWIKI_ROOT;
    const team = !explicit && command !== "init" ? discoverTeam(cwd) : undefined;
    const root = explicit ? path.resolve(cwd, explicit) : team ?? defaultRoot(io.env, io.home);
    if (command === "init") return await init(root, io);
    const wiki = new Wiki(root);
    if (command === "serve") return await serve(wiki, values, io);
    const request = await toOperation(command, rest, values, io);
    if (!request) {
      io.stderr(USAGE);
      return 1;
    }
    io.stdout(await callOperation(wiki, request.name, request.args));
    return 0;
  } catch (error) {
    io.stderr(`error: ${(error as Error).message}`);
    return 1;
  }
}

async function init(root: string, io: Io): Promise<number> {
  const shown = displayPath(root, io.home);
  const status = await initWiki(root, io.home);
  io.stdout(
    status === "created"
      ? `✓ Created ${shown}`
      : `✓ ${shown} already set up${status === "updated" ? " (rules and templates refreshed)" : ""}`,
  );
  const instruction = agentInstruction(displayPath(path.join(root, "RULES.md"), io.home));
  for (const r of wireAgents(root, io.home, io.env)) {
    io.stdout(
      r.status === "manual"
        ? `✗ ${r.tool}: ${r.reason}. Add this to its instructions:\n  ${instruction}`
        : `✓ ${r.tool}: ${r.status} ${displayPath(r.path ?? "", io.home)}`,
    );
  }
  io.stdout('\nChat apps (Claude desktop, Cursor, ChatGPT): add the MCP server "npx -y whywiki serve" (ChatGPT needs --http and a public URL).');
  return 0;
}

async function serve(wiki: Wiki, values: Values, io: Io): Promise<number> {
  wiki.assertInitialized();
  if (values.http) {
    const port = Number(values.port ?? 3333);
    const allowHosts = Array.isArray(values["allow-host"]) ? values["allow-host"] : [];
    await serveHttp(wiki, port, allowHosts);
    io.stderr(`whywiki MCP at http://localhost:${port}/mcp (wiki: ${wiki.root})`);
  } else {
    await serveStdio(wiki);
  }
  return 0;
}

async function toOperation(
  command: string | undefined,
  rest: string[],
  values: Values,
  io: Io,
): Promise<{ name: string; args: Record<string, unknown> } | null> {
  const defined = (args: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(args).filter(([, v]) => v !== undefined));
  switch (command) {
    case "rules":
      return { name: "read_rules", args: {} };
    case "projects":
      return { name: "list_projects", args: {} };
    case "find-project":
      return { name: "find_project", args: defined({ remote: rest[0] }) };
    case "create-project":
      return { name: "create_project", args: defined({ name: rest[0], description: values.description, repos: values.repo }) };
    case "search":
      return { name: "search", args: defined({ query: rest.join(" ") || undefined, scope: values.scope }) };
    case "read":
      return { name: "read_page", args: defined({ path: rest[0] }) };
    case "write": {
      const content = typeof values.file === "string" ? fs.readFileSync(values.file, "utf8") : await io.readStdin();
      return {
        name: "write_page",
        args: defined({ scope: values.scope, type: values.type, slug: values.slug, summary: values.summary, content }),
      };
    }
    default:
      return null;
  }
}
