import type { ArchetypeId, WrappedReport } from "../schema.js";

/** Direction B palette. Hex only: SVGs are also drawn onto canvas, where CSS vars do not resolve. */
export const C = {
  bg: "#0B0C10",
  surface: "#12151D",
  line: "#1A1E28",
  ink: "#EEF0F5",
  sec: "#A3A9B8",
  muted: "#7A8296",
  lime: "#C8F04A",
  red: "#FF5A4E",
} as const;

export const SANS = "Geist, -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
export const MONO = "'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace";

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const n = (v: number) => Math.round(v * 10) / 10;

/** 111266925150 -> "111B". Anything under 1k stays an exact integer. */
export function fmtCompact(v: number): string {
  const units: Array<[number, string]> = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "k"]];
  for (const [d, s] of units) if (Math.abs(v) >= d) return `${(v / d).toFixed(Math.abs(v / d) >= 100 ? 0 : 1).replace(/\.0$/, "")}${s}`;
  return Math.round(v).toLocaleString("en-US");
}
/** Exact with separators below 1M, compact above: no 7+ digit run ever reaches a slide. */
export const fmtNum = (v: number) => (Math.abs(v) >= 1e6 ? fmtCompact(v) : Math.round(v).toLocaleString("en-US"));

/** Compacts a stat string that is a bare big number ("$68,420,000" -> "$68.4M"); anything else passes through. */
export function compactStat(value: string): string {
  const m = /^(\$?)([\d,]+(?:\.\d+)?)([^\d]*)$/.exec(value.trim());
  if (!m) return value;
  const v = Number(m[2]!.replace(/,/g, ""));
  return Number.isFinite(v) && v >= 1e6 ? `${m[1]}${fmtCompact(v)}${m[3]}` : value;
}

/** Copy from analytics may carry raw counts ("929,450 words"); 6+ digit runs become "929k". */
export const tidyNums = (text: string) =>
  text.replace(/\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d{6,}(?:\.\d+)?/g, (s) => {
    const v = Number(s.replace(/,/g, ""));
    return v >= 1e5 ? fmtCompact(v) : s;
  });

/* ───────────────────────── Provider / tool icons ───────────────────────── */

type IconKey = "anthropic" | "openai" | "google" | "cursor" | "opencode" | "t3" | "copilot" | "windsurf" | "cline" | "aider"
  | "zed" | "pi" | "deepseek" | "xai" | "zai" | "alibaba" | "moonshot" | "git" | "shell" | "dot";

const ICON_MATCH: Array<[RegExp, IconKey]> = [
  [/claude|anthropic|opus|sonnet|haiku|fable/, "anthropic"],
  [/codex|openai|gpt|^o\d/, "openai"],
  [/antigravity|gemini|google|^agy$/, "google"],
  [/cursor/, "cursor"],
  [/opencode/, "opencode"],
  [/^t3/, "t3"],
  [/copilot|github/, "copilot"],
  [/windsurf|codeium/, "windsurf"],
  [/cline|roo|kilo/, "cline"],
  [/aider/, "aider"],
  [/^zed/, "zed"],
  [/deepseek/, "deepseek"],
  [/xai|grok/, "xai"],
  [/z\.ai|^zai|glm|zhipu/, "zai"],
  [/alibaba|qwen/, "alibaba"],
  [/moonshot|kimi/, "moonshot"],
  [/^git\b|git repos/, "git"],
  [/shell|zsh|bash|fish|terminal/, "shell"],
  [/^pi$/, "pi"],
];

export function iconKey(idOrProvider: string): IconKey {
  const s = idOrProvider.toLowerCase().trim();
  return ICON_MATCH.find(([re]) => re.test(s))?.[1] ?? "dot";
}

/** Brand-ish marks on a 24px grid, stroked 1.75. `a` is the accent (lime when highlighted, else ink). */
function glyph(k: IconKey, c: string, a: string): string {
  const s = `stroke="${c}" stroke-width="1.75"`;
  switch (k) {
    case "anthropic": // Claude spark: twelve rays, alternating length
      return `<path d="${Array.from({ length: 12 }, (_, i) => {
        const t = (i * Math.PI) / 6, r = i % 2 ? 7 : 9.6;
        return `M${n(12 + Math.cos(t) * 2.4)} ${n(12 + Math.sin(t) * 2.4)}L${n(12 + Math.cos(t) * r)} ${n(12 + Math.sin(t) * r)}`;
      }).join("")}" stroke="${a}" stroke-width="2.1"/>`;
    case "openai": // hexagonal knot: six interlocked capsules
      return Array.from({ length: 6 }, (_, i) => `<rect x="9.2" y="2.6" width="5.6" height="11" rx="2.8" transform="rotate(${i * 60} 12 12)" ${s} stroke-width="1.5"/>`).join("");
    case "google": // Gemini four-point sparkle
      return `<path d="M12 2.5C12.6 7.6 16.4 11.4 21.5 12C16.4 12.6 12.6 16.4 12 21.5C11.4 16.4 7.6 12.6 2.5 12C7.6 11.4 11.4 7.6 12 2.5Z" fill="${a}"/>`;
    case "cursor": // isometric cube, one lit face
      return `<path d="M12 12L20.2 7.3V16.7L12 21.5Z" fill="${a}" fill-opacity="0.9"/><path d="M12 2.5L20.2 7.3V16.7L12 21.5L3.8 16.7V7.3Z" ${s}/><path d="M3.8 7.3L12 12L20.2 7.3M12 12V21.5" ${s}/>`;
    case "opencode": // square bracket box with a filled core
      return `<rect x="4" y="3" width="16" height="18" rx="1.5" ${s}/><rect x="8" y="11" width="8" height="6" fill="${a}"/>`;
    case "t3": // T3 terminal mark
      return `<rect x="2.5" y="3.5" width="19" height="17" rx="3" ${s}/><path d="M6 8.5H11.5M8.75 8.5V16" ${s}/><path d="M13.5 8.5H18L15.6 11.6C17.2 11.6 18.3 12.6 18.3 13.9C18.3 15.3 17.1 16.3 15.7 16.3C14.7 16.3 13.9 15.9 13.4 15.2" stroke="${a}" stroke-width="1.75"/>`;
    case "copilot": // visor goggles
      return `<path d="M4 14V12.2C4 7.8 7.6 5 12 5S20 7.8 20 12.2V14C20 17.8 16.4 20 12 20S4 17.8 4 14Z" ${s}/><rect x="5.6" y="9" width="5.6" height="4.6" rx="2" ${s}/><rect x="12.8" y="9" width="5.6" height="4.6" rx="2" ${s}/><path d="M10 16V17.6M14 16V17.6" stroke="${a}" stroke-width="1.9"/>`;
    case "windsurf": // stacked swell
      return `<path d="M2.5 16C5.5 16 6.5 9 10 9S13.5 16 17 16C19 16 20.5 14.6 21.5 13" ${s}/><path d="M2.5 11C5 11 6 5.5 9 5.5" stroke="${a}" stroke-width="1.75"/><path d="M2.5 20H21.5" ${s}/>`;
    case "cline": // little robot
      return `<rect x="4.5" y="8" width="15" height="12" rx="3.5" ${s}/><path d="M12 8V4.5" ${s}/><circle cx="12" cy="3.6" r="1.2" fill="${c}"/><path d="M9.3 12.6V15M14.7 12.6V15" stroke="${a}" stroke-width="2"/><path d="M2.5 13V15.5M21.5 13V15.5" ${s}/>`;
    case "aider": // A with a diff plus
      return `<path d="M3.5 20.5L9 5L14.5 20.5M5.6 15H12.4" ${s}/><path d="M18.5 4V10M15.5 7H21.5" stroke="${a}" stroke-width="1.9"/>`;
    case "zed": // Z with a bolt cut
      return `<rect x="3" y="3" width="18" height="18" rx="3" ${s}/><path d="M7.5 8H16.5L7.5 16H16.5" stroke="${a}" stroke-width="1.9"/>`;
    case "pi":
      return `<path d="M4 7.5C5 6.5 6 6.5 7.5 6.5H20M9.5 6.5V19M15 6.5V16.5C15 18.2 16 19 17.6 19C18.6 19 19.4 18.6 20 18" ${s}/>`;
    case "deepseek": // whale
      return `<path d="M3 12.5C3 8.5 8 6.6 13 8.4C16 9.5 18 11.6 21.2 8.6C21.4 14 17.6 18.2 12 18.2C6.6 18.2 3 15.8 3 12.5Z" ${s}/><circle cx="8" cy="12" r="1.1" fill="${a}"/>`;
    case "xai":
      return `<path d="M4.5 4L19.5 20M19.5 4L13.6 10.6M10.4 14L4.5 20" ${s} stroke-width="2"/><path d="M18 2.5V9" stroke="${a}" stroke-width="2"/>`;
    case "zai":
      return `<circle cx="12" cy="12" r="9.5" ${s}/><path d="M8 8H16L8 16H14.5" ${s}/><circle cx="16.8" cy="16" r="1.2" fill="${a}"/>`;
    case "alibaba": // Qwen-ish hex star
      return `<path d="M12 2.8L20 7.4V16.6L12 21.2L4 16.6V7.4Z" ${s}/><path d="M12 7L16.3 14.5H7.7Z" fill="${a}"/>`;
    case "moonshot":
      return `<path d="M15.5 3.5A9 9 0 1 0 20.5 16.5A7.2 7.2 0 1 1 15.5 3.5Z" ${s}/><circle cx="18.5" cy="6.5" r="1.2" fill="${a}"/>`;
    case "git": // diamond + branch
      return `<path d="M12 2.5L21.5 12L12 21.5L2.5 12Z" ${s}/><path d="M9.5 8V16M9.5 10.2C9.5 12 14.5 11.2 14.5 13.4" stroke="${a}" stroke-width="1.6"/><circle cx="9.5" cy="8" r="1.3" fill="${c}"/><circle cx="9.5" cy="16" r="1.3" fill="${c}"/><circle cx="14.5" cy="13.6" r="1.3" fill="${c}"/>`;
    case "shell":
      return `<rect x="2.5" y="4.5" width="19" height="15" rx="2.5" ${s}/><path d="M6.5 9.5L9.5 12L6.5 14.5" ${s}/><path d="M12 15H17" stroke="${a}" stroke-width="1.9"/>`;
    default:
      return `<circle cx="12" cy="12" r="8" ${s}/><circle cx="12" cy="12" r="2.5" fill="${a}"/>`;
  }
}

