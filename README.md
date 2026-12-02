# vibewrap

**Your AI usage, wrapped.**

`vibewrap` is an open-source MIT CLI tool made for fun that scans your local 2026 AI coding agent logs — Claude Code, Codex, Cursor, OpenCode, Antigravity, Gemini CLI, Copilot, Cline, Windsurf, Aider, Zed, shell history, and git — **100% offline**. It calculates active hours, token scale, local API list-value estimates, swears versus pleases, agent name-calling, and archetypes, then outputs an interactive story with synced sound, PNG share cards, and a local MP4/WebM reel.

**[vibewrap.deeflect.com — Live site & interactive demo →](https://vibewrap.deeflect.com)**

<p align="center">
  <img src="docs/assets/share-card.png" alt="vibewrap 2026 share card" width="760" />
</p>

## Run it

```bash
npx vibewrap
```

No sign-up, no API keys, no uploads. Everything runs read-only on your machine and opens a standalone HTML story in your browser.

### Common options

```bash
# Export the 2400x1350 X share card + all 1080x1920 slide PNGs locally
npx vibewrap --png

# Render a 1080x1920 30fps MP4 or WebM reel with synced soundtrack (uses local Chrome + ffmpeg)
npx vibewrap --png --video
npx vibewrap --video --format webm

# Agent / script mode: non-interactive, zero ANSI, structured JSON output
npx vibewrap --agent --png --out ./out

# Optional monthly AI subscription total (USD) to calculate list-rate ROI
npx vibewrap --monthly-spend 400

# Anonymize repository names (Project A, Project B, ...)
npx vibewrap --redact-projects

# Preview with sample data without scanning your machine
npx vibewrap --demo
npx vibewrap --demo-everyday
```

<p align="center">
  <img src="docs/assets/slide-opener.png" alt="Opener slide" width="240" />
  <img src="docs/assets/slide-rage.png" alt="Rage and name-calling slide" width="240" />
  <img src="docs/assets/slide-terminal.png" alt="Terminal roast slide" width="240" />
</p>

## What it scans (locally, read-only)

Works across macOS, Linux, and Windows. Only detected tools appear in your wrap, and slides adapt cleanly whether you use one editor or six.

| Source | Local path(s) read | Extracted signals |
| --- | --- | --- |
| **Claude Code** | `~/.claude/stats-cache.json`, `history.jsonl`, `projects/**/*.jsonl` | Prompts, models, tokens (in/out/cache), tool calls, longest session |
| **Codex CLI** | `~/.codex/history.jsonl`, `state_*.sqlite`, `sessions/**/*.jsonl` | Prompts, threads, tokens, subagent spawn edges |
| **Cursor** | `Cursor/User/globalStorage/state.vscdb`, `~/.cursor/ai-tracking/` | Composer sessions, timestamps, AI vs human line % per commit |
| **OpenCode** | `~/.local/share/opencode/opencode.db` | Sessions, exact logged USD cost, tokens (incl. reasoning & cache), models |
| **Antigravity & Gemini CLI** | `~/.gemini/**/transcript.jsonl`, `~/.gemini/tmp/*/chats/*.json` | Models, tokens, tool calls, prompts |
| **T3 Code** | `~/.t3/userdata/statev2.sqlite` | Cross-provider transfers & subagents (provider sessions deduplicated) |
| **Cline / Roo / Kilo Code** | VS Code `globalStorage/*/tasks/` | Conversations, models, token/cost logs |
| **GitHub Copilot Chat** | VS Code `workspaceStorage/*/chatSessions/` | Chat sessions & prompts |
| **Windsurf, Aider, Zed, Pi** | `~/.codeium/windsurf`, `.aider.chat.history.md`, Zed db, `~/.pi` | Sessions, prompts, timestamps |
| **Shell history (fallback)** | `.zsh_history`, `.bash_history`, `fish_history`, PowerShell | Top commands, agent launches vs `git`, `sudo`, `--force` |
| **Git repos (fallback)** | Local repos discovered from project paths / `--git-dir` | Commits, lines added/deleted, languages, commit-message roast |

## Agent mode (`--agent`)

Coding agents (Claude Code, Codex, Cursor, OpenCode, Antigravity) can invoke `vibewrap` without TUI prompts or ANSI codes:

```bash
npx vibewrap --agent --png --out ./vibewrap-2026
```

```json
{
  "ok": true,
  "year": 2026,
  "offline": true,
  "repo": "https://github.com/deeflect/vibewrap",
  "outputs": {
    "outDir": "/path/to/vibewrap-2026",
    "htmlPath": "/path/to/vibewrap-2026/vibewrap-2026.html",
    "shareCardPngPath": "/path/to/vibewrap-2026/vibewrap-2026-share.png",
    "slidePngPaths": ["..."],
    "videoPath": null
  },
  "summary": {
    "archetype": "Swearing Agent Wrangler",
    "activeHours": 1314,
    "totalPrompts": 30849,
    "totalTokens": 118606592721,
    "estimatedApiUsd": 48974,
    "sourcesFound": ["claude-code", "codex", "cursor", "opencode", "antigravity"]
  }
}
```

## Privacy & offline guarantee

- **100% offline.** Zero telemetry, zero analytics, zero outbound requests during scanning or export.
- **Read-only.** Opens SQLite databases with `mode=ro&immutable=1` so running editors are never locked or modified.
- **No raw prompts exported.** Prompt text is scanned in memory for aggregate counts and immediately discarded. Only aggregate totals, matched single words, and repo basenames (`--redact-projects` strips those too) appear in the output.
- **Honest cost estimates.** Dollar totals are labeled as *estimated API list value* computed offline from published per-model rates (plus exact recorded costs where tools log them). Subscription ROI is opt-in via `--monthly-spend`.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
node dist/cli.js --demo
```

---

Made for fun by [Dee (@deeflectcom)](https://x.com/deeflectcom). Star the repo if your rage ratio made you laugh, or drop your share card on X.

MIT License · [LICENSE](LICENSE)
