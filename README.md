<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
  <img src=".github/logo-light.svg" width="110" alt="whywiki logo: two question marks joined into one line">
</picture>

# whywiki

**Your AI forgets why. This doesn't.**

[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-111111?style=flat-square)](https://nodejs.org)
[![Works with](https://img.shields.io/badge/works_with-Claude_Code_·_Codex_·_Cursor_·_ChatGPT-f5f5f4?style=flat-square)](#works-with)

</div>

---

## Confession: yes, this is an AI memory tool.

Please don't close the tab.

There's no waitlist, no pricing page, and nobody here will call it your
"second brain." It's a folder of markdown files plus a short list of rules
your AI has to follow. No account, no server, no embeddings. Just notes in
git that every AI tool you use can read.

## Alright, let me pitch you the problem

*(Like you don't live it every day. Humor me.)*

**Monday, 2 pm.** You and your AI spend the afternoon on GraphQL. By 6 pm you
both agree it's overkill for a five-endpoint app, so you rip it out and go
back to REST. Lesson learned.

**Tuesday, 9 am.** New session. Your AI, bright-eyed:

> "This API would be a great fit for GraphQL! Want me to set it up?"

It also ran `npm install` in your pnpm project. For the fourteenth time.

Your AI has the memory of a goldfish with a very confident personality.
You're not pair programming. You're running a very expensive Groundhog Day.

## The fix

Give your AI a notebook. Make it read the notebook before every task. Make it
write in the notebook the moment something gets decided. That's the product.

The notebook is `~/wiki/`, and every AI tool you use shares the same one. The
AI writes when one of these happens:

| What happened | Where it goes |
|---|---|
| You picked one option over another | `decisions/` |
| You tried something and it flopped | `dropped/` (GraphQL rests here now 🪦) |
| You said "always…", "never…", "from now on…" | `house-rules.md` (hi, pnpm) |
| Work is stuck waiting on someone else | `open-loops/` |
| The wiki turned out to be wrong | the topic page gets fixed |

Nothing happened? Nothing gets written. You do zero bookkeeping.

### Why this one, when the others exist?

- **Others remember facts. This remembers decisions,** including what you
  already tried and threw out.
- **Others live in one app. This lives on your disk.** Plan in ChatGPT, build
  in Claude Code, and nobody starts from zero.
- **Others are a black box. This is a folder you can `cat`.** Every change is
  a git commit, so you can see what the AI wrote and undo it.
- **Others hope the AI saves things. This makes it.** Fixed triggers, no vibes.

## Install

```bash
npx whywiki init
```

```
✓ Created ~/wiki
✓ Claude Code: updated ~/.claude/CLAUDE.md
✓ Codex: updated ~/.codex/AGENTS.md
✗ Cursor: Cursor keeps global rules in Settings → Rules. Add this to its instructions:
  Before every task, read ~/wiki/RULES.md and follow it.
```

Claude Code and Codex now load the rules at the start of every session.
Cursor gets a sticky note to paste. Sorry, Cursor.

Run it as often as you like. It never duplicates anything and never touches a
`~/wiki/` that isn't its own. You only need Node 20+. Git is built in.

## What's in the notebook

```
~/wiki/
├── RULES.md         what the AI must do (40 lines, zero essays)
├── house-rules.md   your pet peeves ("we use pnpm")
├── index.md         map of every page
├── log.md           one line per change
├── topics/          how things work right now
├── decisions/       "we picked X over Y, because Z"
├── dropped/         the idea graveyard 🪦
├── open-loops/      "legal still hasn't replied"
├── plans/           plans for one piece of work
└── projects/
    └── your-app/    same folders, one set per code repo
```

Inside a code repo, notes go in that repo's project folder. Anywhere else,
they go in the main wiki. Reading always searches everything.

Each topic page describes how things are **right now**. Old decisions aren't
deleted. They're stamped `superseded_by` and kept, so two pages never argue.

## Works with

| Tool | Setup |
|---|---|
| **Claude Code**, **Codex** | Done by `init`. You do nothing. |
| **Cursor** | Paste one line, or use MCP |
| **Claude desktop** | MCP |
| **ChatGPT** | MCP over HTTP |

`whywiki serve` gives chat apps the exact same powers as the CLI. Nobody gets
the budget version.

```json
{ "mcpServers": { "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] } } }
```

ChatGPT only talks to servers on the internet. Run the HTTP server, put it
behind an HTTPS tunnel you trust, and tell whywiki the tunnel's hostname:

```bash
npx -y whywiki serve --http --allow-host your-tunnel.example.com
```

It only listens on localhost and rejects requests for any other hostname.

> ⚠️ Anyone with the tunnel URL can read and write your wiki. Treat it like a password.

<details>
<summary><b>All commands</b> (mostly for the AI, which loves a good CLI)</summary>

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

`--root` or `$WHYWIKI_ROOT` points at a wiki other than `~/wiki`.

</details>

## FAQ

**Can I edit it?** Read it, browse it, open it in Obsidian. To change it, ask
the AI, so the index, log and git history stay in sync.

**My AI ignored the wiki once.** AIs are AIs. If it keeps doing something,
say "from now on…" and it lands in `house-rules.md`.

**How do I uninstall?** Delete `~/wiki` and the marked `whywiki` block in your
agent's instructions file. A memory tool that's easy to forget. Ironic.

**What's the logo?** Two question marks holding hands. Every "why" gets an
answer, and every answer raises another "why."

## License

MIT. Do whatever you want. Just don't let the AI suggest GraphQL again.
