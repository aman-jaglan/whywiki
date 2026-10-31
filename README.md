<div align="center">

<img src=".github/logo.svg" width="120" alt="whywiki logo: a wiki page with a question mark whose dot is a git commit">

# whywiki

**Your AI forgets why. This doesn't.**

A tiny markdown wiki that every AI tool you use reads before working<br>
and writes to when something gets decided.

[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-1c1917?style=flat-square)](https://nodejs.org)
[![Works with](https://img.shields.io/badge/works_with-Claude_Code_·_Codex_·_Cursor_·_ChatGPT-faf6ee?style=flat-square)](#works-with)

</div>

---

## The problem

**Monday:** you spend an hour with your AI figuring out that Redis was a
terrible idea for this project. Painful lesson. You both grow as people.

**Tuesday:** new session.

> "Have you considered adding Redis?"

Your AI has the memory of a goldfish with a very confident personality. Every
new chat starts from zero: it re-reads the code, re-asks your questions, and
re-suggests the thing you already threw out.

## The fix

whywiki gives every AI tool you use one shared notebook at `~/wiki/`. It's
plain markdown, so you can read all of it.

- 📖 **Before working**, the AI reads what's already known.
- ✍️ **When something gets decided**, the AI writes it down. Not later. Right then.
- 🚫 **When something gets dropped**, it goes in `dropped/` with a note: *"don't
  suggest this again unless…"*

The AI does all the writing. You do none of the bookkeeping. You just stop
having the Redis conversation.

## Install

```bash
npx whywiki init
```

That's the whole setup. You'll see something like:

```
✓ Created ~/wiki
✓ Claude Code: updated ~/.claude/CLAUDE.md
✓ Codex: updated ~/.codex/AGENTS.md
✗ Cursor: Cursor keeps global rules in Settings → Rules. Add this to its instructions:
  Before every task, read ~/wiki/RULES.md and follow it.
```

What just happened:

- `~/wiki/` is now a git repo. Every change the AI makes is a commit, so you
  can see exactly what it wrote and undo anything you don't like.
- Claude Code and Codex now get the wiki rules at the start of **every** session.
  Nothing to remember, nothing to paste.
- Anything whywiki can't reach by itself (hi, Cursor) gets one line to paste.

Run it again whenever you like. It won't duplicate anything, and it will never
touch a `~/wiki/` folder that it didn't create.

You only need Node 20+. Git is built in, so you don't even need git installed.

## What's in the notebook

```
~/wiki/
├── RULES.md         the rules the AI follows (about 40 lines, no essays)
├── house-rules.md   your pet peeves ("no em-dashes", "stop adding fallbacks")
├── index.md         a map of every page
├── log.md           one line per change, newest at the bottom
├── topics/          how things work right now, one page per subject
├── decisions/       "we picked X over Y, because Z"
├── dropped/         the Redis graveyard
├── open-loops/      waiting on something outside your control
├── plans/           plans for one piece of work
└── projects/
    └── your-app/    the same folders, one set per code repo
```

**Where things get written:**

- 🗂️ **Working inside a code repo?** It goes in that repo's project folder.
  whywiki matches the folder by git remote and creates it the first time.
- 💬 **Anywhere else** (a ChatGPT chat, planning your week): the main wiki.
- 🔍 **Reading** always searches everything, so your ChatGPT brainstorm shows
  up when Claude Code starts building.

## What makes the AI write

There's no "write if you feel like it." When one of these happens, the AI
writes in that same reply:

| What happened | Where it goes |
|---|---|
| You picked one option over another | `decisions/` |
| You tried something and gave up on it | `dropped/` |
| You said "always…", "never…", "from now on…" | `house-rules.md` |
| A term got defined | `topics/` |
| Something contradicts what the wiki says | the topic page gets fixed |
| Work is blocked on something outside your control | `open-loops/` |

Nothing happened? Nothing gets written. Your wiki won't fill up with
"user said hi."

**One page tells the truth.** Each topic page describes how things are *right
now*. When a decision gets replaced, the old one is marked
`superseded_by: ...` instead of deleted. History stays, and there are never
two pages that disagree.

## Works with

| Tool | How it connects |
|---|---|
| **Claude Code** | `init` sets it up automatically |
| **Codex** | `init` sets it up automatically |
| **Cursor** | paste one line into Settings → Rules, or use MCP |
| **Claude desktop** | MCP (below) |
| **ChatGPT** | MCP over HTTP (below) |

### MCP

`whywiki serve` gives chat apps the same tools as the command line. Same
search, same writes, same commits. Nothing is stripped down.

**Claude desktop, Cursor, and other MCP clients:**

```json
{
  "mcpServers": {
    "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] }
  }
}
```

**ChatGPT** only talks to servers on the internet, so run the HTTP version and
put it behind an HTTPS tunnel of your choice:

```bash
npx -y whywiki serve --http --port 3333   # → http://localhost:3333/mcp
```

> ⚠️ Anyone who can reach that URL can read and write your wiki. Keep the
> tunnel private.

## Commands

You'll rarely type these yourself. They're mostly for the AI.

<details>
<summary>Show all commands</summary>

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

`--root` or `$WHYWIKI_ROOT` points at a wiki somewhere other than `~/wiki`.

</details>

## FAQ

**Isn't this just ChatGPT Memory?**
Built-in memory lives inside one app, and you can't see much of it. whywiki is
a folder of markdown files on your machine that every tool shares. Also,
memory remembers *facts*. whywiki remembers *why* you decided something, and
what you already tried.

**Can I read it? Edit it?**
Read it, browse it, open it in Obsidian, go nuts. To change things, ask the AI.
Writes go through whywiki so the index, the log and the git history stay in
sync. Your own rules go in `house-rules.md`.

**Does it send my stuff anywhere?**
No. It's files on your disk. The only network access is the MCP HTTP server, and
only if you start it.

**Why is git involved?**
Because the AI rewrites pages, and "what did it say yesterday?" deserves an
answer. Every write is a commit, so `git log` shows everything and anything
can be undone.

**My AI ignored the wiki once.**
AIs are AIs. whywiki loads the rules into the session for you, so the AI can't
miss them. It can still occasionally decide to freestyle. If it keeps making
the same mistake, tell it. "From now on…" lands in `house-rules.md`.

## License

MIT. Do whatever you want, just don't make the AI suggest Redis again.
