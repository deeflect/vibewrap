import type { SlideId, WrappedReport } from "../schema.js";
import {
  C, MONO, SANS, esc, vibewrapMark, archetypeEmblemSvg, openerSvg, rhythmSvg, sparklineSvg,
  spendSvg, rosterSvg, rageSvg, styleSvg, firepowerSvg, terminalSvg, leverageSvg,
  fmtCompact, fmtNum, compactStat, tidyNums, providerStripSvg,
} from "./svgs.js";

/* ───────────── formatting ───────────── */

export { fmtCompact };
export const fmtInt = fmtNum;
export const fmtUsd = (v: number) => "$" + fmtNum(v);
const fmt1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-US");

export const SLIDE_LABELS: Record<SlideId, string> = {
  opener: "Opener", rhythm: "Rhythm", spend: "Spend", roster: "Roster", rage: "Rage", style: "Style",
  firepower: "Firepower", terminal: "Terminal", leverage: "Leverage", archetype: "Archetype", share: "Share",
};

/* ───────────── shared pieces ───────────── */

/** Fit the mono hero (plus its cursor block) into the 444px column. */
function hero(raw: string, unit: string, delay = 0.2): string {
  const text = compactStat(raw);
  const size = Math.max(64, Math.min(128, Math.floor(376 / (Math.max(text.length, 1) * 0.6))));
  return `<div class="hero" data-in="${delay}"><span class="num" data-count="${delay}" style="font-size:${size}px;line-height:${Math.round(size * 0.875)}px">${esc(text)}</span><span class="cur blink" style="width:${Math.round(size * 0.44)}px;height:${Math.round(size * 0.75)}px"></span></div>
<div class="unit" data-in="${delay + 0.15}">${esc(unit)}</div>`;
}
const line = (t: string | undefined, d: number) => (t ? `<p class="line" data-in="${d}">${esc(tidyNums(t))}</p>` : "");
const sub = (t: string | undefined, d: number) => (t ? `<p class="sub" data-in="${d}">${esc(tidyNums(t))}</p>` : "");
const foot = (t: string | undefined, d: number) => (t ? `<p class="foot" data-in="${d}">${esc(tidyNums(t))}</p>` : "");
const stat = (s: { value: string }) => compactStat(tidyNums(s.value));

function split(a: number, b: number, la: string, lb: string, d: number): string {
  const tot = Math.max(1, a + b);
  return `<div class="splitwrap" data-in="${d}"><div class="split"><i style="flex:${Math.max(a / tot, 0.02)};background:${C.ink}" data-grow="${d + 0.1}" data-axis="x"></i><i style="flex:${Math.max(b / tot, 0.02)};background:${C.muted}" data-grow="${d + 0.3}" data-axis="x"></i></div>
<div class="splitlabels"><span>${esc(la)}</span><span class="dim">${esc(lb)}</span></div></div>`;
}

function rows(items: Array<{ label: string; value: string }>, d: number): string {
  if (!items.length) return "";
  return `<div class="rows">${items.map((it, i) => `<div class="row" data-in="${d + i * 0.05}"><span>${esc(it.label)}</span><span class="v">${esc(stat(it))}</span></div>`).join("")}</div>`;
}

function frame(id: SlideId, index: number, total: number, viz: string, block: string, extraClass = ""): string {
  return `<section class="slide ${extraClass}" data-slide="${id}" aria-label="${esc(SLIDE_LABELS[id])}, ${index + 1} of ${total}">
<header class="top" data-in="0"><div class="brand">${vibewrapMark(20)}<span>vibewrap</span></div><span class="count">${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}</span></header>
<div class="viz" data-in="0.08">${viz}</div>
<div class="block">${block}</div>
</section>`;
}

/* ───────────── slides ───────────── */

type Render = (r: WrappedReport) => { viz: string; block: string; cls?: string };

