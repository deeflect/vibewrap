# vibewrap

vibewrap turns your local AI coding logs into a shareable story.

Run `npx vibewrap` in your terminal. It is 100% local and offline: read-only SQLite and file scans, nothing leaves your machine, and raw prompt text is analyzed in memory and never written to output. It scans 15 local sources across macOS, Linux, and Windows — Claude Code, Codex CLI, Cursor, OpenCode, Antigravity, Gemini CLI, T3 Code (deduped), Cline, Roo Code, Kilo Code, GitHub Copilot Chat, Windsurf, Aider, Zed, Pi, plus shell history (`zsh`, `bash`, `fish`, PowerShell) and local git repos. It works whether you live in one editor for 50 hours or run 6 agents all year; the slides adapt to whatever logs exist on your PC.

<p align="center">
  <a href="https://vibewrap.deeflect.com">
    <img src="docs/assets/share-card.png" alt="vibewrap 2026 share card" width="760" />
  </a>
</p>

## Live demos

- **Main site:** [vibewrap.deeflect.com](https://vibewrap.deeflect.com)
- **Heavy multi-agent story demo:** [vibewrap.deeflect.com/demo](https://vibewrap.deeflect.com/demo/)
- **Everyday Cursor + Claude Code demo:** [vibewrap.deeflect.com/demo-everyday](https://vibewrap.deeflect.com/demo-everyday/)
- **Sample 1080×1920 MP4 reel (with synced stereo synth):** [vibewrap.deeflect.com/reel.mp4](https://vibewrap.deeflect.com/reel.mp4)

<p align="center">
  <img src="docs/assets/slide-opener.png" alt="Opener slide" width="185" />
  <img src="docs/assets/slide-roster.png" alt="AI roster slide" width="185" />
  <img src="docs/assets/slide-rage.png" alt="Rage and name-calling slide" width="185" />
  <img src="docs/assets/slide-terminal.png" alt="Terminal roast slide" width="185" />
</p>

## Usage

```bash
npx vibewrap
```

Output is a standalone interactive HTML story with a synced Web Audio synth beat, kinetic transitions, one-click Copy PNG, and Share on X. You also get a 2400×1350 X share card and 1080×1920 slide PNGs with `--png`, plus a 1080×1920 30fps MP4 or WebM reel with stereo audio with `--video` using local Chrome and `ffmpeg`.

```bash
# Export 2400x1350 X share card + 1080x1920 slide PNGs
npx vibewrap --png

# Render a 1080x1920 30fps MP4 or WebM reel with stereo audio
npx vibewrap --png --video
npx vibewrap --video --format webm

# Agent mode: zero ANSI, zero prompts, structured JSON
npx vibewrap --agent --png --out ./vibewrap-2026

# Optional monthly AI subscription total (USD) to compute list-rate ROI
npx vibewrap --monthly-spend 400

# Anonymize repo names (Project A, Project B, ...)
npx vibewrap --redact-projects

# Try without scanning your machine
npx vibewrap --demo
npx vibewrap --demo-everyday
```

API list value is estimated offline from published 2026 per-model rates, with opt-in `--monthly-spend` for ROI and no guessing about your plan.

## Agent mode (`--agent`)

`--agent` mode is built for coding agents: zero ANSI, zero interactive prompts, structured JSON on stdout.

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

## What it scans

| Source | Local paths read (read-only) | Signals |
| --- | --- | --- |
| **Claude Code** | `~/.claude/stats-cache.json`, `history.jsonl`, `projects/**/*.jsonl` | Prompts, models, tokens (in/out/cache), tool calls, longest session |
| **Codex CLI** | `~/.codex/history.jsonl`, `state_*.sqlite`, `sessions/**/*.jsonl` | Prompts, threads, tokens, subagent spawns |
| **Cursor** | `Cursor/User/globalStorage/state.vscdb`, `~/.cursor/ai-tracking/` | Composer sessions, timestamps, AI vs human line share |
| **OpenCode** | `~/.local/share/opencode/opencode.db` | Sessions, recorded USD cost, tokens (incl. reasoning/cache), models |
| **Antigravity & Gemini CLI** | `~/.gemini/**/transcript.jsonl`, `~/.gemini/tmp/*/chats/*.json` | Models, tokens, tool calls, prompts |
| **T3 Code** | `~/.t3/userdata/statev2.sqlite` | Context transfers & subagents (provider sessions excluded) |
| **Cline / Roo / Kilo Code** | VS Code `globalStorage/*/tasks/` | Conversations, models, token/cost logs |
| **GitHub Copilot Chat** | VS Code `workspaceStorage/*/chatSessions/` | Chat sessions & prompts |
| **Windsurf, Aider, Zed, Pi** | `~/.codeium/windsurf`, `.aider.chat.history.md`, Zed db, `~/.pi` | Sessions, prompts, timestamps |
| **Shell history** | `.zsh_history`, `.bash_history`, `fish_history`, PowerShell | Top commands, agent launches vs `git`, `sudo`, `--force` |
| **Git repos** | Local repos from project paths or `--git-dir` | Commits, lines added/deleted, languages, commit-message fallback |

## Privacy

- 100% offline. No telemetry, no analytics, no outbound requests during scanning or export.
- Read-only SQLite (`mode=ro&immutable=1`) so open editors never lock or mutate.
- Raw prompt text stays in memory during analysis and is never written to JSON, HTML, PNG, or video. Use `--redact-projects` to hide repo names too.

## Development

```bash
npm install
npm run typecheck
npm test
npm run build
node dist/cli.js --demo
```

---

Made for fun by [Dee (@deeflectcom)](https://x.com/deeflectcom). Star it if your rage ratio made you laugh, or drop your card on X.

MIT · [LICENSE](LICENSE)
