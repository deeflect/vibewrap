import {
  createReadStream,
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";

import { join } from "node:path";
import type { DetectedSource, FirepowerSummary, ToolId } from "../schema.js";
import type { Row } from "../sqlite.js";

export interface Options {
  homeDir: string;
  year: number;
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  gitDirs: string[];
  redactProjects: boolean;
}
export const n = (v: unknown) =>
  Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
export const entries = (dir: string) => {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
};
export function* files(
  dir: string,
  match: RegExp,
  depth = 12,
): Generator<string> {
  for (const e of entries(dir)) {
    const p = join(dir, e.name);
    if (e.isFile() && match.test(e.name)) yield p;
    else if (e.isDirectory() && depth > 0) yield* files(p, match, depth - 1);
  }
}
export function json(file: string) {
  try {
    if (statSync(file).size <= 32 << 20)
      return JSON.parse(readFileSync(file, "utf8"));
  } catch {}
}
export async function lines(
  file: string,
  cb: (line: string) => void,
  limit = 128 << 20,
) {
  if (!existsSync(file)) return;
  const stream = createReadStream(file, { end: limit - 1 });
  // A single tool payload can span hundreds of MB. Drop oversized lines as bytes arrive.
  let parts: Buffer[] = [],
    size = 0,
    discard = false,
    read = 0;
  try {
    for await (const chunk of stream) {
      const buf = chunk as Buffer;
      read += buf.length;
      let pos = 0;
      while (pos < buf.length) {
        const newline = buf.indexOf(10, pos),
          end = newline < 0 ? buf.length : newline;
        size += end - pos;
        if (size > 2_000_000) {
          parts = [];
          discard = true;
        }
        if (!discard) parts.push(buf.subarray(pos, end));
        if (newline < 0) break;
        if (!discard)
          cb(Buffer.concat(parts, size).toString("utf8").replace(/\r$/, ""));
        parts = [];
        size = 0;
        discard = false;
        pos = newline + 1;
      }
    }
    if (!discard && size && read < limit)
      cb(Buffer.concat(parts, size).toString("utf8"));
    else if (!discard && size && statSync(file).size <= limit)
      cb(Buffer.concat(parts, size).toString("utf8"));
  } catch (error) {
    if (!(error as NodeJS.ErrnoException).code) throw error;
  } finally {
    stream.destroy();
  }
}
export async function jsonl(
  file: string,
  cb: (row: Row) => void,
  limit?: number,
) {
  await lines(
    file,
    (line) => {
      if (
        line.length > 2_000_000 ||
        /"type"\s*:\s*"(?:api-request-blob|file-history-snapshot|data-flow-records)"/.test(
          line.slice(0, 1024),
        )
      )
        return;
      let row;
      try {
        row = JSON.parse(line);
      } catch {
        return;
      }
      if (row && typeof row === "object") cb(row);
    },
    limit,
  );
}
export function stamp(value: unknown): number {
  if (
    typeof value === "number" ||
    (typeof value === "string" && /^\d{10,13}$/.test(value))
  ) {
    const t = Number(value);
    return t < 1e11 ? t * 1000 : t;
  }
  return typeof value === "string" ? Date.parse(value) : NaN;
}
export function appData(o: Options) {
  return o.platform === "darwin"
    ? join(o.homeDir, "Library/Application Support")
    : o.platform === "win32"
      ? o.env.APPDATA || join(o.homeDir, "AppData/Roaming")
      : o.env.XDG_CONFIG_HOME || join(o.homeDir, ".config");
}
export const bump = (m: Map<string, number>, k: string, v = 1) =>
  m.set(k, (m.get(k) ?? 0) + v);
export const ranked = (m: Map<string, number>) =>
  [...m]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([word, count]) => ({ word, count }));
