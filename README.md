<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
  <img src=".github/logo-light.svg" width="110" alt="whywiki logo: two question marks joined into one line">
</picture>

# whywiki

**The logbook of all your work. No matter what you do.**

[![npm](https://img.shields.io/npm/v/whywiki?style=flat-square&color=f59e0b)](https://www.npmjs.com/package/whywiki)
[![downloads](https://img.shields.io/npm/dt/whywiki?style=flat-square&color=f59e0b&label=downloads)](https://www.npmjs.com/package/whywiki)
[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-111111?style=flat-square)](https://nodejs.org)

</div>

---

Code, meetings, trip plans, the pricing call you made in the shower. You do
the work. Your AI writes it down.

One folder of plain markdown at `~/wiki`, shared by every AI tool you use.
No account, no server, no app to open.

## Why

Agents now work alongside us. But the tools we use to log work were built for
humans, not for them.

The AI isn't bad. We are just bad at giving it the tools it needs to store its
own decisions. It can't remember its last ten sessions until someone builds
the place to keep them.

This is that place.

## Install

```bash
npx whywiki init
```

Done. Claude Code and Codex now read the logbook before every task and write
in it the moment something happens. Already have one? `npx whywiki@latest init`
upgrades it.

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

Inside a code repo, pages go in that repo's own folder under `projects/`.
Anywhere else, they go in the main logbook. Search always covers everything,
and every change is a git commit you can read and undo.

## Meetings land here too

Connect your notes tool to your AI: Granola, Notion, Claude, Fireflies, Otter,
anything it can reach over MCP. Before each task, the AI fetches the meetings
it hasn't logged yet and files a short page for each one: summary, decisions,
action items, who was there.

A decision made in the room also becomes its own decision page. So the coding
session the next morning already knows what the meeting agreed.

Summaries only. Transcripts never go in.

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

`--root` or `$WHYWIKI_ROOT` points at a logbook other than `~/wiki`.

</details>

## FAQ

**Can I edit it?** Read it, browse it, open it in Obsidian. To change it, ask
the AI, so the index, log and git history stay in sync.

**My AI skipped the logbook once.** AIs are AIs. If it keeps happening, say
"from now on…" and it lands in `house-rules.md`.

**How do I uninstall?** Delete `~/wiki` and the marked `whywiki` block in your
agent's instructions file.

## License

MIT.