/** Standalone inline icon for a tool id ("claude-code") or a provider ("Anthropic"). */
export function providerIconSvg(idOrProvider: string, size = 16, accent = false): string {
  return `<svg class="pico" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">${glyph(iconKey(idOrProvider), C.ink, accent ? C.lime : C.ink)}</svg>`;
}

/** Same icon as a group, for placing inside a larger SVG. */
const iconAt = (idOrProvider: string, x: number, y: number, size: number, accent = false, color: string = C.ink) =>
  `<g transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24 * 100) / 100})">${glyph(iconKey(idOrProvider), color, accent ? C.lime : color)}</g>`;

const SHORT_LABEL: Record<string, string> = {
  "claude-code": "Claude", codex: "Codex", "gemini-cli": "Gemini", "t3-code": "T3", shell: "Shell", git: "Git",
  "roo-code": "Roo", "kilo-code": "Kilo", copilot: "Copilot", antigravity: "Antigravity",
};

/** Every detected tool, busiest first; shell and git trail the agents. */
export function detectedTools(r: WrappedReport): Array<{ id: string; label: string }> {
  const seen = new Set<string>(), out: Array<{ id: string; label: string }> = [];
  const add = (id: string, label: string) => { if (!seen.has(id)) { seen.add(id); out.push({ id, label: SHORT_LABEL[id] ?? label }); } };
  r.roster.toolBreakdown.forEach((t) => add(t.id, t.label));
  r.sources.filter((s) => s.found && s.id !== "shell" && s.id !== "git").forEach((s) => add(s.id, s.label));
  r.sources.filter((s) => s.found && (s.id === "shell" || s.id === "git")).forEach((s) => add(s.id, s.label));
  return out;
}

/**
 * One-row chip strip of detected tools (icon + short label), capped at `max` chips plus a "+N" pill.
 * A standalone SVG so the in-browser canvas share card can draw the same thing.
 */
