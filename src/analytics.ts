import { homedir } from "node:os";
import { claude } from "./scanners/claude-code.js";
import { codex } from "./scanners/codex.js";
import { cursor } from "./scanners/cursor.js";
import { opencode } from "./scanners/opencode.js";
import { antigravity } from "./scanners/antigravity.js";
import { t3 } from "./scanners/t3-code.js";
import { editors, aider } from "./scanners/editors.js";
import { shell } from "./scanners/shell.js";
import { discover, git } from "./scanners/git.js";
import { Source, Options, bump, ranked, total } from "./scanners/common.js";
import { price } from "./pricing.js";
import { archetype } from "./archetypes.js";
import { compact, fmt, money, timeLine, tokenLine } from "./comparisons.js";
import type {
  WrappedReport as Report,
  DetectedSource,
  ProjectStat,
  SlideId,
} from "./schema.js";

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const day = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
function eventHours(
  times: Set<number>,
  visit: (t: number, hours: number) => void,
) {
  const sorted = [...times].sort((a, b) => a - b);
  for (const [i, t] of sorted.entries()) {
    const before = t - (sorted[i - 1] ?? -Infinity),
      after = (sorted[i + 1] ?? Infinity) - t;
    visit(t, before <= 1200000 ? before / 3600000 : after > 1200000 ? 0.05 : 0);
  }
}
function rhythm(o: Options, sources: Source[]) {
  const monthly = Array.from({ length: 12 }, (_, i) => ({
    month: o.year + "-" + String(i + 1).padStart(2, "0"),
    label: new Date(o.year, i, 1).toLocaleString("en-US", { month: "short" }),
    prompts: 0,
    hours: 0,
    tokens: 0,
    commits: 0,
  }));
  const dates = new Map<
      string,
      { prompts: number; count: number; hours: number }
    >(),
    times = new Set<number>(),
    hist = Array<number>(24).fill(0);
  for (const s of sources)
    for (const e of s.events) {
      const d = new Date(e.t),
        p = monthly[d.getMonth()],
        k = day(d),
        v = dates.get(k) ?? { prompts: 0, count: 0, hours: 0 };
      p.prompts += e.prompts;
      p.tokens += e.tokens;
      p.commits += e.commits;
      v.prompts += e.prompts;
      dates.set(k, v);
      if (e.timed) times.add(e.t);
    }
  let weekend = 0;
  eventHours(times, (t, hours) => {
    const d = new Date(t),
      v = dates.get(day(d))!;
    hist[d.getHours()]++;
    v.count++;
    if ([0, 6].includes(d.getDay())) weekend++;
    v.hours += hours;
    monthly[d.getMonth()].hours += hours;
  });
  const activeHours = sum(monthly.map((m) => m.hours)),
    peakHour = hist.indexOf(Math.max(...hist));
  let last = 0,
    streak = 0,
    longest = 0;
  for (const k of [...dates.keys()].sort()) {
    const cur = Date.parse(k);
    streak = cur - last === 86400000 ? streak + 1 : 1;
    longest = Math.max(longest, streak);
    last = cur;
  }
  const peak = [...dates].sort(
    (a, b) => b[1].prompts - a[1].prompts || b[1].count - a[1].count,
  )[0];
  const active = monthly.filter((m) => m.prompts > 0);
  const time: Report["time"] = {
    activeHours,
    activeDays: dates.size,
    longestStreakDays: longest,
    weekendPct: times.size ? (100 * weekend) / times.size : 0,
    hourHistogram: hist,
    peakHour,
    peakHourLabel: (peakHour % 12 || 12) + " " + (peakHour < 12 ? "AM" : "PM"),
    chronotype:
      peakHour < 6
        ? "Pre-dawn"
        : peakHour < 12
          ? "Morning"
          : peakHour < 18
            ? "Afternoon"
            : "Evening",
    monthly,
    comparison: { headline: timeLine(activeHours) },
    streakLine: fmt(longest) + " days straight.",
  };
  if (active.length > 1) {
    const peakMonth = active.reduce((a, b) => (b.prompts > a.prompts ? b : a));
    if (peakMonth !== active[0])
      time.growthMultiple = peakMonth.prompts / active[0].prompts;
  }
  if (peak)
    time.peakDay = {
      date: peak[0],
      label: new Date(peak[0] + "T12:00:00").toLocaleString("en-US", {
        month: "short",
        day: "numeric",
      }),
      prompts: peak[1].prompts,
      hours: peak[1].hours,
    };
  return time;
}
function projectList(sources: Source[], redact: boolean) {
  const map = new Map<string, ProjectStat>(),
    times = new Map<string, Set<number>>();
  for (const s of sources)
    for (const e of s.events) {
      if (!e.project) continue;
      const name = e.project
        .split(/[\\/]/)
        .filter(Boolean)
        .pop()
        ?.replace(/[\x00-\x1f]/g, "")
        .slice(0, 80);
      if (!name) continue;
      if (e.timed) {
        const ts = times.get(e.project) ?? new Set();
        ts.add(e.t);
        times.set(e.project, ts);
      }
      const p = map.get(e.project) ?? {
        name,
        prompts: 0,
        commits: 0,
        hours: 0,
        sharePct: 0,
      };
      p.prompts += e.prompts;
      p.commits += e.commits;
      map.set(e.project, p);
    }
  for (const [path, ts] of times)
    eventHours(ts, (_t, h) => {
      map.get(path)!.hours += h;
    });
  const list = [...map.values()]
    .filter((p) => p.prompts + p.commits > 0)
    .sort((a, b) => b.prompts + b.commits - a.prompts - a.commits);
  const count = sum(list.map((p) => p.prompts + p.commits));
  for (const [i, p] of list.entries()) {
    if (redact) {
      let index = i + 1,
        label = "";
      while (index) {
        index--;
        label = String.fromCharCode(65 + (index % 26)) + label;
        index = Math.floor(index / 26);
      }
      p.name = "Project " + label;
    }
    p.sharePct = (100 * (p.prompts + p.commits)) / count;
  }
  return list;
}

