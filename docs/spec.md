---
date: 2026-10-31
status: draft
---

# whywiki — design spec

## Problem

AI agents start every session without context. They re-derive facts, re-propose
approaches that were already rejected, and lose decisions made in earlier
sessions or in other tools. Built-in "memory" features are per-tool, opaque, and
do not record why something was chosen or what was abandoned.

whywiki gives every AI tool one shared, plain-markdown wiki that agents read
before working and write when something is decided. The wiki is written and read
by AI agents; humans do not maintain it.

## Scope

In scope:

- `whywiki` npm package: CLI (`init`, operations) and MCP server (`serve`).
- The `~/wiki/` folder format, `RULES.md`, and six page templates.
- Global agent wiring for Claude Code and Codex; printed instructions for others.

Out of scope for v1:

- Standalone installer bundling Node.
- Hosted service.
- Presets per use case.
- Semantic or vector search.

## Decisions

| # | Decision | Rejected alternatives |
|---|---|---|
| 1 | Markdown files, one folder | SQLite (opaque, no diffs, agents can't read natively); GitHub API storage (needs account and network) |
| 2 | Folder is `~/wiki/` | `~/whywiki/` (tool name, not content); "memory" (collides with ChatGPT/Claude memory features) |
| 3 | `whywiki` is only the installer and tool name | — |
| 4 | One universal structure | Presets per use case |
| 5 | Inside a repo → `projects/<name>/`; otherwise → main wiki; reads span everything | Asking the user which project; tagging pages with `project:` |
| 6 | The AI never asks the user where to write | Confirmation prompts; "Saved to…" receipts |
| 7 | One core, two front doors: CLI and MCP have identical operations | MCP with a reduced tool set |
| 8 | `~/wiki/` is a git repo; the core commits after every write | Plain folder; custom `.history/` snapshots |
| 9 | Git is embedded via `isomorphic-git`; no system git required | Installing system git from `init` |
| 10 | Node is the only prerequisite | Standalone binary installer (deferred, not planned) |
| 11 | `RULES.md` is terse commands, no explanations | Long explanatory protocol |
| 12 | Writing is mandatory when a trigger fires | Writing left to the agent's judgment |
| 13 | Specs and plans merge into one `plans/` type | Separate specs and plans |
| 14 | TypeScript, MIT license | — |
| 15 | Meetings are a page type the agent fills from whatever meeting-notes tool it has connected | Built-in Granola/Notion/etc. API integrations (accounts, tokens and a sync service inside whywiki) |

## Folder layout

```
~/wiki/
  .whywiki            marker; init refuses an existing ~/wiki/ without it
  .git/
  RULES.md
  house-rules.md
  index.md
  log.md
  templates/
    topic.md  decision.md  dropped.md  open-loop.md  plan.md  meeting.md
  topics/  decisions/  dropped/  open-loops/  plans/  meetings/
  projects/
    <name>/
      index.md          frontmatter lists repos (git remotes)
      log.md
      topics/  decisions/  dropped/  open-loops/  plans/  meetings/
```

Projects live under `projects/` so a project name cannot collide with a main
folder.

## Architecture

```
            ┌── CLI   npx whywiki <command>
  core  ────┤
            └── MCP   npx whywiki serve   (stdio, or HTTP for ChatGPT)
```

The core owns every behavior: path resolution, search, page creation from
templates, required-section validation, index and log updates, project creation,
git commits. CLI and MCP are thin adapters with no logic of their own.

### Operations (identical in CLI and MCP)

| Operation | Input | Effect |
|---|---|---|
| `read_rules` | — | Returns `RULES.md` and `house-rules.md` |
| `list_projects` | — | Names, one-line descriptions, repos |
| `find_project` | git remote URL | Matching project or none |
| `create_project` | name, repo remote | Creates `projects/<name>/` from template, adds index line, commits |
| `search` | query, scope `main` \| `project:<name>` \| `all` | Matching pages with path and excerpt |
| `read_page` | path | Page content as text |
| `write_page` | scope, type, slug, summary, content | Validates sections against template, writes, appends log line, updates index, commits |

`write_page` types: `topic`, `decision`, `dropped`, `open-loop`, `plan`, `meeting`, and
`house-rules` (main scope only, whole file, no template). `meeting` is main scope only, so the main index lists every meeting. An undated slug gets
today's date for dated types; a slug that already starts with `YYYY-MM-DD-`
updates that page.

Agents read wiki files directly but write only through `write` (CLI) or
`write_page` (MCP), so validation, index, log and commit always happen.

### Project resolution

- Coding agent in a repo: `find_project(git remote)`. No match →
  `create_project(<repo-name>, remote)`.
- Any other context: main wiki.
- Never ask the user.

## `init`

1. Resolve `~/wiki/`.
   - Missing → create layout, `RULES.md`, templates, empty index and log,
     `.whywiki` marker; `git init`; initial commit.
   - Exists with `.whywiki` → refresh `RULES.md` from the package and commit
     if it changed; leave every other file untouched; continue to step 2.
     `RULES.md` belongs to whywiki; user rules go in `house-rules.md`.
   - Exists without `.whywiki` → stop with an error naming the folder. Change
     nothing.
2. Wire agents. For each target, insert a block between
   `<!-- whywiki:start -->` and `<!-- whywiki:end -->`; replace the block if
   already present. The rules are loaded into context, never left as a
   pointer the agent may skip.

   | Tool | File | Block | When missing |
   |---|---|---|---|
   | Claude Code | `~/.claude/CLAUDE.md` | `@~/wiki/RULES.md` and `@~/wiki/house-rules.md` imports | `~/.claude/` exists → create file; otherwise print instruction with reason |
   | Codex | `~/.codex/AGENTS.md` | Full `RULES.md` text (Codex has no imports; re-running `init` refreshes it) | `~/.codex/` exists → create file; otherwise print instruction with reason |
   | Cursor | none (Settings → Rules) | — | Always print instruction |

   Printed instruction:
   ```
   Before every task, read ~/wiki/RULES.md and follow it.
   ```
3. Print a summary: wiki path, each tool updated or skipped with its reason,
   and the MCP command for chat apps.

Re-running `init` is safe and produces no duplicate blocks.

## `serve`

- Default: stdio transport for Claude desktop and Cursor.
- `--http --port <n>`: streamable HTTP transport for ChatGPT connectors,
  bound to 127.0.0.1 with DNS-rebinding protection. Only `localhost:<port>`,
  `127.0.0.1:<port>` and each `--allow-host <host>` are accepted as Host
  headers. The user provides public reachability through a tunnel.
- Wiki root defaults to `~/wiki/`; `--root <path>` overrides it.

## `RULES.md`

```markdown
# Wiki rules

Read before work. Write when a trigger fires. Never ask the user.
Wiki folder: `{{WIKI}}`. Paths below are relative to it. Commands: `npx -y whywiki <command>`, or the same tools over MCP.

## Where
- In a git repo: `find-project "$(git remote get-url origin)"`. None → `create-project <repo-name> --repo <remote> --description "<one line>"`. Scope `project:<name>`.
- Otherwise: scope `main`.
- Search everything.

## Before work
1. Read `house-rules.md`, `index.md`.
2. `search <task keywords>`.
3. Check `dropped/` and `open-loops/` hits. Never re-propose dropped items unless the user overrides.
4. Open loop's "Done when" is true → close it.
5. Meeting-notes tool connected (Granola, Notion, Claude, Fireflies, Otter, any other) → fetch meetings newer than the newest `meetings/` line in `index.md`; none yet → last 7 days. Write each as a `meeting`.

## Write when
- Choice made → `decision`
- Approach abandoned → `dropped`
- Rule set → `house-rules`
- Term defined → `topic`
- Wiki contradicted → update `topic`, supersede old page
- Blocked on outside condition → `open-loop`
- Meeting held or meeting notes shared → `meeting`

Write in the same response. No trigger → write nothing.

## How
- Write only with `write` (MCP `write_page`). Never edit wiki files directly.
- Content follows `templates/<type>.md` with every `##` section.
- Update a dated page by passing its full dated slug.
- Topic page is current truth. Rewrite it whole. No changelog.
- Every `decision`, `dropped` or `open-loop` also updates its topic page and links it there.
- Replaced decision: set `superseded_by` or `superseded_in_part_by` on it. Never delete.
- Never leave two pages claiming current truth.
- Unproven → topic's Open questions.
- Closed open loop: `status: closed` + Resolution. Never delete.
- Plans are not current truth.
- `meeting`: scope `main`, slug `<meeting-date>-<title>`. Summarize; record `source` and `attendees`.
- Every choice, abandoned approach or blocker in a meeting also gets its own page in the project it is about, else `main`, linked from the meeting.
- `house-rules`: write the whole file, scope `main`.

## Format
- Slugs: lowercase-hyphenated. Dated types get `YYYY-MM-DD-` automatically.
- Links: `[[path]]` without `.md`.

## Never write
Secrets, credentials, transcripts.
```

## Templates

`topic.md`
```markdown
---
type: topic
updated: YYYY-MM-DD
tags: []
---
# <Name>
## What it is
## Current truth
## How it works now
## Decisions
## Dropped
## Open loops
## Open questions
```

`decision.md`
```markdown
---
date: YYYY-MM-DD
type: decision
status: accepted
supersedes:
supersedes_in_part:
superseded_by:
superseded_in_part_by:
tags: []
---
# <Title>
## Context
## Evidence
## Options considered
## Decision
## What this changes
## Consequences
## Related
```

`dropped.md`
```markdown
---
date: YYYY-MM-DD
type: dropped
tags: []
---
# <What we tried>
## What we tried
## Why it was dropped
## Evidence
## What we did instead
## Don't suggest again unless
```

`open-loop.md`
```markdown
---
date: YYYY-MM-DD
type: open-loop
status: open
tags: []
---
# <What must be closed>
## Why it's open
## Safe for now
## Done when
## Closing work
## Resolution
```

`plan.md`
```markdown
---
date: YYYY-MM-DD
type: plan
status: draft
topic:
---
# <Title>
## Goal
## Decisions
## Steps
## Done when
## Out of scope
```

`meeting.md`
```markdown
---
date: YYYY-MM-DD
type: meeting
source:
attendees: []
tags: []
---
# <Meeting title>
## Summary
## Decisions
## Action items
## Open questions
## Related
```

`write_page` rejects a page missing any `##` section of its template.

## Errors

- Existing `~/wiki/` without marker: `init` stops, changes nothing.
- Agent file missing: printed block plus reason; `init` still succeeds.
- `write_page` with missing sections, unknown type, or unknown project: rejected
  with the exact problem; nothing written.
- Git commit failure: write is rolled back; error returned.

## Testing

- Core: unit tests per operation against a temporary wiki root, including git
  history after writes.
- `init`: temporary home directory covering fresh install, re-run, foreign
  `~/wiki/`, and each agent file present or missing.
- MCP: tool list and each tool's round trip over stdio and HTTP match CLI
  results for the same inputs.

## Acceptance criteria

1. `npx whywiki init` on a machine with only Node creates `~/wiki/` as a git
   repo with the layout above.
2. Claude Code and Codex global files contain exactly one whywiki block after
   any number of `init` runs.
3. Every operation returns identical results through CLI and MCP.
4. Every `write_page` produces one git commit, one log line, and a current index.
5. A foreign `~/wiki/` is never modified.
