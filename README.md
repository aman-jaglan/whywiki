<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/logo-dark.svg">
  <img src=".github/logo-light.svg" width="110" alt="whywiki logo">
</picture>

# whywiki

[![npm](https://img.shields.io/npm/v/whywiki?style=flat-square&color=f59e0b)](https://www.npmjs.com/package/whywiki)
[![MIT license](https://img.shields.io/badge/license-MIT-f59e0b?style=flat-square)](LICENSE)
[![Node 20+](https://img.shields.io/badge/node-%E2%89%A520-111111?style=flat-square)](https://nodejs.org)

</div>

whywiki stores decisions, meeting notes, and unfinished work in Markdown. A decision you record with Claude Code is there when a teammate opens Codex and asks, “Why did we choose this?”

Keep a personal wiki on your computer, or share one through the Git repository your team already uses.

## See it in use

Can Eli start printing after the supplier says the proof looks good over the phone? Claude checks the meeting notes and finds that Eli needs written approval. When the team reports receiving it, Claude marks the follow-up closed. The recording ends with both Markdown files open in the terminal.

[![Claude checks the print approval, then the terminal shows the meeting note and the closed follow-up.](docs/demo/team-meeting.gif)](docs/demo/team-meeting.mp4)

[Watch the full recording (37 seconds, MP4)](docs/demo/team-meeting.mp4)

## Set up your wiki

You’ll need Node.js 20 or later. Team setup also requires Git.

### For yourself

```sh
npx whywiki@latest init
```

This creates `~/wiki` and adds whywiki instructions to the Claude Code and Codex configuration folders it finds. Open a new agent session to use them. Personal wiki changes are saved as Git commits on your computer.

### For a team

1. From the existing Git repository, one teammate runs `npx whywiki@latest init --team`.
2. Review and commit `wiki/`, `AGENTS.md`, and `CLAUDE.md` together. Setup adds a marked section alongside your existing instructions. Share the commit through your usual Git workflow.
3. Teammates pull the commit and start a new Claude Code or Codex session in the repo. They can now ask about decisions recorded in the wiki.

Commit new team wiki pages alongside the work they describe. To refresh the rules and templates later, rerun the setup command for your wiki.

## Find a page

Start at `index.md` in the wiki folder. Each page is plain Markdown, so you can read it in your editor. For a visual map, open the folder as an Obsidian vault and select **Graph view** to follow the links between pages.

| To find | Open |
| --- | --- |
| A decision and its reasoning | `decisions/` |
| An approach you tried and set aside | `dropped/` |
| A meeting summary, its source, and action items | `meetings/` |
| Work that’s waiting on something | `open-loops/` |
| How something works today | `topics/` |
| A plan for upcoming work | `plans/` |
| Instructions you want your agent to follow | `house-rules.md` |

In a personal wiki, `projects/` groups work by repository. Connect a meeting-notes tool to your agent to let it summarize meetings in your personal wiki. In a team wiki, share the notes you want teammates to see.

## Search from the terminal

Run these from the team repository to search its wiki. Outside a team repository, they use your personal wiki by default.

```sh
npx whywiki@latest search "P-17"
npx whywiki@latest read index.md
npx whywiki@latest --help
```

<details>
<summary>Connect Cursor, Claude Desktop, or ChatGPT</summary>

For Cursor, paste the instruction printed by personal setup into Cursor’s rules, or connect through the Model Context Protocol (MCP). For Claude Desktop and other clients that launch a local MCP server, use this configuration.

```json
{
  "mcpServers": {
    "whywiki": { "command": "npx", "args": ["-y", "whywiki", "serve"] }
  }
}
```

For a specific wiki, append `--root` and its absolute folder path to `args`. Without an explicit path, whywiki checks `WHYWIKI_ROOT`, then the current repository’s team wiki, then `~/wiki`.

To connect ChatGPT, expose the local HTTP server through an HTTPS tunnel. Replace `your-tunnel.example.com` with your tunnel’s hostname and point the client at its `/mcp` endpoint.

```sh
npx -y whywiki serve --http --allow-host your-tunnel.example.com
```

**Anyone with access to that tunnel can read and write the wiki.**

</details>

To disconnect an agent, remove the marked whywiki section from its instruction file. You can still read the Markdown pages.

## License

[MIT](LICENSE)
