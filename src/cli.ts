import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, stderr } from "node:process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { buildReport } from "./analytics.js";
import { compact, fmt, money } from "./comparisons.js";
import { DEMO_POWER_REPORT, DEMO_EVERYDAY_REPORT } from "./demo-report.js";
import type { DetectedSource, WrappedReport } from "./schema.js";
import type { RendererApi } from "./renderer/types.js";

const REPO_URL = "https://github.com/deeflect/vibewrap";

const _emitWarning = process.emitWarning.bind(process);
process.emitWarning = ((w: string | Error, ...args: unknown[]) => {
  const msg = typeof w === "string" ? w : (w?.message ?? "");
  if (msg.includes("SQLite is an experimental feature")) return;
  return (_emitWarning as (...a: unknown[]) => void)(w, ...args);
}) as typeof process.emitWarning;

function style(enabled: boolean) {
  const wrap = (code: string) => (s: string) =>
    enabled ? `\x1b[${code}m${s}\x1b[0m` : s;
  return {
    bold: wrap("1"),
    dim: wrap("2"),
    lime: wrap("38;2;200;240;74"),
    ink: wrap("38;2;238;240;245"),
    muted: wrap("38;2;122;130;150"),
    red: wrap("38;2;255;90;78"),
  };
}

function dollars(raw: string) {
  if (!raw.trim() || !Number.isFinite(Number(raw)) || Number(raw) < 0)
    throw Error("Monthly spend must be a nonnegative USD amount.");
  return Number(raw);
}

function formatSourceCounts(s: DetectedSource) {
  const bits: string[] = [];
  if (s.sessions) bits.push(`${fmt(s.sessions)} sessions`);
  if (s.prompts) bits.push(`${fmt(s.prompts)} prompts`);
  if (s.tokens) bits.push(`${compact(s.tokens)} tokens`);
  return bits.join(" · ");
}

function printHelp() {
  stdout.write(
    [
      "vibewrap — 100% local 2026 coding & AI agent wrapped",
      `Open source: ${REPO_URL}`,
      "",
      "Usage:",
      "  npx vibewrap [options]",
      "",
      "Modes:",
      "  --agent              Machine/agent mode: non-interactive, zero ANSI, structured JSON output",
      "  --json               Print raw WrappedReport JSON to stdout and exit (no files written)",
      "  --demo               Run with sample power-user 2026 dataset",
      "  --demo-everyday      Run with sample everyday Cursor + Claude Code dataset",
      "",
      "Options:",
      "  --year YYYY          Calendar year to scan (default: current year, or 2026 for demo)",
      "  --monthly-spend USD  Optional monthly AI subscription total to compute list-rate ROI",
      "  --out DIR            Output directory (default: ./vibewrap-YYYY)",
      "  --png                Export 1200x675 share card PNG + 1080x1920 slide PNGs locally",
      "  --video              Render 1080x1920 30fps reel locally (requires Chrome + ffmpeg)",
      "  --format mp4|webm    Video container when --video is set (default: mp4)",
      "  --redact-projects    Replace repo names with Project A, Project B, ...",
      "  --git-dir PATH       Additional folder to scan for git repos (repeatable)",
      "  --no-open            Do not auto-open the generated HTML story in your browser",
      "  --no-interactive     Skip terminal prompts",
      "  -h, --help           Show this help",
      "",
      "Privacy: 100% offline. Reads local tool logs in read-only mode; nothing is uploaded.",
      "",
    ].join("\n"),
  );
}

function printSummaryBox(
  report: WrappedReport,
  c: ReturnType<typeof style>,
  print: (s: string) => void,
) {
  const hrs = fmt(Math.round(report.time.activeHours));
  const tok = report.volume.totalTokens
    ? compact(report.volume.totalTokens)
    : "n/a";
  const usd =
    report.spend.estimatedApiUsd >= 1000
      ? "$" + compact(report.spend.estimatedApiUsd)
      : report.spend.estimatedApiUsd > 0
        ? money(report.spend.estimatedApiUsd)
        : "n/a";
  const rage =
    report.rage.mode === "prompts"
      ? `${fmt(report.rage.curseToPleaseRatio)}x (${fmt(report.rage.swears)} swears / ${fmt(report.rage.politeness)} pleases)`
      : report.rage.mode === "git"
        ? `${fmt(report.rage.gitRoast?.fixCommits ?? 0)} fix commits`
        : "n/a";
  print("");
  print(c.muted("  ─────────────────────────────────────────────────────"));
  print(
    `  ${c.lime("▮")} ${c.bold(c.ink(report.archetype.title))}  ${c.muted("·")}  ${c.dim(report.archetype.caption)}`,
  );
  print(
    `    ${c.muted("Hours:")} ${c.ink(hrs)}   ${c.muted("Tokens:")} ${c.ink(tok)}   ${c.muted("API value:")} ${c.lime(usd)}`,
  );
  print(`    ${c.muted("Rage:")}  ${c.ink(rage)}`);
  print(c.muted("  ─────────────────────────────────────────────────────"));
}

