# Wiki rules

Read before work. Write when a trigger fires. Never ask the user.
Wiki folder: `{{WIKI}}`. Paths below are relative to it. Commands: `{{COMMAND}}`, or the same tools over MCP.

## Where
{{WORKSPACE_RULES}}

## Before work
1. Read `house-rules.md`, `index.md`.
2. `search <task keywords>`.
3. Check `dropped/` and `open-loops/` hits. Never re-propose dropped items unless the user overrides.
4. Open loop's "Done when" is true → close it.
5. Check for meeting notes using the workspace instructions above.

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
- `house-rules`: write the whole file, scope `main`.

## Format
- Slugs: lowercase-hyphenated. Dated types get `YYYY-MM-DD-` automatically.
- Links: `[[path]]` without `.md`.

## Never write
Secrets, credentials, transcripts.
