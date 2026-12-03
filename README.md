<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
  <img src=".github/logo-light.svg" width="110" alt="whywiki logo: two question marks joined into one line">
</picture>

# whywiki

**The logbook of all your work. No matter what you do.**

[![npm](https://img.shields.io/npm/v/whywiki?style=flat-square&color=f59e0b)](https://www.npmjs.com/package/whywiki)
[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-111111?style=flat-square)](https://nodejs.org)

</div>

---

Code, meetings, trip plans, the pricing call you made in the shower. You do
the work. Your AI writes it down.

A personal logbook at `~/wiki`, or a shared `wiki/` folder in the Git repository your team already uses.
No account, no server, no app to open.

## Why

Agents now work alongside us. But the tools we use to log work were built for
humans, not for them.

The AI isn't bad. We are just bad at giving it the tools it needs to store its
own decisions. It can't remember its last ten sessions until someone builds
the place to keep them.

This is that place.

## Get started

### Personal logbook

With Node.js 20 or later, run the setup directly:

```bash
npx whywiki init
```

Done. Claude Code and Codex now read the logbook before every task and write
in it the moment something happens. Already have one? `npx whywiki@latest init`
upgrades it.

### Team wiki

One teammate with Node.js and Git runs this from the existing repository:

```bash
npx whywiki@latest init --team
```

Review and commit `wiki/`, `AGENTS.md`, and `CLAUDE.md` together. The command
adds a marked instruction block alongside your existing project instructions.
After a clone or pull, open a new Claude Code or Codex session in the repo.
The agent can read the shared rules and pages immediately. Ask it, for example,
“Why did we choose annual billing?” It can search the decision pages and cite
the record. The generated rules include the CLI version used during setup.
Running team setup again refreshes the rules and templates.

Team pages live on the current branch. Include them in a normal commit or pull
request. Two people writing separate decisions change separate files. Browse
the folders from `wiki/index.md` and use the repository's Git history to see
who changed a page. Personal notes and private meeting imports belong in
`~/wiki`.

## What gets logged

| What happened | Where it goes |
|---|---|
| You picked one thing over another | `decisions/` |
| You tried it and it flopped | `dropped/` 🪦 |
| You said "always…", "never…", "from now on…" | `house-rules.md` |
| You're waiting on someone | `open-loops/` |
| You had a meeting | `meetings/` |
| How a thing works right now | `topics/` |
| A plan for one piece of work | `plans/` |

Nothing happened? Nothing gets written. You do zero bookkeeping.

In a personal logbook, repository work goes under `projects/`. Other work goes
in the main logbook. Personal search covers these pages and each write creates
a Git commit. In a team checkout, search and writes use its shared wiki.

## Meetings land here too

For a personal wiki, connect your notes tool to your AI: Granola, Notion, Claude, Fireflies, Otter,
anything it can reach over MCP. Before each task, the AI fetches the meetings
it hasn't logged yet and files a short page for each one: summary, decisions,
action items, who was there.

A decision made in the room also becomes its own decision page. So the coding
session the next morning already knows what the meeting agreed.

Team agents record meetings shared for the team. Both modes store summaries and source references.

## Works with

| Tool | Setup |
|---|---|
| **Claude Code**, **Codex** | Done by `init` |
| **Cursor** | Paste the one line `init` prints, or use MCP |
| **Claude desktop** | MCP |
| **ChatGPT** | MCP over HTTP |

```json
{ "mcpServers": { "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] } } }
```

ChatGPT only talks to servers on the internet. Run the HTTP server behind an
HTTPS tunnel you trust and pass the tunnel's hostname:

```bash
npx -y whywiki serve --http --allow-host your-tunnel.example.com
```

It listens on localhost only and rejects every other hostname.

> ⚠️ Anyone with the tunnel URL can read and write your logbook. Treat it like a password.

<details>
<summary><b>All commands</b> (mostly for the AI)</summary>

```
whywiki <command> [--root <path>]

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
                                         page content comes from --file or stdin
```

For reads, writes, and MCP, the CLI checks `--root`, then `WHYWIKI_ROOT`, then the current repository’s team wiki, then `~/wiki`. Start `whywiki serve` in the intended checkout or pass `--root` for a desktop MCP client. Plain `init` sets up your personal wiki. Team setup always targets the current Git repo.

</details>

## FAQ

**How do I browse it?** Open `~/wiki` or your team's `wiki/` folder as a vault
in Obsidian. Graph view follows the `[[links]]` between decisions, topics,
meetings and open questions. You can also browse the Markdown files directly.

**My AI skipped the logbook once.** AIs are AIs. If it keeps happening, say
"from now on…" and it lands in `house-rules.md`.

**How do I stop using it?** Remove the marked whywiki blocks from the agent
instruction files where you enabled it. Your Markdown pages remain readable.

## License

MIT.