async function main() {
  const { values: v } = parseArgs({
    options: {
      year: { type: "string" },
      "monthly-spend": { type: "string" },
      demo: { type: "boolean" },
      "demo-everyday": { type: "boolean" },
      agent: { type: "boolean" },
      json: { type: "boolean" },
      out: { type: "string" },
      png: { type: "boolean" },
      video: { type: "boolean" },
      format: { type: "string" },
      "no-open": { type: "boolean" },
      "no-interactive": { type: "boolean" },
      "redact-projects": { type: "boolean" },
      "git-dir": { type: "string", multiple: true },
      help: { type: "boolean", short: "h" },
    },
  });
  if (v.help) {
    printHelp();
    return;
  }

  const agentMode = Boolean(v.agent);
  const quietStd = Boolean(v.json || agentMode);
  const demo = Boolean(v.demo || v["demo-everyday"]);
  const year = Number(v.year ?? (demo ? 2026 : new Date().getFullYear()));
  const format = v.format ?? "mp4";
  if (!Number.isInteger(year) || year < 1970 || year > 9998)
    throw Error("Year must be a four-digit year from 1970 through 9998.");
  if (format !== "mp4" && format !== "webm")
    throw Error("Format must be mp4 or webm.");
  if (demo && year !== 2026) throw Error("Demo reports cover 2026.");
  let monthly =
    v["monthly-spend"] === undefined ? undefined : dollars(v["monthly-spend"]);

  const useColor = Boolean(
    stderr.isTTY && !("NO_COLOR" in process.env) && !quietStd,
  );
  const c = style(useColor);
  const print = (s: string) => {
    if (!quietStd) stderr.write(s + "\n");
  };

  if (!quietStd) {
    print("");
    print(
      `  ${c.lime("▮")} ${c.bold(c.ink("vibewrap"))} ${c.muted("·")} ${c.ink(String(year))}`,
    );
    print(
      `  ${c.dim("100% offline · read-only local scan · nothing leaves your machine")}`,
    );
    print(`  ${c.muted("Open source:")} ${c.dim(REPO_URL)}`);
    print("");
    if (!demo) {
      print(
        `  ${c.bold(c.ink("What this scans"))} ${c.muted("(locally on this device only):")}`,
      );
      print(
        `  ${c.muted("·")} ${c.dim("AI agents: Claude Code, Codex, Cursor, OpenCode, Antigravity, Gemini, Cline/Roo, Copilot, Windsurf, Zed, Aider, Pi, T3")}`,
      );
      print(
        `  ${c.muted("·")} ${c.dim("Fallbacks: shell history & local git commit metadata (raw prompts are never exported)")}`,
      );
      print("");
    }
  }

  const interactive =
    !demo && !quietStd && !v["no-interactive"] && stdin.isTTY && stdout.isTTY;
  if (interactive && monthly === undefined) {
    const rl = createInterface({ input: stdin, output: stderr });
    try {
      const raw = await rl.question(
        `  ${c.lime("?")} Rough monthly AI subscriptions in USD? ${c.muted("(optional, Enter to skip): ")}`,
      );
      if (raw.trim()) monthly = dollars(raw);
    } finally {
      rl.close();
    }
    print("");
  }

  if (!quietStd)
    print(
      `  ${c.bold(c.ink(demo ? "Loading demo dataset" : "Scanning local logs"))}`,
    );

  const report = demo
    ? structuredClone(
        v["demo-everyday"] ? DEMO_EVERYDAY_REPORT : DEMO_POWER_REPORT,
      )
    : await buildReport({
        year,
        monthlySpendUsd: monthly,
        gitDirs: v["git-dir"],
        redactProjects: v["redact-projects"],
        onSource: (s) => {
          if (quietStd) return;
          const counts = formatSourceCounts(s);
          if (s.found) {
            const extra = [counts, s.detail].filter(Boolean).join(" · ");
            print(
              `  ${c.lime("✓")} ${c.ink(s.label)}${extra ? " " + c.muted("— " + extra) : ""}`,
            );
          } else {
            print(`  ${c.muted("· " + s.label + " (not found)")}`);
          }
        },
      });

  if (demo && monthly !== undefined) {
    report.spend.userMonthlySpendUsd = monthly;
    const activeMonths = report.time.monthly.filter(
      (m) => m.prompts || m.tokens,
    ).length;
    if (monthly > 0 && activeMonths > 0)
      report.spend.estimatedRoiMultiple =
        report.spend.estimatedApiUsd / (monthly * activeMonths);
  }

  if (v.json) {
    stdout.write(JSON.stringify(report, null, 2) + "\n");
    return;
  }

  let renderer: RendererApi;
  try {
    renderer = await import("./renderer/index.js");
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ERR_MODULE_NOT_FOUND") throw e;
    throw Error(
      "Story renderer unavailable in this installation. Use --json to export the report.",
    );
  }

  if (!quietStd) print(`\n  ${c.bold(c.ink("Building story & exports"))}`);
  const outDir = resolve(v.out ?? `vibewrap-${year}`);
  const result = await renderer.exportMedia(report, {
    outDir,
    png: v.png,
    video: v.video,
    videoFormat: format,
    onProgress: (msg) => print(`  ${c.muted("→")} ${c.dim(msg)}`),
  });

  if (agentMode) {
    const payload = {
      ok: true,
      year: report.year,
      offline: true,
      repo: REPO_URL,
      outputs: {
        outDir,
        htmlPath: result.htmlPath,
        shareCardPngPath: result.shareCardPngPath ?? null,
        slidePngPaths: result.slidePngPaths,
        videoPath: result.videoPath ?? null,
      },
      warnings: result.warnings,
      summary: {
        archetype: report.archetype.title,
        activeHours: Math.round(report.time.activeHours * 10) / 10,
        activeDays: report.time.activeDays,
        longestStreakDays: report.time.longestStreakDays,
        totalPrompts: report.volume.totalPrompts,
        totalTokens: report.volume.totalTokens,
        estimatedApiUsd: Math.round(report.spend.estimatedApiUsd * 100) / 100,
        estimatedRoiMultiple: report.spend.estimatedRoiMultiple ?? null,
        sourcesFound: report.sources.filter((s) => s.found).map((s) => s.id),
      },
      report,
    };
    stdout.write(JSON.stringify(payload, null, 2) + "\n");
    return;
  }

  printSummaryBox(report, c, print);
  for (const warning of result.warnings)
    print(`  ${c.red("!")} ${c.dim(warning)}`);
  print("");
  print(`  ${c.lime("✓")} ${c.bold(c.ink("Story:"))}      ${result.htmlPath}`);
  if (result.shareCardPngPath)
    print(
      `  ${c.lime("✓")} ${c.bold(c.ink("Share card:"))} ${result.shareCardPngPath}`,
    );
  if (result.slidePngPaths.length)
    print(
      `  ${c.lime("✓")} ${c.bold(c.ink("Slides:"))}     ${result.slidePngPaths.length} PNGs in ${resolve(outDir, "slides")}`,
    );
  if (result.videoPath)
    print(
      `  ${c.lime("✓")} ${c.bold(c.ink("Video:"))}      ${result.videoPath}`,
    );
  print("");

  if (!v["no-open"]) {
    const url = pathToFileURL(resolve(result.htmlPath)).href;
    const child = spawn(
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "rundll32"
          : "xdg-open",
      process.platform === "win32"
        ? ["url.dll,FileProtocolHandler", url]
        : [url],
      { stdio: "ignore", detached: true },
    );
    child.on("error", () =>
      print(`  ${c.dim("Open the HTML file above to view your story.")}`),
    );
    child.unref();
  }
}

main().catch((error) => {
  stderr.write(
    "vibewrap · " +
      (error instanceof Error ? error.message : String(error)) +
      "\n",
  );
  process.exitCode = 1;
});