export const words = {
  swears: /\b(?:fuck(?:ing|ed)?|shit|damn|wtf|bullshit|crap|asshole)\b/gi,
  polite: /\b(?:please|pls|thanks|thank you|sorry)\b/gi,
  names: /\b(?:bro|dude|stupid|dumb|useless|idiot|clown|trash)\b/gi,
  typos: /\b(?:fuckign|fukc|shti|wtff|stpid|borken)\b/gi,
};
export type Event = {
  t: number;
  prompts: number;
  commits: number;
  tokens: number;
  project?: string;
  timed: boolean;
};
export type Usage = {
  model: string;
  input: number;
  output: number;
  read: number;
  write: number;
  unknown: number;
  direct?: number;
  t: number;
};
export class Source {
  spawnIds = new Set<string>();
  panicCommits = 0;
  found = false;
  prompts = 0;
  sessions = new Set<string>();
  events: Event[] = [];
  usage: Usage[] = [];
  notes = new Set<string>();
  note = (s: string) => {
    this.notes.add(s);
  };
  projects = new Set<string>();
  textCount = 0;
  chars = 0;
  wordCount = 0;
  caps = 0;
  approvals = 0;
  tools = 0;
  agents = 0;
  vocab = {
    swears: new Map<string, number>(),
    polite: new Map<string, number>(),
    names: new Map<string, number>(),
    typos: new Map<string, number>(),
    one: new Map<string, number>(),
  };
  sessionStats = new Map<
    string,
    { count: number; first: number; last: number }
  >();
  commands = new Map<string, number>();
  launches = 0;
  gitCommands = 0;
  sudo = 0;
  force = 0;
  gitWords = new Map<string, number>();
  gitStats?: NonNullable<FirepowerSummary["gitStats"]>;
  tracking?: FirepowerSummary["aiCodeTracking"];
  constructor(
    readonly o: Options,
    readonly id: ToolId,
    readonly label: string,
  ) {}
  valid(t: number) {
    return new Date(t).getFullYear() === this.o.year;
  }
  event(
    t: number,
    project?: string,
    prompts = 0,
    commits = 0,
    tokens = 0,
    timed = true,
  ) {
    if (!this.valid(t)) return;
    this.found = true;
    if (typeof project !== "string") project = undefined;
    if (project) this.projects.add(project);
    this.events.push({ t, project, prompts, commits, tokens, timed });
  }
  message(t: number, id: string) {
    this.sessions.add(id);
    const old = this.sessionStats.get(id);
    this.sessionStats.set(id, {
      count: (old?.count ?? 0) + 1,
      first: Math.min(old?.first ?? t, t),
      last: Math.max(old?.last ?? t, t),
    });
  }
  prompt(t: number, id: string, text: unknown, project?: string) {
    if (!this.valid(t)) return;
    this.message(t, id);
    this.event(t, project, 1);
    this.prompts++;
    if (typeof text !== "string" || !text.trim()) return;
    this.textCount++;
    this.chars += text.length;
    this.wordCount += text.match(/\S+/g)?.length ?? 0;
    for (const key of Object.keys(words) as (keyof typeof words)[])
      for (const word of text.match(words[key]) ?? [])
        bump(
          this.vocab[key],
          word.toLowerCase().replace("thank you", "thanks"),
        );
    const short = text
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, "");
    if (/^(go|fix|yes|no|why|continue|ok|lgtm)$/.test(short))
      bump(this.vocab.one, short);
    if (
      /^(yes|ok|okay|continue|go ahead|do it|lgtm|approved|sounds good)$/.test(
        short,
      )
    )
      this.approvals++;
    if (/[A-Z]{3}/.test(text) && !/[a-z]/.test(text)) this.caps++;
  }
  add(t: number, model: unknown, u: Row, direct?: unknown, timed = true) {
    if (!this.valid(t)) return;
    const raw = typeof model === "string" ? (model.split("/").pop() ?? "") : "";
    const data: Usage = {
      t,
      model:
        /^(?:claude|gpt|gemini|deepseek|glm|qwen\d*|grok|kimi|o[134])(?:[-.][\w.-]+)?$/i.test(
          raw,
        )
          ? raw.toLowerCase()
          : "unknown",
      input: n(u.input_tokens ?? u.inputTokens ?? u.input),
      output: n(u.output_tokens ?? u.outputTokens ?? u.output) + n(u.reasoning),
      read: n(
        u.cache_read_input_tokens ??
          u.cache_read_tokens ??
          u.cacheReadInputTokens ??
          u.cacheRead ??
          u.read,
      ),
      write: n(
        u.cache_creation_input_tokens ??
          u.cacheCreationInputTokens ??
          u.cacheWriteInputTokens ??
          u.cacheWrite ??
          u.write,
      ),
      unknown: n(u.unknown),
    };
    if (typeof direct === "number" && direct >= 0) data.direct = direct;
    this.usage.push(data);
    this.event(t, undefined, 0, 0, total(data), timed);
  }
  summary(): DetectedSource {
    return {
      id: this.id,
      label: this.label,
      found: this.found,
      sessions: this.sessions.size,
      prompts: this.prompts,
      tokens: this.usage.reduce((v, u) => v + total(u), 0),
      detail: [...this.notes].join(" · ") || undefined,
    };
  }
}
export const total = (u: Usage) =>
  u.input + u.output + u.read + u.write + u.unknown;
export function content(v: any): string {
  if (typeof v === "string") return v;
  if (Array.isArray(v))
    return v
      .filter((x) => x?.type === "text" || x?.type === "input_text")
      .map((x) => x.text)
      .join(" ");
  return typeof v?.text === "string" ? v.text : "";
}
