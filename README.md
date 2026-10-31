<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
  <img src=".github/logo-light.svg" width="110" alt="whywiki logo: two question marks joined into one line">
</picture>

# whywiki

**Your AI forgets why. This doesn't.**

A tiny markdown wiki that every AI tool you use reads before it works<br>
and writes to the moment something gets decided.

[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-111111?style=flat-square)](https://nodejs.org)
[![Works with](https://img.shields.io/badge/works_with-Claude_Code_·_Codex_·_Cursor_·_ChatGPT-f5f5f4?style=flat-square)](#works-with)

</div>

---

## Oh no. Not another AI memory thing.

We know. You've seen 1,000 of them. Each one launched with a manifesto, a
waitlist, a vector database, a $10M seed round, and a promise to "give your
AI a brain." And yet here we all are, still explaining to the AI why we don't
use Redis.

So let's be upfront about what whywiki is **not**:

- ❌ Not a startup. No waitlist, no account, no "book a demo."
- ❌ Not a vector database, an embeddings pipeline, or a "knowledge graph."
- ❌ Not a cloud. Your notes stay on your machine.
- ❌ Not going to change the world. It's going to change Tuesday.

**What it is:** a folder of markdown files, a ~40-line rulebook the AI has to
follow, and about 700 lines of TypeScript to keep it all tidy. That's the
entire thing. You could read all of it during lunch.

### Then why bother?

Because the other tools remember the wrong stuff.

- **They remember facts. whywiki remembers decisions.** "User prefers dark
  mode" is nice. *"We tried Redis, it fell over under load, don't bring it
  back unless we stop needing transactions"* is what actually saves your week.
- **They remember what worked. whywiki also remembers what didn't.** The
  `dropped/` folder is the most useful thing in here, and almost nobody else
  keeps one.
- **They live inside one app. whywiki lives on your disk.** Claude Code,
  Codex, Cursor, Claude desktop and ChatGPT all read the same notebook. Plan
  in ChatGPT, build in Claude Code, and nobody starts from zero.
- **They're a black box. whywiki is a folder you can `cat`.** Every change is
  a git commit. If the AI writes nonsense, you'll see it, and you can undo it.
- **They hope the AI remembers to save. whywiki makes it.** Fixed triggers,
  every time. No vibes.

Still skeptical? Good. It takes one command to try. Undoing it means deleting
`~/wiki` and one clearly marked block in your agent's instructions file. A
memory tool that's easy to forget. Ironic, we know.

## Alright, let me pitch you the problem

*(Like you don't live it every single day. Humor me.)*

Picture this. **Monday, 2 pm.** You and your AI spend the whole afternoon on
GraphQL. Schemas. Resolvers. A codegen step that generates a codegen step. By
6 pm you both agree it's massive overkill for a five-endpoint app. You rip it
all out and go back to plain REST. Character development. A hard-won lesson.

**Tuesday, 9 am.** New session. Fresh coffee. Your AI, bright-eyed:

> "This API would be a great fit for GraphQL! Want me to set it up?"

Oh, and it also ran `npm install` in your pnpm project. Again. That's the
fourteenth time this month. You've told it fourteen times.

Your AI has the memory of a goldfish with a very confident personality. Every
new chat starts from zero: it re-reads the code, re-asks your questions, and
re-suggests the thing you already threw out. You are not pair programming.
You are running a very expensive Groundhog Day.

## The fix

Give your AI a notebook. Make it read the notebook before it does anything.
Make it write in the notebook when anything gets decided. That's it. That's
the product.

The notebook lives at `~/wiki/`. It's plain markdown, and every AI tool you
use shares the same one.

- 📖 **Before working**, the AI reads what's already known. Like a new hire
  reading the docs, except it actually does it.
- ✍️ **When something gets decided**, the AI writes it down. Not "later."
  Not "at the end." Right then, in the same reply.
- 🪦 **When an idea dies**, it gets a gravestone in `dropped/` with a note:
  *"don't suggest this again unless…"* GraphQL rests here now.

You don't write anything. You don't organize anything. You just quietly stop
having the GraphQL conversation.

## Install

```bash
npx whywiki init
```

One command. Go make coffee. Actually, don't bother, it's faster than that.

```
✓ Created ~/wiki
✓ Claude Code: updated ~/.claude/CLAUDE.md
✓ Codex: updated ~/.codex/AGENTS.md
✗ Cursor: Cursor keeps global rules in Settings → Rules. Add this to its instructions:
  Before every task, read ~/wiki/RULES.md and follow it.
```

Here's what just happened:

- **`~/wiki/` is a git repo now.** Every change the AI makes is a commit. If
  the AI writes something dumb, `git log` will tell on it, and you can undo it.
- **Claude Code and Codex now read the rules at the start of every session.**
  Not "when they feel like it." Every session.
- **Cursor gets a sticky note.** whywiki can't reach Cursor's settings, so it
  hands you one line to paste. Sorry, Cursor.

Run it as often as you like. It won't duplicate anything, and it will never
touch a `~/wiki/` folder that isn't its own. If you already have a `~/wiki/`
full of your poetry, it's safe.

**Requirements:** Node 20+. That's the list. Git is built in, so you don't
even need git installed.

## What's in the notebook

```
~/wiki/
├── RULES.md         the rules the AI follows (about 40 lines, zero essays)
├── house-rules.md   your pet peeves ("we use pnpm", "no em-dashes")
├── index.md         a map of every page
├── log.md           one line per change, like a ship's log but for decisions
├── topics/          how things work right now, one page per subject
├── decisions/       "we picked X over Y, because Z"
├── dropped/         the idea graveyard 🪦
├── open-loops/      stuck waiting on someone else ("legal still hasn't replied")
├── plans/           plans for one piece of work
└── projects/
    └── your-app/    same folders again, one set per code repo
```

**Who writes where:**

- 🗂️ **Working inside a code repo?** Notes go in that repo's project folder.
  whywiki recognizes the repo by its git remote and sets up the folder the
  first time.
- 💬 **Anywhere else?** ChatGPT, planning your week, arguing about tabs vs
  spaces: the main wiki.
- 🔍 **Reading** always covers everything. The idea you brainstormed in ChatGPT
  on Sunday is waiting for Claude Code on Monday.

## What makes the AI write

There is no "write it down if you feel like it." Feelings are how we got
GraphQL twice. When one of these happens, the AI writes in the same reply:

| What happened | Where it goes |
|---|---|
| You picked one option over another | `decisions/` |
| You tried something and it flopped | `dropped/` |
| You said "always…", "never…", or "from now on…" (hi, pnpm) | `house-rules.md` |
| Someone defined what a word means | `topics/` |
| Something contradicts what the wiki says | the topic page gets fixed |
| Work is stuck waiting on something outside your control | `open-loops/` |

Nothing happened? Nothing gets written. Your wiki won't fill up with
"user said hi" and "user said thanks."

**One page tells the truth.** Each topic page describes how things are *right
now*. When a decision gets replaced, the old one isn't deleted. It's stamped
`superseded_by: ...` and kept for history. Old decisions stay on record, and
there are never two pages arguing with each other.

## Works with

| Tool | How it connects |
|---|---|
| **Claude Code** | `init` sets it up. You do nothing. |
| **Codex** | `init` sets it up. You do nothing. |
| **Cursor** | Paste one line into Settings → Rules, or use MCP |
| **Claude desktop** | MCP (below) |
| **ChatGPT** | MCP over HTTP (below) |

### MCP

`whywiki serve` gives chat apps exactly the same powers as the command line:
same search, same writes, same commits. Nobody gets the budget version.

**Claude desktop, Cursor, and other MCP clients:**

```json
{
  "mcpServers": {
    "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] }
  }
}
```

**ChatGPT** only talks to servers on the internet, so run the HTTP version and
put it behind an HTTPS tunnel you trust:

```bash
npx -y whywiki serve --http --port 3333   # → http://localhost:3333/mcp
```

> ⚠️ Anyone who can reach that URL can read and write your wiki. Treat the
> link like a password.

## Commands

You'll rarely type these. They're mostly for the AI, which loves a good CLI.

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

**What's the logo?**
Two question marks holding hands. Every "why" deserves an answer, and every
answer eventually raises another "why."

## License

MIT. Do whatever you want, just don't make the AI suggest Redis again.