export type ScanOptions = Partial<Options> & {
  monthlySpendUsd?: number;
  onSource?: (s: DetectedSource) => void;
};
export async function buildReport(input: ScanOptions = {}): Promise<Report> {
  const o: Options = {
    homeDir: input.homeDir ?? homedir(),
    year: input.year ?? new Date().getFullYear(),
    env: input.env ?? (input.homeDir ? {} : process.env),
    platform: input.platform ?? process.platform,
    gitDirs: input.gitDirs ?? [],
    redactProjects: input.redactProjects ?? false,
  };
  const sources: Source[] = [];
  const add = (s: Source) => {
    sources.push(s);
    input.onSource?.(s.summary());
  };
  for (const scan of [claude, codex, cursor, opencode]) add(await scan(o));
  for (const s of [...(await antigravity(o)), ...(await editors(o))]) add(s);
  add(await t3(o, sources));
  const sh = await shell(o);
  add(sh);
  const repos = discover(
    o,
    sources.flatMap((s) => [...s.projects]),
  );
  add(await aider(o, repos));
  const g = git(o, repos);
  add(g);
  const summary = sources.map((s) => s.summary()),
    time = rhythm(o, sources);
  const tools = summary.filter(
    (s) => s.found && s.id !== "git" && s.id !== "shell",
  );
  const count = (
    key:
      | "textCount"
      | "chars"
      | "wordCount"
      | "tools"
      | "agents"
      | "approvals"
      | "caps",
  ) => sum(sources.map((s) => s[key]));
  const usage = sources.flatMap((s) => s.usage),
    activeMonths = new Set(
      sources
        .filter((s) => s.id !== "shell" && s.id !== "git")
        .flatMap((s) => s.events.map((e) => new Date(e.t).getMonth())),
    ).size;
  const { spend, topModels } = price(
    usage,
    activeMonths,
    input.monthlySpendUsd,
  );
  const totalTokens = sum(usage.map(total)),
    totalPrompts = sum(tools.map((s) => s.prompts)),
    totalSessions = sum(tools.map((s) => s.sessions));
  const volume = {
    totalPrompts,
    totalTokens,
    totalSessions,
    inputTokens: sum(usage.map((u) => u.input)),
    outputTokens: sum(usage.map((u) => u.output)),
    cacheReadTokens: sum(usage.map((u) => u.read)),
    cacheWriteTokens: sum(usage.map((u) => u.write)),
    wikipediaCopies: totalTokens / 6.3e9,
    novelsEquivalent: totalTokens / 105000,
    paperStackKm: ((totalTokens * 0.75) / 300) * 0.0000001,
    readingYears: (totalTokens * 0.75) / (250 * 60 * 24 * 365),
    comparison: { headline: tokenLine(totalTokens) },
  };
  // Use the same unit for every tool's share. Session totals exist even without text logs.
  const roster: Report["roster"] = {
    available: !!tools.length,
    totalToolsUsed: tools.length,
    totalModelsUsed: topModels.length,
    topModels,
    toolBreakdown: tools
      .map((s) => ({
        id: s.id,
        label: s.label,
        count: s.sessions,
        sharePct: totalSessions ? (100 * s.sessions) / totalSessions : 0,
      }))
      .sort((a, b) => b.count - a.count),
    headline:
      fmt(tools.length) +
      " tools. " +
      fmt(topModels.length) +
      " recorded models.",
  };
  const dated = usage
    .filter((u) => u.model !== "unknown")
    .sort((a, b) => a.t - b.t);
  if (dated.length > 1 && dated[0].model !== dated.at(-1)!.model)
    roster.evolution = {
      earlyModel: dated[0].model,
      lateModel: dated.at(-1)!.model,
      line:
        "Started on " +
        dated[0].model +
        ". Finished on " +
        dated.at(-1)!.model +
        ".",
    };
  function vocab(key: keyof Source["vocab"]) {
    const m = new Map<string, number>();
    for (const s of sources) for (const [k, v] of s.vocab[key]) bump(m, k, v);
    return ranked(m);
  }
  const topSwears = vocab("swears"),
    topPolite = vocab("polite"),
    topNameCalls = vocab("names"),
    typoRage = vocab("typos"),
    topOneWords = vocab("one");
  const tally = (a: typeof topSwears) => sum(a.map((v) => v.count));
  const swears = tally(topSwears),
    politeness = tally(topPolite),
    ratio = swears / Math.max(1, politeness),
    texts = count("textCount");
  const rage: Report["rage"] = {
    mode: texts ? "prompts" : g.gitStats ? "git" : "none",
    swears,
    politeness,
    curseToPleaseRatio: ratio,
    toneBucket:
      politeness > swears * 2
        ? "polite"
        : ratio >= 3
          ? "feral"
          : swears
            ? "spicy"
            : "stoic",
    nameCallsTotal: tally(topNameCalls),
    topNameCalls,
    topSwears,
    topPolite,
    typoRage,
    allCapsCount: count("caps"),
    headline: topNameCalls.length
      ? "The agent now answers to " + topNameCalls[0].word + "."
      : politeness || swears
        ? fmt(politeness) + " pleases. " + fmt(swears) + " swears."
        : "Zero swears. Pure spec sheets.",
  };
  if (typoRage.length)
    rage.typoLine =
      "Typed '" + typoRage[0].word + "' " + typoRage[0].count + " times.";
  if (rage.mode === "git") {
    const get = (w: string) => g.gitWords.get(w) ?? 0;
    rage.gitRoast = {
      fixCommits: get("fix"),
      wipCommits: get("wip"),
      revertCommits: get("revert"),
      panicCommits: g.panicCommits,
      topCommitWords: ranked(g.gitWords),
    };
    rage.headline =
      fmt(get("fix")) + " fix commits. " + fmt(get("revert")) + " reverts.";
  }
  const longest = sources
      .flatMap((s) => [...s.sessionStats.values()])
      .sort((a, b) => b.count - a.count)[0],
    userChars = count("chars"),
    userWords = count("wordCount"),
    one = tally(topOneWords);
  const style: Report["style"] = {
    available: texts > 0 || !!longest,
    oneWordPrompts: one,
    topOneWords,
    rubberStampCount: count("approvals"),
    rubberStampPct: texts ? (100 * count("approvals")) / texts : 0,
    longestSessionMessages: longest?.count ?? 0,
    avgPromptChars: texts ? userChars / texts : 0,
    headline:
      one >= 20
        ? "You manage like a traffic light."
        : one
          ? fmt(one) + " one-word prompts."
          : "The longest thread ran to " +
            fmt(longest?.count ?? 0) +
            " messages.",
  };
  if (longest) {
    style.longestSessionDate = day(new Date(longest.first));
    style.longestSessionHours = (longest.last - longest.first) / 3600000;
    style.marathonLine = fmt(longest.count) + " messages in one session.";
  }
  const tracking = sources.find((s) => s.tracking)?.tracking,
    toolCalls = count("tools"),
    agents = count("agents");
  const firepower: Report["firepower"] = {
    available: !!(toolCalls || agents || tracking || g.gitStats),
    toolCalls,
    toolCallsPerActiveDay: toolCalls / Math.max(time.activeDays, 1),
    subagentsSpawned: agents,
    aiCodeTracking: tracking,
    gitStats: g.gitStats,
    headline:
      agents >= 50
        ? "Your subagents need their own HR."
        : agents
          ? fmt(agents) + " subagents."
          : toolCalls
            ? fmt(toolCalls) + " tool calls."
            : tracking
              ? fmt(tracking.aiSharePct) +
                "% of tracked additions came from AI."
              : fmt(g.gitStats?.commits ?? 0) + " commits.",
  };
  const allCommands = ranked(sh.commands),
    topCommands = allCommands.filter((c) => c.word !== "other"),
    topProjects = projectList(sources, o.redactProjects).slice(0, 12);
  const terminal = {
    available: !!(topCommands.length || topProjects.length),
    totalCommands: tally(allCommands),
    topCommands,
    agentLaunchCount: sh.launches,
    gitCommandCount: sh.gitCommands,
    sudoCount: sh.sudo,
    forcePushCount: sh.force,
    topProjects,
    headline: topCommands.length
      ? "Launched agents " +
        fmt(sh.launches) +
        " times. Typed git " +
        fmt(sh.gitCommands) +
        " times."
      : fmt(topProjects.length) + " projects on the books.",
  };
  const outputWordsEstimated = Math.round(volume.outputTokens * 0.75),
    leverage = {
      available: !!userWords && outputWordsEstimated > 0,
      userChars,
      userWords,
      outputWordsEstimated,
      novelsTyped: userWords / 80000,
      leverageRatio: outputWordsEstimated / Math.max(1, userWords),
      headline: fmt(userWords) + " words into the prompt box.",
    };
  const persona = archetype({ time, volume, rage, style, roster, firepower });
  const enabledSlides: SlideId[] = ["opener"];
  const signal = time.activeDays > 0 || terminal.available || roster.available;
  for (const [id, on] of [
    ["rhythm", time.activeDays],
    ["spend", spend.estimatedApiUsd],
    ["roster", roster.available],
    ["rage", rage.mode !== "none"],
    ["style", style.available],
    ["firepower", firepower.available],
    ["terminal", terminal.available],
    ["leverage", leverage.available],
    ["archetype", signal],
    ["share", signal],
  ] as const)
    if (on) enabledSlides.push(id);
  const stats: Array<{ label: string; value: string }> = [];
  if (time.activeHours >= 1)
    stats.push({
      label: "Terminal hours",
      value: fmt(Math.round(time.activeHours)),
    });
  else if (time.activeDays)
    stats.push({ label: "Active days", value: fmt(time.activeDays) });
  if (totalTokens) stats.push({ label: "Tokens", value: compact(totalTokens) });
  if (spend.estimatedApiUsd >= 1)
    stats.push({
      label: "API list value",
      value:
        spend.estimatedApiUsd >= 1000
          ? "$" + compact(spend.estimatedApiUsd)
          : money(spend.estimatedApiUsd),
    });
  if (totalPrompts) stats.push({ label: "Prompts", value: fmt(totalPrompts) });
  if (g.gitStats?.commits)
    stats.push({ label: "Commits", value: fmt(g.gitStats.commits) });
  if (terminal.totalCommands)
    stats.push({ label: "Commands", value: fmt(terminal.totalCommands) });
  const rosterNames = tools.map((s) => s.label);
  const rosterLine =
    rosterNames.length > 4
      ? rosterNames.slice(0, 4).join(" · ") +
        " · +" +
        (rosterNames.length - 4) +
        " more"
      : rosterNames.join(" · ");
  return {
    schemaVersion: 1,
    year: o.year,
    generatedAt: new Date().toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    sources: summary,
    enabledSlides,
    time,
    volume,
    spend,
    roster,
    rage,
    style,
    firepower,
    terminal,
    leverage,
    archetype: persona,
    shareCard: {
      stats: stats.slice(0, 4),
      headline: spend.estimatedApiUsd
        ? spend.comparison.headline
        : persona.caption,
      rosterLine,
      footerTag: "npx vibewrap",
    },
  };
}