const SLIDES: Record<SlideId, Render> = {
  opener: (r) => ({
    viz: openerSvg(r),
    block: `<p class="eyebrow" data-in="0.1">${esc(r.handle ? `@${r.handle}'s ${r.year}, wrapped.` : `Your ${r.year}, wrapped.`)}</p>
${hero(fmtInt(r.time.activeHours), "hrs")}${line(r.time.comparison.headline, 0.55)}${sub(r.time.streakLine, 0.7)}`,
  }),

  rhythm: (r) => {
    const m = r.time.monthly;
    const activeM = m.filter((p) => p.prompts > 0);
    const peakM = activeM.length > 1 ? activeM.reduce((a, b) => (b.prompts > a.prompts ? b : a)) : undefined;
    const growth = r.time.growthMultiple && activeM.length > 1 && peakM && peakM !== activeM[0]
      ? `${fmt1(r.time.growthMultiple)}× busier in ${peakM.label} than ${activeM[0]!.label}.`
      : undefined;
    const pd = r.time.peakDay;
    return {
      viz: rhythmSvg(r),
      block: `${hero(r.time.peakHourLabel, "peak hour")}${line(`${r.time.chronotype}.`, 0.55)}
${growth ? `<div class="sub withspark" data-in="0.7"><span>${esc(growth)}</span>${sparklineSvg(m.map((p) => p.hours))}</div>` : ""}
${foot(pd ? `Busiest day: ${pd.label} · ${fmtInt(pd.prompts)} prompts${pd.topProject ? ` · ${pd.topProject}` : ""}` : undefined, 0.85)}`,
    };
  },

  spend: (r) => {
    const s = r.spend;
    const roi = s.estimatedRoiMultiple;
    return {
      viz: spendSvg(r),
      block: `${hero(fmtUsd(s.estimatedApiUsd), "API list value")}${line(s.comparison.headline, 0.55)}
${roi ? `<p class="sub" data-in="0.7"><span class="lime">${esc(fmt1(roi))}×</span> what you paid in subscriptions, at list rates.</p>` : sub(s.cacheLine ?? s.comparison.sub, 0.7)}
${foot(s.disclaimer, 0.85)}`,
    };
  },

  roster: (r) => ({
    viz: rosterSvg(r),
    block: `${hero(fmtCompact(r.volume.totalTokens), "tokens")}${line(r.roster.headline, 0.55)}${sub(r.roster.evolution?.line ?? r.volume.comparison.headline, 0.7)}`,
  }),

  rage: (r) => {
    const g = r.rage;
    let heroText: string, unit: string, bar = "", list: Array<{ label: string; value: string }> = [];
    if (g.mode === "git" && g.gitRoast) {
      heroText = fmtInt(g.gitRoast.fixCommits); unit = "fix commits";
      list = g.gitRoast.topCommitWords.slice(0, 4).map((w) => ({ label: w.word, value: fmtInt(w.count) }));
    } else if (g.toneBucket === "polite") {
      heroText = fmtInt(g.politeness); unit = "pleases";
      bar = split(g.politeness, g.swears, `${fmtInt(g.politeness)} pleases`, `${fmtInt(g.swears)} swears`, 0.4);
      list = g.topPolite.slice(0, 3).map((w) => ({ label: w.word, value: fmtInt(w.count) }));
    } else if (g.toneBucket === "stoic" || g.mode === "none") {
      heroText = fmtInt(g.swears); unit = "swears";
    } else {
      heroText = `${fmt1(g.curseToPleaseRatio)}×`; unit = "swears per please";
      bar = split(g.swears, g.politeness, `${fmtInt(g.swears)} swears`, `${fmtInt(g.politeness)} pleases`, 0.4);
      list = g.topNameCalls.slice(0, 4).map((w) => ({ label: w.word, value: fmtInt(w.count) }));
    }
    // rageSvg already shows the typo when the tone is hot; the polite subline repeats the bar.
    const typoShown = g.mode !== "none" && g.typoRage.length > 0 && (g.toneBucket === "feral" || g.toneBucket === "spicy");
    const footText = typoShown ? g.subline : g.toneBucket === "polite" ? undefined : g.typoLine ?? g.subline;
    return {
      viz: rageSvg(r),
      block: `${hero(heroText, unit)}${bar}${line(g.headline, 0.6)}${rows(list, 0.75)}${foot(footText, 1)}`,
      cls: "dense",
    };
  },

  style: (r) => {
    const s = r.style;
    return {
      viz: styleSvg(r),
      block: `${hero(fmtInt(s.oneWordPrompts), "one-word prompts")}${line(s.headline, 0.55)}
${sub(s.marathonLine ?? (s.longestSessionMessages ? `Longest thread: ${fmtInt(s.longestSessionMessages)} messages.` : undefined), 0.7)}
${foot(s.rubberStampPct ? `${Math.round(s.rubberStampPct)}% of prompts were yes, ok or continue.` : undefined, 0.85)}`,
    };
  },

  firepower: (r) => {
    const f = r.firepower;
    const [h, u] = f.subagentsSpawned > 0 ? [fmtInt(f.subagentsSpawned), "subagents"]
      : f.toolCalls > 0 ? [fmtCompact(f.toolCalls), "tool calls"]
      : [fmtInt(f.gitStats?.commits ?? 0), "commits"];
    const ai = f.aiCodeTracking;
    return {
      viz: firepowerSvg(r),
      block: `${hero(h, u)}${ai ? split(ai.aiLinesAdded, ai.humanLinesAdded, `AI ${Math.round(ai.aiSharePct)}%`, `human ${100 - Math.round(ai.aiSharePct)}%`, 0.4) : ""}
${line(f.headline, 0.6)}${sub(f.subline ?? (f.toolCalls ? `${fmtInt(f.toolCalls)} tool calls. ${fmtInt(f.toolCallsPerActiveDay)} a day.` : undefined), 0.75)}`,
    };
  },

  terminal: (r) => {
    const t = r.terminal;
    const [h, u] = t.agentLaunchCount > 0 ? [fmtInt(t.agentLaunchCount), "agent launches"] : [fmtInt(t.totalCommands), "commands"];
    const bits = [t.sudoCount ? `sudo ×${fmtInt(t.sudoCount)}` : "", t.forcePushCount ? `push --force ×${fmtInt(t.forcePushCount)}` : ""].filter(Boolean);
    return {
      viz: terminalSvg(r),
      block: `${hero(h, u)}${line(t.headline, 0.55)}${sub(t.subline, 0.7)}${bits.length ? `<p class="foot mono" data-in="0.85">${esc(bits.join("  ·  "))}</p>` : ""}`,
    };
  },

  leverage: (r) => {
    const l = r.leverage;
    const typed = [l.userWords ? `${fmtCompact(l.userWords)} words typed` : "", l.novelsTyped ? `${fmt1(l.novelsTyped)} novels` : ""].filter(Boolean).join(" · ");
    return {
      viz: leverageSvg(r),
      block: `${hero(`1 : ${fmtInt(l.leverageRatio)}`, "your words : agent words")}${line(l.headline, 0.55)}${sub(l.subline, 0.7)}${foot(typed, 0.85)}`,
    };
  },

  archetype: (r) => {
    const a = r.archetype;
    return {
      viz: `<div class="emblemwrap" data-pop="0.15">${archetypeEmblemSvg(a.id, 200, a.title)}</div>`,
      block: `<p class="eyebrow" data-in="0.3">Your ${r.year} archetype</p>
<h2 class="title" data-in="0.4">${esc(a.title)}<span class="cur inline blink"></span></h2>
<p class="caption" data-in="0.6">${esc(a.caption)}</p>${rows(a.traits.slice(0, 3), 0.8)}`,
    };
  },

  share: (r) => {
    const a = r.archetype, sc = r.shareCard;
    return {
      viz: `<div class="emblemwrap" data-pop="0.15">${archetypeEmblemSvg(a.id, 132, a.title)}</div>`,
      block: `<p class="eyebrow" data-in="0.25">${esc(r.handle ? `@${r.handle} · ${r.year}` : String(r.year))}</p>
<h2 class="title sm" data-in="0.35">${esc(a.title)}<span class="cur inline blink"></span></h2>
<div class="grid">${sc.stats.slice(0, 4).map((s, i) => `<div class="cell" data-in="${0.5 + i * 0.06}"><span class="v" data-count="${0.5 + i * 0.06}">${esc(stat(s))}</span><span class="l">${esc(s.label)}</span></div>`).join("")}</div>
<p class="sub" data-in="0.85">${esc(sc.headline)}</p>
<div class="sharefoot" data-in="1">${providerStripSvg(r, 4) || `<span>${esc(sc.rosterLine)}</span>`}<span class="tag">${esc(sc.footerTag)}</span></div>`,
      cls: "share",
    };
  },
};

export function renderSlide(id: SlideId, r: WrappedReport, index: number, total: number): string {
  const s = SLIDES[id](r);
  return frame(id, index, total, s.viz, s.block, s.cls);
}

/** Dedicated 1200x675 X/social share card. */
export function renderShareCard(r: WrappedReport): string {
  const a = r.archetype, sc = r.shareCard;
  const titleSize = a.title.length > 26 ? 64 : 80;
  return `<section class="card" aria-label="Share card">
<div class="cl">
  <div class="brand" data-in="0">${vibewrapMark(20)}<span>vibewrap</span><span class="yr">${r.year}</span></div>
  <div class="cmid">
    <div data-pop="0.1">${archetypeEmblemSvg(a.id, 72, a.title)}</div>
    <h2 class="ctitle" data-in="0.2" style="font-size:${titleSize}px;line-height:${titleSize + 4}px">${esc(a.title)}<span class="cur inline blink"></span></h2>
    <p class="chead" data-in="0.4">${esc(sc.headline)}</p>
  </div>
  <div class="croster" data-in="0.6">${providerStripSvg(r, 5) || esc(sc.rosterLine)}</div>
</div>
<div class="cr">
  <div class="cstats">${sc.stats.slice(0, 4).map((s, i) => `<div class="cstat" data-in="${0.3 + i * 0.06}"><span class="v" data-count="${0.3 + i * 0.06}">${esc(stat(s))}</span><span class="l">${esc(s.label)}</span></div>`).join("")}</div>
  <div class="ctag" data-in="0.7">${esc(sc.footerTag)}</div>
</div>
</section>`;
}

/* ───────────── styles ───────────── */

export const SLIDE_CSS = `
.slide,.card{--bg:${C.bg};--surface:${C.surface};--line:${C.line};--ink:${C.ink};--sec:${C.sec};--muted:${C.muted};--lime:${C.lime};--red:${C.red};
  font-family:${SANS};color:var(--ink);background:var(--bg);box-sizing:border-box;overflow:hidden;-webkit-font-smoothing:antialiased;font-synthesis:none}
.slide *,.card *{box-sizing:border-box;margin:0}
.slide{position:absolute;left:0;top:0;width:540px;height:960px;padding:48px 48px 56px;display:flex;flex-direction:column;visibility:hidden}
.slide.on{visibility:visible}
.top{display:flex;justify-content:space-between;align-items:center;height:24px;flex-shrink:0}
.brand{display:flex;gap:8px;align-items:center;font-size:16px;line-height:24px;font-weight:500;letter-spacing:-0.005em}
.count,.yr{font-family:${MONO};font-size:14px;line-height:24px;color:var(--muted);font-variant-numeric:tabular-nums}
.viz{flex:1;min-height:0;display:flex;align-items:center;padding:36px 0 40px}
.viz svg.pun{display:block;width:100%;height:auto;max-height:100%}
.block{flex-shrink:0;display:flex;flex-direction:column}
.eyebrow{font-size:18px;line-height:26px;color:var(--sec);margin-bottom:24px}
.hero{display:flex;align-items:flex-end;gap:12px}
.num{font-family:${MONO};font-weight:500;letter-spacing:-0.04em;font-variant-numeric:tabular-nums;white-space:nowrap}
.cur{display:block;background:var(--lime);flex-shrink:0;margin-bottom:4px}
.cur.inline{display:inline-block;width:0.42em;height:0.78em;margin:0 0 0 0.14em;vertical-align:-0.08em}
.unit{margin-top:16px;font-family:${MONO};font-size:28px;line-height:36px;color:var(--sec)}
.line{margin-top:40px;font-size:32px;line-height:40px;font-weight:500;letter-spacing:-0.01em;max-width:430px;text-wrap:balance}
.sub{margin-top:16px;font-size:18px;line-height:26px;color:var(--sec);text-wrap:pretty;max-width:440px}
.withspark{display:flex;align-items:center;gap:16px;justify-content:space-between}
.foot{margin-top:28px;font-size:14px;line-height:20px;color:var(--muted)}
.mono{font-family:${MONO}}
.lime{color:var(--lime);font-family:${MONO}}
.splitwrap{margin-top:28px;display:flex;flex-direction:column;gap:12px}
.split{display:flex;gap:4px;height:12px}.split i{display:block;border-radius:2px;min-width:6px}
.splitlabels{display:flex;justify-content:space-between;font-family:${MONO};font-size:16px;line-height:24px;font-variant-numeric:tabular-nums}
.dim{color:var(--sec)}
.rows{margin-top:24px;display:flex;flex-direction:column;font-size:18px;line-height:32px}
.row{display:flex;justify-content:space-between;gap:16px}
.row .v{font-family:${MONO};font-size:16px;color:var(--sec);font-variant-numeric:tabular-nums}
.dense .line{margin-top:44px}.dense .viz{padding:28px 0 36px}
.emblemwrap{display:flex}
.title{font-size:56px;line-height:60px;font-weight:500;letter-spacing:-0.03em;text-wrap:balance}
.title.sm{font-size:44px;line-height:48px}
.caption{margin-top:20px;font-size:20px;line-height:28px;color:var(--sec);text-wrap:pretty}
.grid{margin-top:32px;display:grid;grid-template-columns:1fr 1fr;column-gap:24px}
.cell{display:flex;flex-direction:column;gap:2px;padding:16px 0;border-top:1px solid rgba(238,240,245,0.1)}
.cell .v,.cstat .v{font-family:${MONO};font-size:36px;line-height:42px;font-weight:500;letter-spacing:-0.02em;font-variant-numeric:tabular-nums;white-space:nowrap}
.cell .l,.cstat .l{font-size:14px;line-height:20px;color:var(--sec)}
.share .sub{margin-top:24px}
.sharefoot{margin-top:32px;display:flex;flex-direction:column;gap:14px;font-family:${MONO};font-size:12px;line-height:20px;color:var(--muted)}
.sharefoot .tag{color:var(--ink);font-size:14px;white-space:nowrap}
.card{position:absolute;left:0;top:0;width:1200px;height:675px;padding:48px 56px;display:flex;gap:64px}
.cl{flex:1;display:flex;flex-direction:column;min-width:0}
.cl .brand{gap:8px}.cl .yr{margin-left:4px}
.cmid{margin-top:auto;margin-bottom:auto;display:flex;flex-direction:column;gap:0}
.ctitle{margin-top:28px;font-weight:500;letter-spacing:-0.03em;max-width:640px;text-wrap:balance}
.chead{margin-top:28px;font-size:22px;line-height:32px;color:var(--sec);max-width:480px;text-wrap:balance}
svg.pstrip{display:block;max-width:100%;height:auto}
.croster{font-family:${MONO};font-size:14px;line-height:24px;color:var(--muted)}
.cr{width:360px;flex-shrink:0;display:flex;flex-direction:column}
.cstats{margin:auto 0;display:flex;flex-direction:column;border-bottom:1px solid rgba(238,240,245,0.1)}
.cstat{display:flex;gap:12px;align-items:baseline;padding:20px 0;border-top:1px solid rgba(238,240,245,0.1)}
.cstat .v{font-size:40px;line-height:44px}.cstat .l{font-size:16px;line-height:24px}
.ctag{text-align:right;font-family:${MONO};font-size:14px;line-height:24px}
[data-grow],[data-pop]{transform-box:fill-box;transform-origin:center}
[data-axis=x]{transform-origin:left center}[data-axis=y]{transform-origin:center bottom}
[data-draw]{stroke-dasharray:1 1}
`;
