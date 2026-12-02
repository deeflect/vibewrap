import { join } from "node:path";
import { statSync, existsSync } from "node:fs";
import {
  Source,
  Options,
  content,
  files,
  json,
  jsonl,
  n,
  stamp,
} from "./common.js";
export async function claude(o: Options) {
  const s = new Source(o, "claude-code", "Claude Code"),
    root = o.env.CLAUDE_CONFIG_DIR || join(o.homeDir, ".claude");
  const cache = json(join(root, "stats-cache.json"));
  const history = new Set<string>();
  await jsonl(join(root, "history.jsonl"), (r) => {
    const t = stamp(r.timestamp),
      id = String(r.sessionId ?? t);
    if (!s.valid(t)) return;
    history.add(id);
    s.prompt(t, id, r.display, r.project);
  });
  const days = Array.isArray(cache?.dailyActivity) ? cache.dailyActivity : [];
  const dayTime = (d: string) => stamp(d + "T12:00:00");
  const last = cache?.lastComputedDate ?? days.at(-1)?.date;
  const first = cache?.firstSessionDate ?? days[0]?.date;
  const scoped =
    first &&
    last &&
    String(first).startsWith(String(o.year)) &&
    String(last).startsWith(String(o.year));
  const hasModel = scoped && Object.keys(cache?.modelUsage ?? {}).length > 0;
  const daily = Array.isArray(cache?.dailyModelTokens)
    ? cache.dailyModelTokens
    : [];
  const cached = Boolean(days.length && (hasModel || daily.length));
  if (history.size) s.note("history");
  if (cached) {
    s.note("stats-cache");
    for (const d of days)
      if (s.valid(dayTime(d.date))) {
        s.tools += n(d.toolCallCount);
        s.event(dayTime(d.date), undefined, 0, 0, 0, false);
      }
    if (hasModel) {
      for (const [model, u] of Object.entries(cache.modelUsage))
        s.add(
          dayTime(days.at(-1).date),
          model,
          u as any,
          undefined,
          false,
        );
      // Lifetime category totals have no reliable per-month breakdown.
      for (const e of s.events) e.tokens = 0;
    }
    for (const d of daily)
      for (const [model, tokens] of Object.entries(d.tokensByModel ?? {})) {
        if (hasModel)
          s.event(dayTime(d.date), undefined, 0, 0, n(tokens), false);
        else
          s.add(dayTime(d.date), model, { unknown: tokens }, undefined, false);
      }
    if (
      scoped &&
      cache.longestSession &&
      s.valid(stamp(cache.longestSession.startTime))
    ) {
      const a = cache.longestSession,
        t = stamp(a.startTime);
      s.sessionStats.set("cache-longest", {
        count: n(a.messageCount),
        first: t,
        last: t + n(a.duration),
      });
    }
  }
  const missingAfter = String(last ?? "").slice(0, 10);
  const cutoff = new Date(missingAfter + "T23:59:59.999").getTime();
  const historyBeyond = s.events.some((e) => e.timed && e.t > cutoff);
  const currentYear = o.year === new Date().getFullYear();
  const stale =
    currentYear && Number.isFinite(cutoff) && Date.now() - cutoff > 86400000;
  if (
    !cached ||
    historyBeyond ||
    stale ||
    o.year > Number(String(last).slice(0, 4)) ||
    !history.size
  ) {
    const seen = new Set<string>();
    let remaining = 256 << 20;
    for (const f of files(join(root, "projects"), /\.jsonl$/)) {
      let size;
      try {
        const st = statSync(f);
        if (cached && history.size && st.mtimeMs <= cutoff) continue;
        size = st.size;
      } catch {
        continue;
      }
      await jsonl(
        f,
        (r) => {
          const t = stamp(r.timestamp);
          if (!s.valid(t)) return;
          const m = r.message ?? {},
            id = String(r.sessionId ?? f);
          if (
            r.type === "user" &&
            !r.isMeta &&
            !history.has(id) &&
            content(m.content)
          )
            s.prompt(t, id, content(m.content), r.cwd);
          if (r.type !== "assistant" || (cached && t <= cutoff)) return;
          if (m.id && seen.has(m.id)) return;
          if (m.id) seen.add(m.id);
          s.message(t, id);
          s.event(t, r.cwd);
          s.tools += Array.isArray(m.content)
            ? m.content.filter((x: any) => x?.type === "tool_use").length
            : 0;
          if (m.usage) s.add(t, m.model, m.usage);
        },
        Math.min(size || 1, remaining),
      );
      remaining -= size;
      if (remaining <= 0) {
        s.note("transcript byte limit reached");
        break;
      }
    }
    if (existsSync(join(root, "projects"))) s.note("transcripts");
  }
  const summary = s.summary.bind(s);
  s.summary = () => ({
    ...summary(),
    sessions: Math.max(
      s.sessions.size,
      days
        .filter((d: any) => s.valid(dayTime(d.date)))
        .reduce((v: number, d: any) => v + n(d.sessionCount), 0),
      scoped ? n(cache.totalSessions) : 0,
    ),
  });
  return s;
}