export function providerStripSvg(r: WrappedReport, max = 5): string {
  const tools = detectedTools(r);
  if (!tools.length) return "";
  const shown = tools.slice(0, max), more = tools.length - shown.length;
  const H = 30, CH = 7.3, gap = 8;
  let x = 0, body = "";
  shown.forEach((t, i) => {
    const w = Math.round(32 + t.label.length * CH + 10);
    body += `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${H - 1}" rx="8" fill="${C.surface}" stroke="${C.line}"/>
${iconAt(t.id, x + 9, 7, 16, i === 0)}<text x="${x + 32}" y="19.5" font-family="${esc(MONO)}" font-size="12" fill="${C.sec}">${esc(t.label)}</text>`;
    x += w + gap;
  });
  if (more > 0) {
    const w = Math.round(20 + String(more).length * CH + CH);
    body += `<rect x="${x + 0.5}" y="0.5" width="${w - 1}" height="${H - 1}" rx="8" stroke="${C.line}"/><text x="${x + w / 2}" y="19.5" text-anchor="middle" font-family="${esc(MONO)}" font-size="12" fill="${C.muted}">+${more}</text>`;
    x += w + gap;
  }
  const W = Math.max(1, x - gap);
  return `<svg class="pstrip" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tools.map((t) => t.label).join(", "))}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}

/** Animation hooks read by the player: data-draw (stroke), data-grow (scale), data-pop (scale+fade), data-in (fade+rise). */
const draw = (d: number) => `pathLength="1" data-draw="${d}"`;
const pop = (d: number) => `data-pop="${d}"`;
const grow = (d: number, axis: "x" | "y" = "y") => `data-grow="${d}" data-axis="${axis}"`;

const svg = (w: number, h: number, body: string, label: string, cls = "pun") =>
  `<svg class="${cls}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

/* ───────────────────────── Logo ───────────────────────── */

/** The mark: a wrapped present whose ribbon is a block cursor. */
export function vibewrapMark(size = 20): string {
  return `<svg class="mark" width="${size}" height="${size}" viewBox="0 0 32 32" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M16 9C13 3.5 7.5 5 10.5 9M16 9C19 3.5 24.5 5 21.5 9" stroke="${C.ink}" stroke-width="2"/>
<rect x="3" y="9" width="26" height="20" rx="2" stroke="${C.ink}" stroke-width="2"/>
<path d="M3 15H29" stroke="${C.ink}" stroke-width="2"/>
<rect class="blink" x="13" y="8" width="6" height="22" fill="${C.lime}"/>
</svg>`;
}

/** Mark + wordmark lockup as a standalone SVG. */
export function vibewrapLogoSvg(height = 32): string {
  const w = Math.round(height * 5.1);
  return `<svg width="${w}" height="${height}" viewBox="0 0 163 32" role="img" aria-label="vibewrap" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M16 9C13 3.5 7.5 5 10.5 9M16 9C19 3.5 24.5 5 21.5 9" stroke="${C.ink}" stroke-width="2"/>
<rect x="3" y="9" width="26" height="20" rx="2" stroke="${C.ink}" stroke-width="2"/>
<path d="M3 15H29" stroke="${C.ink}" stroke-width="2"/>
<rect x="13" y="8" width="6" height="22" fill="${C.lime}"/>
<text x="40" y="25" font-family="${esc(SANS)}" font-size="22" font-weight="500" letter-spacing="-0.3" fill="${C.ink}">vibewrap</text>
</svg>`;
}

/* ───────────────────────── Slide puns ───────────────────────── */

/** Opener: the year as a timeline rail; the block cursor is the playhead parked at the latest month. */
export function openerSvg(r: WrappedReport): string {
  const W = 444, H = 300, rail = 236;
  const months = r.time.monthly.slice(-12);
  const max = Math.max(1, ...months.map((m) => m.hours));
  const peak = months.reduce((b, m, i) => (m.hours > months[b]!.hours ? i : b), 0);
  const x = (i: number) => 8 + (i * (W - 72)) / 11;
  let bars = "";
  months.forEach((m, i) => {
    const h = 6 + (150 * m.hours) / max;
    bars += `<path d="M${n(x(i))} ${rail - 10}V${n(rail - 10 - h)}" stroke="${i === peak ? C.lime : C.sec}" stroke-width="3" ${draw(0.25 + i * 0.05)}/>`;
  });
  const cx = x(Math.max(0, months.length - 1)) + 22;
  const h = r.time.peakHour;
  const pun = h < 5 || h >= 22 ? `vibe --${r.year} --no-sleep`
    : r.terminal.agentLaunchCount > r.terminal.gitCommandCount ? "git blame --ai"
    : `vibe --${r.year}`;
  const tw = (pun.length + 2) * 7.8;
  return svg(W, H, `
<text x="0" y="20" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}" data-in="0.6"><tspan fill="${C.lime}">$</tspan> ${esc(pun)}</text>
<rect class="blink" x="${n(tw + 4)}" y="8" width="7" height="15" fill="${C.lime}" ${pop(0.8)}/>
<path d="M0 ${rail}H${W}" stroke="${C.line}" stroke-width="2" ${draw(0.1)}/>
${Array.from({ length: 12 }, (_, i) => `<path d="M${n(x(i))} ${rail}v6" stroke="${C.muted}" stroke-width="1.5"/>`).join("")}
${bars}
<rect class="blink" x="${n(cx)}" y="${rail - 64}" width="28" height="54" fill="${C.lime}" ${pop(0.9)}/>
<text x="0" y="${rail + 34}" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}">${esc(months[0]?.label ?? "Jan")}</text>
<text x="${W}" y="${rail + 34}" text-anchor="end" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}">${r.year}</text>`,
    `Timeline of ${r.year} with monthly activity bars`);
}

/** Rhythm: 24-hour orbital clock; spoke length = activity, peak hour in lime. */
export function rhythmSvg(r: WrappedReport): string {
  const S = 360, c = S / 2, inner = 78, span = 84;
  const hist = r.time.hourHistogram.length === 24 ? r.time.hourHistogram : Array(24).fill(0);
  const max = Math.max(1, ...hist);
  let spokes = "";
  hist.forEach((v, h) => {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
    const len = 4 + (span * v) / max;
    const [x1, y1] = [c + Math.cos(a) * inner, c + Math.sin(a) * inner];
    const [x2, y2] = [c + Math.cos(a) * (inner + len), c + Math.sin(a) * (inner + len)];
    const isPeak = h === r.time.peakHour;
    spokes += `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${isPeak ? C.lime : v ? C.sec : C.line}" stroke-width="${isPeak ? 7 : 5}" ${draw(0.2 + h * 0.025)}/>`;
  });
  const labels = [0, 6, 12, 18].map((h) => {
    const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
    return `<text x="${n(c + Math.cos(a) * 54)}" y="${n(c + Math.sin(a) * 54 + 4)}" text-anchor="middle" font-family="${esc(MONO)}" font-size="12" fill="${C.muted}">${String(h).padStart(2, "0")}</text>`;
  }).join("");
  const [icon, caption] = chronoPun(r.time.peakHour);
  return svg(S, S + 34, `<circle cx="${c}" cy="${c}" r="${inner - 8}" stroke="${C.line}" stroke-width="1.5" ${draw(0.05)}/>${spokes}${labels}
<g transform="translate(${c - 22} ${c - 22})"><g ${pop(1)}>${icon}</g></g>
<text x="${c}" y="${S + 28}" text-anchor="middle" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}" data-in="1.2">${esc(caption)}</text>`,
    `24-hour clock, peak at ${r.time.peakHourLabel}`);
}

/** Center-of-dial glyph (44px box) + caption for the peak hour's part of the day. */
function chronoPun(h: number): [string, string] {
  const s = `stroke="${C.ink}" stroke-width="2"`;
  if (h < 6) return [`<path d="M26 6A16 16 0 1 0 38 30A12.5 12.5 0 1 1 26 6Z" ${s}/><path d="M36 6V12M33 9H39" stroke="${C.lime}" stroke-width="1.75"/>`, "sleep is deprecated"];
  if (h < 12) return [`<path d="M8 18H32V30C32 36 28 40 20 40S8 36 8 30Z" ${s}/><path d="M32 22H35C37.5 22 39 24 39 26.5S37.5 31 35 31H31.5" ${s}/>
<path d="M15 13C13 10 17 8 15 4M22 13C20 10 24 8 22 3M29 13C27 10 31 8 29 5" stroke="${C.lime}" stroke-width="1.75"/>`, "coffee-driven development"];
  if (h < 18) return [`<circle cx="22" cy="22" r="8" fill="${C.lime}"/><path d="${Array.from({ length: 8 }, (_, i) => {
    const t = (i * Math.PI) / 4;
    return `M${n(22 + Math.cos(t) * 13)} ${n(22 + Math.sin(t) * 13)}L${n(22 + Math.cos(t) * 18)} ${n(22 + Math.sin(t) * 18)}`;
  }).join("")}" ${s}/>`, "ships in broad daylight"];
  return [`<rect x="8" y="16" width="28" height="18" rx="2" ${s}/><path d="M3 38H41" ${s}/><rect x="12" y="20" width="20" height="10" fill="${C.lime}" fill-opacity="0.18"/>
<path d="M15 25l3 2-3 2" stroke="${C.lime}" stroke-width="1.5"/><path d="M33 3V9M30 6H36" stroke="${C.lime}" stroke-width="1.75"/>`, "best code after dark"];
}

/** Tiny monthly sparkline for inline use. */
export function sparklineSvg(values: number[], w = 112, h = 28): string {
  if (values.length < 2) return "";
  const max = Math.max(1, ...values);
  const pts = values.map((v, i) => `${n((i * w) / (values.length - 1))},${n(h - 3 - ((h - 6) * v) / max)}`);
  const last = pts[pts.length - 1]!.split(",");
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">
<polyline points="${pts.join(" ")}" stroke="${C.sec}" stroke-width="1.75" ${draw(0.9)}/><circle cx="${last[0]}" cy="${last[1]}" r="3" fill="${C.lime}" ${pop(1.6)}/></svg>`;
}

type SpendTier = "matcha" | "airpods" | "macbook" | "hatch" | "sedan" | "coupe";
export function spendTier(usd: number): SpendTier {
  return usd < 340 ? "matcha" : usd < 2000 ? "airpods" : usd < 12000 ? "macbook" : usd < 35000 ? "hatch" : usd < 65000 ? "sedan" : "coupe";
}
const TIER_LABEL: Record<SpendTier, string> = {
  matcha: "an iced matcha", airpods: "earbuds", macbook: "a laptop", hatch: "a hatchback", sedan: "a sport sedan", coupe: "a sports coupe",
};

/** Two wheels with lime hubs, for the car tiers. */
const wheels = (a: number, b: number, s: string) => [a, b].map((x, i) =>
  `<circle cx="${x}" cy="86" r="11" fill="${C.surface}" ${s}/><circle cx="${x}" cy="86" r="3.5" fill="${C.lime}" ${pop(1 + i * 0.05)}/>`).join("");
const speed = `<path d="M-14 70H-28M-10 60H-20M-14 80H-24" stroke="${C.muted}" stroke-width="2" ${draw(1.1)}/>`;

/** Icons drawn in a 120x120 box. */
function spendIcon(tier: SpendTier): string {
  const s = `stroke="${C.ink}" stroke-width="2"`;
  switch (tier) {
    case "matcha":
      return `<path d="M34 34H86L80 106H40Z" ${s} ${draw(0.4)}/><path d="M30 26H90V34H30Z" ${s} ${draw(0.5)}/>
<path d="M38 62H82L79 98H41Z" fill="${C.lime}" ${pop(0.9)}/><path d="M66 26L76 6" ${s} ${draw(0.7)}/>
<rect x="47" y="68" width="11" height="11" rx="2" stroke="${C.surface}" stroke-width="2" transform="rotate(-12 52 73)"/><rect x="62" y="78" width="10" height="10" rx="2" stroke="${C.surface}" stroke-width="2" transform="rotate(10 67 83)"/>`;
    case "hatch":
      return `<path d="M14 84V70C14 66 17 64 21 63L32 61L44 46C46 44 49 43 52 43H92C97 43 100 46 101 50L104 64C107 66 108 69 108 73V84Z" ${s} ${draw(0.35)}/>
<path d="M38 61L48 50H70V61ZM76 50H94L96 61H76Z" ${s} ${draw(0.6)}/>${wheels(36, 88, s)}${speed}`;
    case "sedan":
      return `<path d="M4 84V74C4 70 7 68 11 67L28 64L44 50C46 48 49 47 52 47H78C82 47 85 48 88 51L100 64L110 66C114 67 116 70 116 74V84Z" ${s} ${draw(0.35)}/>
<path d="M36 64L48 53H62V64ZM68 53H80L92 64H68Z" ${s} ${draw(0.6)}/>${wheels(28, 94, s)}${speed}`;
    case "airpods":
      return `<rect x="18" y="58" width="84" height="54" rx="20" ${s} ${draw(0.35)}/><path d="M18 76H102" ${s} ${draw(0.5)}/>
<circle cx="60" cy="94" r="3" fill="${C.lime}" ${pop(1)}/>
<path d="M40 14a10 10 0 1 0 0 20M40 34V50" ${s} ${draw(0.6)}/><path d="M80 14a10 10 0 1 1 0 20M80 34V50" ${s} ${draw(0.7)}/>`;
    case "macbook":
      return `<rect x="20" y="22" width="80" height="56" rx="4" ${s} ${draw(0.35)}/><path d="M8 88H112L104 98H16Z" ${s} ${draw(0.55)}/>
<path d="M34 44l8 6-8 6" ${s} ${draw(0.8)}/><rect class="blink" x="48" y="42" width="7" height="16" fill="${C.lime}" ${pop(1)}/>`;
    case "coupe":
      return `<path d="M2 84V77C2 73 5 71 10 70L36 65C44 56 54 51 68 51H78C90 51 99 57 107 66L112 68C116 70 118 73 118 77V84Z" ${s} ${draw(0.35)}/>
<path d="M44 65C50 59 57 56 66 56H74V65ZM80 56C88 57 94 60 99 65H80Z" ${s} ${draw(0.6)}/><path d="M104 66L116 62" stroke="${C.lime}" stroke-width="2" ${draw(0.9)}/>${wheels(28, 94, s)}${speed}`;
  }
}

/** Spend: a perforated receipt with the tier icon as the purchase, a barcode and a list-price stamp. */
export function spendSvg(r: WrappedReport): string {
  const tier = spendTier(r.spend.estimatedApiUsd);
  const L = 92, R = 352, T = 16, B = 318;
  let zig = `M${L} ${T}H${R}V${B}`;
  for (let x = R, up = true; x > L; up = !up) { x -= 13; zig += `L${Math.max(x, L)} ${up ? B - 9 : B}`; }
  zig += "Z";
  const rows = [0.62, 0.48, 0.7].map((w, i) =>
    `<path d="M${L + 28} ${190 + i * 16}H${n(L + 28 + 140 * w)}M${R - 54} ${190 + i * 16}H${R - 28}" stroke="${C.muted}" stroke-width="2" ${draw(0.9 + i * 0.08)}/>`).join("");
  // Deterministic barcode: widths from the dollar amount's digits.
  const digits = String(Math.round(r.spend.estimatedApiUsd)).padStart(6, "7");
  let bx = L + 28, bars = "";
  for (let i = 0; bx < L + 118; i++) {
    const w = 1 + (Number(digits[i % digits.length]) % 3);
    bars += `<rect x="${bx}" y="${i % 7 === 0 ? 264 : 266}" width="${w}" height="${i % 7 === 0 ? 32 : 28}" fill="${C.sec}"/>`;
    bx += w + 2 + (i % 2);
  }
  return svg(444, 330, `<path d="${zig}" fill="${C.surface}" stroke="${C.line}" stroke-width="1.5" ${draw(0.05)}/>
<path d="M${L + 28} 42H${L + 92}" stroke="${C.sec}" stroke-width="2" ${draw(0.2)}/>
<g transform="translate(162 56)">${spendIcon(tier)}</g>
${rows}<path d="M${L + 28} 238H${R - 28}" stroke="${C.line}" stroke-width="1.5" stroke-dasharray="2 5"/>
<rect x="${R - 92}" y="246" width="64" height="8" rx="2" fill="${C.lime}" ${grow(1.3, "x")}/>
<g data-in="1.3">${bars}</g>
<g transform="rotate(-8 ${R - 66} 280)"><g ${pop(1.5)}><rect x="${R - 118}" y="266" width="104" height="28" rx="4" stroke="${C.lime}" stroke-width="1.75"/>
<text x="${R - 66}" y="284.5" text-anchor="middle" font-family="${esc(MONO)}" font-size="10" font-weight="500" letter-spacing="0.6" fill="${C.lime}">EST. LIST PRICE</text></g></g>`,
    `Receipt for ${TIER_LABEL[tier]}`);
}

/** Roster: stacked proportion bar plus a node per model. */
export function rosterSvg(r: WrappedReport): string {
  const models = [...r.roster.topModels].sort((a, b) => b.sharePct - a.sharePct).slice(0, 5);
  const W = 444, total = models.reduce((s, m) => s + Math.max(m.sharePct, 0), 0) || 1;
  const shades = [C.lime, C.ink, C.sec, C.muted, "#3A4152"];
  let x = 0, bar = "";
  models.forEach((m, i) => {
    const w = Math.max(6, ((W - 4 * (models.length - 1)) * m.sharePct) / total);
    bar += `<rect x="${n(x)}" y="0" width="${n(w)}" height="14" rx="2" fill="${shades[i]}" ${grow(0.25 + i * 0.08, "x")}/>`;
    x += w + 4;
  });
  const rowH = 44;
  const nodes = models.map((m, i) => {
    const y = 64 + i * rowH;
    return `<g data-in="${0.5 + i * 0.06}"><rect x="0.75" y="${y - 15.25}" width="30.5" height="30.5" rx="8" fill="${C.surface}" stroke="${i === 0 ? C.lime : C.line}" stroke-width="1.5"/>
${iconAt(m.provider || m.name, 6, y - 10, 20, i === 0)}
<text x="44" y="${y + 6}" font-family="${esc(SANS)}" font-size="18" fill="${C.ink}">${esc(m.name)}</text>
<rect x="${W - 46}" y="${y - 2}" width="6" height="6" rx="1" fill="${shades[i]}"/>
<text x="${W}" y="${y + 6}" text-anchor="end" font-family="${esc(MONO)}" font-size="15" fill="${C.sec}">${Math.round(m.sharePct)}%</text></g>`;
  }).join("");
  // Tool chips: icon + share, one row, capped so it never wraps.
  const tools = r.roster.toolBreakdown.slice(0, 5);
  const ty = 64 + models.length * rowH + 8;
  let tx = 0, chips = "";
  tools.forEach((t, i) => {
    const label = `${Math.round(t.sharePct)}%`, w = 40 + label.length * 9;
    chips += `<g data-in="${0.85 + i * 0.05}"><rect x="${tx + 0.5}" y="${ty + 0.5}" width="${w - 1}" height="33" rx="9" stroke="${C.line}" stroke-width="1.5"/>
${iconAt(t.id, tx + 10, ty + 8, 18, false)}<text x="${tx + 34}" y="${ty + 22}" font-family="${esc(MONO)}" font-size="14" fill="${C.sec}">${label}</text></g>`;
    tx += w + 8;
  });
  const H = tools.length ? ty + 36 : 64 + (models.length - 1) * rowH + 18;
  return svg(W, H, bar + nodes + chips, `Model mix: ${models.map((m) => m.name).join(", ")}`);
}

function squiggle(x0: number, x1: number, y: number, color: string): string {
  let d = `M${x0} ${y}`;
  for (let x = x0, up = true; x < x1; up = !up) { x += 6; d += `Q${x - 3} ${up ? y - 5 : y + 5} ${Math.min(x, x1)} ${y}`; }
  return `<path d="${d}" stroke="${color}" stroke-width="2.25" ${draw(0.7)}/>`;
}

/** Rage: spellcheck squiggle under the top rage typo, a grawlix bubble, a teacup for the polite, a flatline for the stoic. */
export function rageSvg(r: WrappedReport): string {
  const g = r.rage;
  const typo = g.typoRage[0];
  if (g.mode !== "none" && typo && (g.toneBucket === "feral" || g.toneBucket === "spicy")) {
    const word = typo.word.slice(0, 14);
    const w = Math.min(420, word.length * 26.4);
    return svg(444, 140, `<text x="0" y="70" font-family="${esc(MONO)}" font-size="44" font-weight="500" fill="${C.ink}" data-in="0.15">${esc(word)}</text>
${squiggle(2, w, 92, C.red)}
<text x="0" y="128" font-family="${esc(MONO)}" font-size="15" fill="${C.muted}" data-in="1">${typo.count}× · no suggestions found</text>`, `Typo ${word} underlined like a spelling error`);
  }
  const mono = (x: number, y: number, size: number, fill: string, text: string, d: number, extra = "") =>
    `<text x="${x}" y="${y}" font-family="${esc(MONO)}" font-size="${size}" fill="${fill}" data-in="${d}"${extra}>${esc(text)}</text>`;
  if (g.mode === "git") {
    // No prompts to read, so roast the riskiest switch in git instead.
    return svg(444, 150, `<rect x="2" y="30" width="128" height="64" rx="32" fill="${C.red}" fill-opacity="0.14" stroke="${C.red}" stroke-width="2" ${draw(0.15)}/>
<circle cx="98" cy="62" r="23" fill="${C.red}" ${pop(0.6)}/>
${mono(28, 68, 15, C.red, "ON", 0.7, ' font-weight="500"')}
${mono(160, 56, 22, C.ink, "git push --force", 0.5)}
${mono(160, 86, 15, C.muted, "safety: off · vibes: on", 0.9)}`, "A git push --force toggle switched on");
  }
  if (g.toneBucket === "polite") {
    return svg(444, 190, `<path d="M40 70H140V110C140 138 120 158 90 158S40 138 40 110Z" stroke="${C.ink}" stroke-width="2" ${draw(0.15)}/>
<path d="M140 84H152C162 84 168 92 168 102S162 120 152 120H138" stroke="${C.ink}" stroke-width="2" ${draw(0.4)}/>
<ellipse cx="90" cy="166" rx="74" ry="10" stroke="${C.sec}" stroke-width="2" ${draw(0.5)}/>
<path d="M70 52C62 42 78 34 70 22M94 52C86 42 102 34 94 12M118 52C110 42 126 34 118 26" stroke="${C.lime}" stroke-width="2" ${draw(0.8)}/>
${mono(140, 22, 14, C.lime, "please · thank you", 1.1)}
${mono(206, 112, 15, C.muted, "tea, then the diff", 1.3)}`, "A teacup on a saucer, steaming please and thank you");
  }
  if (g.toneBucket === "stoic" || g.mode === "none") {
    const ticks = Array.from({ length: 9 }, (_, i) => `<path d="M22 ${46 + i * 12}h${i % 4 === 0 ? 12 : 7}" stroke="${C.muted}" stroke-width="1.5"/>`).join("");
    return svg(444, 170, `<rect x="10" y="20" width="120" height="146" rx="8" stroke="${C.ink}" stroke-width="2" ${draw(0.15)}/>
<rect x="46" y="10" width="48" height="20" rx="5" fill="${C.bg}" stroke="${C.ink}" stroke-width="2"/>${ticks}
<path d="M48 64H112M48 88H100M48 112H108M48 136H90" stroke="${C.sec}" stroke-width="2" ${draw(0.5)}/>
<path d="M98 132L106 140L120 122" stroke="${C.lime}" stroke-width="2.5" ${draw(1.1)}/>
${mono(164, 80, 22, C.ink, "0 feelings detected", 0.7)}
${mono(164, 110, 15, C.muted, "spec followed. no notes.", 1)}`, "A clipboard spec sheet: zero feelings detected");
  }
  return svg(444, 160, `<path d="M2 18C2 9 9 2 18 2H246C255 2 262 9 262 18V86C262 95 255 102 246 102H70L36 132V102H18C9 102 2 95 2 86Z" stroke="${C.ink}" stroke-width="2" ${draw(0.15)}/>
<text x="24" y="66" font-family="${esc(MONO)}" font-size="40" font-weight="500" fill="${C.lime}" data-in="0.7"><tspan fill="${C.muted}" font-size="28">$ </tspan>#@!*</text>
${mono(290, 60, 15, C.muted, "[redacted by HR]", 1.1)}`, "A censored terminal speech bubble");
}

/** Style: a 3-light traffic light labelled with the user's own one-word prompts, or an endless thread loop. */
export function styleSvg(r: WrappedReport): string {
  const s = r.style;
  const words = s.topOneWords.slice(0, 3);
  if (words.length >= 2 && !(s.longestSessionMessages >= 500 && s.oneWordPrompts < 300)) {
    const fills = [C.lime, C.ink, C.muted];
    const lights = words.map((w, i) => {
      const y = 62 + i * 82, word = w.word.slice(0, 9);
      const kx = n(140 + word.length * 19.2 + 14);
      const key = i === 0 ? `<g ${pop(0.9)}><rect x="${kx}" y="${y - 16}" width="34" height="32" rx="6" stroke="${C.lime}" stroke-width="1.75"/><path d="M${kx} ${y + 12}H${kx + 34}" stroke="${C.lime}" stroke-width="1.5" stroke-opacity="0.5"/>
<path d="M${kx + 24} ${y - 7}V${y + 2}H${kx + 10}M${kx + 14} ${y - 2}L${kx + 10} ${y + 2}L${kx + 14} ${y + 6}" stroke="${C.lime}" stroke-width="1.75"/></g>` : "";
      return `<circle cx="72" cy="${y}" r="28" fill="${i === 0 ? fills[0] : "none"}" stroke="${fills[i]}" stroke-width="2" ${pop(0.3 + i * 0.12)}/>
<text x="140" y="${y + 10}" font-family="${esc(MONO)}" font-size="32" font-weight="500" fill="${i === 0 ? C.ink : C.sec}" data-in="${0.45 + i * 0.12}">${esc(word)}</text>${key}
<text x="444" y="${y + 8}" text-anchor="end" font-family="${esc(MONO)}" font-size="15" fill="${C.muted}" data-in="${0.55 + i * 0.12}">${fmtNum(w.count)}</text>`;
    }).join("");
    return svg(444, 290, `<rect x="30" y="16" width="84" height="${words.length * 82 + 10}" rx="20" stroke="${C.sec}" stroke-width="2" ${draw(0.1)}/>
<path d="M72 ${words.length * 82 + 26}V290" stroke="${C.sec}" stroke-width="2" ${draw(0.25)}/>${lights}`, "A traffic light made of one-word prompts");
  }
  // Marathon threads: a receipt that scrolls into a coil and keeps going.
  let coil = "M150 60";
  for (let i = 0; i < 5; i++) { const x = 150 + i * 52; coil += `C${x + 20} 60 ${x + 40} 20 ${x + 26} 14S${x + 4} 48 ${x + 52} 60`; }
  const msgs = s.longestSessionMessages;
  const bubbles = [0, 1, 2, 3].map((i) => `<rect x="${i % 2 ? 40 : 18}" y="${28 + i * 34}" width="${[62, 52, 70, 44][i]}" height="20" rx="6" ${i % 2 ? `fill="${C.lime}" fill-opacity="0.85"` : `stroke="${C.sec}" stroke-width="1.5"`} ${pop(0.3 + i * 0.1)}/>`).join("");
  return svg(444, 220, `<path d="M2 14V176M120 14V176" stroke="${C.line}" stroke-width="1.5"/><path d="M2 176L14 186L26 176L38 186L50 176L62 186L74 176L86 186L98 176L110 186L120 178" stroke="${C.line}" stroke-width="1.5"/>
${bubbles}<path d="M120 60H150" stroke="${C.sec}" stroke-width="2"/><path d="${coil}H444" stroke="${C.sec}" stroke-width="2" ${draw(0.5)}/>
<circle cx="444" cy="60" r="5" fill="${C.lime}" ${pop(1.4)}/>
<text x="150" y="130" font-family="${esc(MONO)}" font-size="22" fill="${C.ink}" data-in="1">${msgs ? `${fmtNum(msgs)} messages` : "one more thing"}</text>
<text x="150" y="158" font-family="${esc(MONO)}" font-size="15" fill="${C.muted}" data-in="1.2">thread status: still going</text>`, "A chat receipt that scrolls into an endless coil");
}

/** Firepower: subagent org chart, or a git diff bar when only git stats exist. */
export function firepowerSvg(r: WrappedReport): string {
  const f = r.firepower;
  if (f.subagentsSpawned > 0 || f.toolCalls > 0) {
    const kids = [92, 222, 352];
    let body = `<rect x="204" y="10" width="36" height="36" rx="4" stroke="${C.ink}" stroke-width="2" ${pop(0.1)}/>
<path d="M222 46V78M92 78H352" stroke="${C.line}" stroke-width="2" ${draw(0.3)}/>`;
    kids.forEach((x, i) => {
      body += `<path d="M${x} 78V104" stroke="${C.line}" stroke-width="2" ${draw(0.45)}/>
<circle cx="${x}" cy="118" r="14" stroke="${C.sec}" stroke-width="2" ${pop(0.55 + i * 0.06)}/>
<path d="M${x} 132V156M${x - 48} 156H${x + 48}" stroke="${C.line}" stroke-width="2" ${draw(0.75)}/>`;
      [-48, -16, 16, 48].forEach((dx, j) => {
        body += `<path d="M${x + dx} 156V172" stroke="${C.line}" stroke-width="2"/><circle cx="${x + dx}" cy="180" r="6" fill="${(i + j) % 3 === 0 ? C.lime : C.sec}" ${pop(0.9 + (i * 4 + j) * 0.035)}/>`;
      });
    });
    const boss = f.subagentsSpawned > 0 ? `CEO of ${fmtNum(f.subagentsSpawned)} bots` : `${fmtNum(f.toolCalls)} tool calls, delegated`;
    body += `<path d="M207 6L211 -6L218 2L222 -10L226 2L233 -6L237 6Z" fill="${C.lime}" ${pop(0.35)}/>
<text x="254" y="28" font-family="${esc(MONO)}" font-size="14" fill="${C.ink}" data-in="0.4">you</text>
<text x="254" y="46" font-family="${esc(MONO)}" font-size="12" fill="${C.muted}" data-in="0.5">${esc(boss)}</text>`;
    return svg(444, 212, `<g transform="translate(0 14)">${body}</g>`, "A subagent org chart with you wearing the crown");
  }
  // Everyday users: Tab-accept keycap + the git diff they shipped.
  const g = f.gitStats;
  const add = g?.linesAdded ?? 0, del = g?.linesDeleted ?? 0, tot = Math.max(1, add + del);
  const wa = n((440 * add) / tot);
  const tab = f.aiCodeTracking ? "tab, tab, tab, ship" : "git diff --stat";
  return svg(444, 176, `<g ${pop(0.15)}><rect x="1" y="1" width="108" height="50" rx="9" stroke="${C.ink}" stroke-width="2"/><path d="M1 42H109" stroke="${C.ink}" stroke-width="1.5" stroke-opacity="0.35"/>
<text x="16" y="31" font-family="${esc(MONO)}" font-size="18" font-weight="500" fill="${C.ink}">Tab</text><path d="M66 24H90M83 17L90 24L83 31M95 16V32" stroke="${C.lime}" stroke-width="2"/></g>
<text x="128" y="31" font-family="${esc(MONO)}" font-size="15" fill="${C.muted}" data-in="0.4">${esc(tab)}</text>
<rect x="0" y="86" width="${wa}" height="18" rx="2" fill="${C.lime}" ${grow(0.5, "x")}/>
<rect x="${n(wa + 4)}" y="86" width="${n(Math.max(4, 440 - wa))}" height="18" rx="2" fill="${C.muted}" ${grow(0.65, "x")}/>
<text x="0" y="146" font-family="${esc(MONO)}" font-size="22" fill="${C.ink}" data-in="0.8">+${fmtCompact(add)}</text>
<text x="444" y="146" text-anchor="end" font-family="${esc(MONO)}" font-size="22" fill="${C.sec}" data-in="0.9">−${fmtCompact(del)}</text>`, "A Tab keycap and lines added versus deleted");
}

const AGENT_CMDS = /^(claude|codex|agy|cursor|opencode|gemini|aider|cline|t3|amp|goose|pi|zed)$/;

/** Terminal: a shell window; agent commands shine, git gets struck through when it missed the cut. */
export function terminalSvg(r: WrappedReport): string {
  const t = r.terminal;
  const top = t.topCommands.slice(0, 4);
  const gitIn = top.some((c) => c.word === "git");
  const rows = top.map((c, i) => ({ word: c.word, count: c.count, ghost: false, i }));
  if (!gitIn) rows.push({ word: "git", count: t.gitCommandCount, ghost: true, i: rows.length });
  const H = 70 + rows.length * 44 + 16;
  const handTyped = gitIn && t.gitCommandCount >= t.agentLaunchCount;
  const lines = rows.map(({ word, count, ghost, i }) => {
    const y = 84 + i * 44, w = word.slice(0, 16), end = 48 + w.length * 13.2;
    const agent = AGENT_CMDS.test(word);
    const color = ghost ? C.muted : agent ? C.lime : C.ink;
    const strike = ghost ? `<path d="M48 ${y - 7}H${n(end + 4)}" stroke="${C.red}" stroke-width="2" ${draw(1.2)}/>` : "";
    const icon = agent && !ghost ? iconAt(word, end + 12, y - 17, 20, true) : "";
    const badge = handTyped && word === "git" ? `<g ${pop(0.9)}><rect x="${n(end + 14)}" y="${y - 19}" width="206" height="26" rx="13" stroke="${C.lime}" stroke-width="1.5"/>
<path d="M${n(end + 25)} ${y - 6}L${n(end + 29)} ${y - 2}L${n(end + 36)} ${y - 11}" stroke="${C.lime}" stroke-width="1.75"/>
<text x="${n(end + 44)}" y="${y - 1.5}" font-family="${esc(MONO)}" font-size="12" fill="${C.lime}">still types git by hand</text></g>` : "";
    return `<g data-in="${0.35 + i * 0.07}"><text x="24" y="${y}" font-family="${esc(MONO)}" font-size="22" fill="${C.muted}">$</text>
<text x="48" y="${y}" font-family="${esc(MONO)}" font-size="22" fill="${color}">${esc(w)}</text>${icon}
<text x="420" y="${y}" text-anchor="end" font-family="${esc(MONO)}" font-size="15" fill="${ghost ? C.muted : C.sec}">${fmtNum(count)}</text></g>${badge}${strike}`;
  }).join("");
  return svg(444, H, `<rect x="1" y="1" width="442" height="${H - 2}" rx="10" fill="${C.surface}" stroke="${C.line}" stroke-width="1.5" ${draw(0.05)}/>
<path d="M1 40H443" stroke="${C.line}" stroke-width="1.5"/>
<circle cx="22" cy="21" r="5" stroke="${C.muted}" stroke-width="1.5"/><circle cx="40" cy="21" r="5" stroke="${C.muted}" stroke-width="1.5"/><circle cx="58" cy="21" r="5" stroke="${C.muted}" stroke-width="1.5"/>
${lines}`, gitIn ? "Top shell commands" : "Top shell commands, git crossed out");
}

/** Leverage: a balance scale — one human word on the light pan, a stack of agent output on the heavy one. */
export function leverageSvg(r: WrappedReport): string {
  const ratio = Math.max(1, r.leverage.leverageRatio);
  const books = Math.min(9, Math.max(3, Math.round(Math.log10(ratio) * 3.2)));
  const tilt = Math.min(14, 4 + Math.log10(ratio) * 3.5);
  // Where the "you" dot lands after the beam tilts: the launch arc starts there.
  const rad = (tilt * Math.PI) / 180, dx = 222 + (94 - 222) * Math.cos(rad) - (199 - 210) * Math.sin(rad), dy = 210 + (94 - 222) * Math.sin(rad) + (199 - 210) * Math.cos(rad);
  // Seesaw: one word-dot on the high end, a book stack of agent output sitting on the low end.
  let stack = "";
  for (let i = 0; i < books; i++) {
    const w = 72 - (i % 3) * 8;
    const top = i === books - 1;
    stack += `<rect x="${n(350 - w / 2 + (i % 2) * 4 - 2)}" y="${n(206 - (i + 1) * 16)}" width="${w}" height="12" rx="2" fill="${top ? C.lime : C.bg}" stroke="${top ? C.lime : C.ink}" stroke-width="1.75" ${pop(0.6 + i * 0.06)}/>`;
  }
  return svg(444, 300, `<path d="M222 210L190 286H254Z" stroke="${C.sec}" stroke-width="2" ${draw(0.1)}/>
<path d="M150 286H294" stroke="${C.sec}" stroke-width="2"/>
<g transform="rotate(${n(tilt)} 222 210)">
<path d="M70 208H392" stroke="${C.ink}" stroke-width="2.5" ${draw(0.3)}/>
<circle cx="94" cy="199" r="6" fill="${C.ink}" ${pop(0.5)}/>
${stack}
</g>
<circle cx="222" cy="210" r="4" fill="${C.ink}"/>
<g data-in="1.3"><path d="M${n(dx - 4)} ${n(dy - 16)}Q${n(dx - 2)} ${n(dy - 58)} ${n(dx + 30)} ${n(dy - 74)}" stroke="${C.muted}" stroke-width="1.75" stroke-dasharray="3 6"/>
<path d="M${n(dx + 18)} ${n(dy - 76)}L${n(dx + 31)} ${n(dy - 74)}L${n(dx + 25)} ${n(dy - 62)}" stroke="${C.lime}" stroke-width="2"/>
<path d="M${n(dx - 16)} ${n(dy - 6)}h-8M${n(dx - 14)} ${n(dy + 4)}h-6" stroke="${C.muted}" stroke-width="1.5"/></g>
<text x="94" y="${n(244 - tilt * 2.6)}" text-anchor="middle" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}" data-in="1.1">you</text>
<text x="372" y="${n(236 + tilt * 3)}" text-anchor="middle" font-family="${esc(MONO)}" font-size="13" fill="${C.muted}" data-in="1.1">agent</text>`,
    `A balance: one word versus ${Math.round(ratio)} agent words`);
}

/* ───────────────────────── Archetype emblems ───────────────────────── */

const EMBLEM: Record<ArchetypeId, string> = {
  "swearing-agent-wrangler": `<circle cx="80" cy="80" r="52" stroke="${C.ink}" stroke-width="2" pathLength="1" data-draw="0.1"/>
<path d="M80 28V14M80 132V146M28 80H14M132 80H146" stroke="${C.sec}" stroke-width="2"/>
<circle cx="80" cy="28" r="8" fill="${C.bg}" stroke="${C.ink}" stroke-width="2"/><circle cx="125" cy="106" r="8" fill="${C.bg}" stroke="${C.ink}" stroke-width="2"/><circle cx="35" cy="106" r="8" fill="${C.bg}" stroke="${C.ink}" stroke-width="2"/>
<path d="M80 58V66M80 94V102M58 80H66M94 80H102" stroke="${C.lime}" stroke-width="2.5"/>
<text x="80" y="89" text-anchor="middle" font-family="${esc(MONO)}" font-size="24" font-weight="600" fill="${C.lime}">#@!*</text>`,
  "pre-dawn-shipper": `<path d="M72 18A46 46 0 1 0 128 92A36 36 0 1 1 72 18Z" stroke="${C.ink}" stroke-width="2"/>
<path d="M122 22V36M115 29H129M140 52V60M136 56H144" stroke="${C.sec}" stroke-width="2"/>
<path d="M42 72L54 82L42 92" stroke="${C.ink}" stroke-width="2.5"/><rect class="blink" x="62" y="70" width="12" height="24" fill="${C.lime}"/>
<path d="M18 144H142" stroke="${C.muted}" stroke-width="2"/>`,
  "manners-model-whisperer": `<path d="M36 70H116V96C116 120 100 136 76 136S36 120 36 96Z" stroke="${C.ink}" stroke-width="2"/>
<path d="M116 80H124C132 80 138 86 138 94S132 108 124 108H114" stroke="${C.ink}" stroke-width="2"/><path d="M24 144H128" stroke="${C.sec}" stroke-width="2"/>
<path d="M62 60C56 52 68 46 62 38M88 60C82 52 94 46 88 38" stroke="${C.sec}" stroke-width="2"/>
<ellipse cx="76" cy="20" rx="30" ry="8" stroke="${C.lime}" stroke-width="2.5"/>`,
  "one-word-commander": `<rect x="54" y="12" width="52" height="136" rx="14" stroke="${C.ink}" stroke-width="2"/>
<circle cx="80" cy="44" r="14" fill="${C.lime}"/><circle cx="80" cy="80" r="14" stroke="${C.sec}" stroke-width="2"/><circle cx="80" cy="116" r="14" stroke="${C.muted}" stroke-width="2"/>`,
  "token-furnace": `<path d="M80 14L118 82C126 96 122 116 108 128C100 136 90 140 80 140C70 140 60 136 52 128C38 116 34 96 42 82Z" stroke="${C.ink}" stroke-width="2"/>
<path d="M80 70L100 106C105 118 98 134 80 134S55 118 60 106Z" fill="${C.lime}"/>
<text x="80" y="124" text-anchor="middle" font-family="${esc(MONO)}" font-size="26" font-weight="700" fill="${C.bg}">B</text><path d="M28 150H132" stroke="${C.sec}" stroke-width="2"/>`,
  "model-hopper": `<path d="M24 120Q48 60 72 120Q96 60 120 120" stroke="${C.sec}" stroke-width="2" stroke-dasharray="4 6"/>
<circle cx="24" cy="120" r="10" stroke="${C.ink}" stroke-width="2"/><circle cx="72" cy="120" r="10" stroke="${C.ink}" stroke-width="2"/><circle cx="120" cy="120" r="10" stroke="${C.ink}" stroke-width="2"/>
<circle cx="96" cy="66" r="12" fill="${C.lime}"/><path d="M136 120H148" stroke="${C.muted}" stroke-width="2"/>`,
  "single-model-loyalist": `<circle cx="80" cy="80" r="60" stroke="${C.muted}" stroke-width="2"/><circle cx="80" cy="80" r="40" stroke="${C.sec}" stroke-width="2"/>
<circle cx="80" cy="80" r="20" stroke="${C.ink}" stroke-width="2"/><circle cx="80" cy="80" r="8" fill="${C.lime}"/>`,
  "streak-machine": [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4].map((c) =>
    `<rect x="${16 + c * 26}" y="${30 + r * 26}" width="18" height="18" rx="3" ${r * 5 + c >= 6 && r * 5 + c <= 17 ? `fill="${C.lime}"` : `stroke="${C.muted}" stroke-width="1.5"`}/>`).join("")).join(""),
  "weekend-commit-machine": `<rect x="14" y="30" width="132" height="104" rx="6" stroke="${C.ink}" stroke-width="2"/><path d="M14 54H146M50 22V38M110 22V38" stroke="${C.ink}" stroke-width="2"/>
${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${22 + i * 17.5}" y="${70 + (i % 2) * 0}" width="12" height="52" rx="2" ${i >= 5 ? `fill="${C.lime}"` : `stroke="${C.muted}" stroke-width="1.5"`}/>`).join("")}`,
  "endless-thread-hermit": `<path d="M80 80C64 52 24 52 24 80S64 108 80 80S136 52 136 80S96 108 80 80" stroke="${C.ink}" stroke-width="2.5"/>
