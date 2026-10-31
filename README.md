# whywiki

A plain-markdown wiki that AI agents read before working and write when
something is decided. One wiki in `~/wiki/`, shared by every AI tool you use:
Claude Code, Codex, Cursor, Claude desktop and ChatGPT.

Built-in "memory" features are per-tool and record facts. whywiki records
**why**: the choices made, the approaches dropped, and the loops still open, so
no agent re-proposes what you already rejected.

## Install

Requires Node 20 or later.

```bash
npx whywiki init
```

This:

- creates `~/wiki/` as a git repository, with history kept for every change;
- loads the rules into every Claude Code session by importing
  `~/wiki/RULES.md` and `~/wiki/house-rules.md` from `~/.claude/CLAUDE.md`;
- copies the rules into `~/.codex/AGENTS.md` for Codex, which has no imports;
- prints a one-line instruction for any tool it could not update, such as
  Cursor, so you can paste it into the tool's rules.

Running `init` again is safe. It refreshes `RULES.md` and the Codex copy to the
installed version and never touches a `~/wiki/` folder it did not create.
`RULES.md` belongs to whywiki; put your own rules in `house-rules.md`.

## How it works

```
~/wiki/
  RULES.md          what the AI must do, in about 40 lines
  house-rules.md    your standing rules for every AI
  index.md          map of every page
  log.md            one line per change
  templates/        topic, decision, dropped, open-loop, plan
  topics/           current truth, one page per subject
  decisions/        "chose X over Y because Z"
  dropped/          tried and abandoned, with "don't suggest again unless"
  open-loops/       blocked on something outside your control, with "done when"
  plans/            plans for one piece of work
  projects/<name>/  the same structure for each code repository
```

- **Inside a git repository**, the agent writes to that repository's project
  folder, matched by its git remote.
- **Everywhere else**, it writes to the main wiki.
- **Reads always cover the whole wiki.**

Agents write only through whywiki, so every page is checked against its
template, indexed, logged and committed.

## Chat apps (MCP)

`whywiki serve` exposes the same operations as the CLI over MCP.

**Claude desktop, Cursor and other local MCP clients**

```json
{
  "mcpServers": {
    "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] }
  }
}
```

**ChatGPT** connects only to MCP servers reachable over the internet. Run the
HTTP server and expose it through an HTTPS tunnel of your choice:

```bash
npx -y whywiki serve --http --port 3333   # serves http://localhost:3333/mcp
```

Anyone who can reach that URL can read and write your wiki. Expose it only
through a tunnel you control.

## CLI

```
whywiki <command> [--root <path>]

  init                                   create ~/wiki and wire Claude Code and Codex
  serve [--http] [--port 3333]           run the MCP server (stdio by default)
  rules                                  print the rules and house rules
  projects                               list projects
  find-project <remote>                  find the project for a git remote
  create-project <name> [--description <text>] [--repo <remote>]...
  search <query...> [--scope all|main|project:<name>]
  read <path>
  write --scope <scope> --type <type> --slug <slug> --summary <text> [--file <path>]
                                         page content comes from --file or stdin
```

`--root` or `$WHYWIKI_ROOT` points at a wiki other than `~/wiki`.

## License

MIT