<circle cx="136" cy="80" r="6" fill="${C.lime}"/><path d="M48 132H112" stroke="${C.muted}" stroke-width="2"/>`,
  "tab-accept-philosopher": `<rect x="16" y="46" width="128" height="72" rx="12" stroke="${C.ink}" stroke-width="2"/><path d="M16 106H144" stroke="${C.ink}" stroke-width="1.5" stroke-opacity="0.35"/>
<text x="34" y="88" font-family="${esc(MONO)}" font-size="26" font-weight="500" fill="${C.ink}">Tab</text>
<path d="M94 80H120M110 70L120 80L110 90M128 68V92" stroke="${C.lime}" stroke-width="3"/><path d="M28 136H132" stroke="${C.muted}" stroke-width="2"/>`,
  "quiet-shipper": `<path d="M80 22L134 50V110L80 138L26 110V50Z" stroke="${C.ink}" stroke-width="2"/><path d="M26 50L80 78L134 50M80 78V138" stroke="${C.sec}" stroke-width="2"/>
<path d="M52 36L106 64" stroke="${C.muted}" stroke-width="2"/><path d="M94 100L104 110L122 88" stroke="${C.lime}" stroke-width="3"/>`,
};

export const ARCHETYPE_IDS = Object.keys(EMBLEM) as ArchetypeId[];

export function archetypeEmblemSvg(id: ArchetypeId, size = 160, label = ""): string {
  const body = EMBLEM[id] ?? EMBLEM["quiet-shipper"];
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 160 160" role="img" aria-label="${esc(label || id)}" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
}
