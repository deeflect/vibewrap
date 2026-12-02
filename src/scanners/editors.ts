import { join, dirname, basename } from "node:path";
import { existsSync, statSync } from "node:fs";
import {
  Options,
  Source,
  appData,
  files,
  json,
  jsonl,
  content,
  stamp,
  lines,
} from "./common.js";
import { table } from "../sqlite.js";
export async function editors(o: Options) {
  const user = join(appData(o), "Code/User"),
    results: Source[] = [];
  for (const [id, label, extension] of [
    ["cline", "Cline", "saoudrizwan.claude-dev"],
    ["roo-code", "Roo Code", "rooveterinaryinc.roo-cline"],
    ["kilo-code", "Kilo Code", "kilocode.kilo-code"],
  ] as const) {
    const s = new Source(o, id, label);
    results.push(s);
    const tasks = join(user, "globalStorage", extension, "tasks");
    for (const f of files(
      tasks,
      /^(ui_messages|api_conversation_history)\.json$/,
    )) {
      const dir = dirname(f),
        sid = basename(dir),
        ui = join(dir, "ui_messages.json");
      if (f !== ui && existsSync(ui)) continue;
      const list = json(f);
      if (!Array.isArray(list)) continue;
      for (const r of list) {
        const t = stamp(r.ts ?? r.timestamp ?? sid);
        if (!s.valid(t)) continue;
        const user =
          r.type === "say" &&
          ["task", "user_feedback", "user_feedback_diff"].includes(r.say);
        if (user || (r.role === "user" && content(r.content)))
          s.prompt(t, sid, r.text ?? content(r.content));
        else {
          s.event(t);
          s.message(t, sid);
        }
        if (r.say === "api_req_started") {
          try {
            const u = JSON.parse(r.text);
            s.add(
              t,
              u.model ?? u.modelId,
              {
                input: u.tokensIn,
                output: u.tokensOut,
                read: u.cacheReads,
                write: u.cacheWrites,
              },
              u.cost,
            );
          } catch {}
        } else if (r.usage) s.add(t, r.model, r.usage, r.cost);
        if (r.say === "tool" || r.ask === "tool") s.tools++;
      }
    }
  }
  const copilot = new Source(o, "copilot", "GitHub Copilot Chat");
  results.push(copilot);
  for (const f of files(join(user, "workspaceStorage"), /\.json$/, 3)) {
    if (basename(dirname(f)) !== "chatSessions") continue;
    const data = json(f);
    if (!Array.isArray(data?.requests)) continue;
    for (const r of data.requests)
      copilot.prompt(
        stamp(r.timestamp ?? data.creationDate),
        String(data.sessionId ?? f),
        content(r.message),
      );
  }
  for (const [id, label, roots] of [
    ["windsurf", "Windsurf", [join(o.homeDir, ".codeium/windsurf")]],
    [
      "zed",
      "Zed",
      [
        join(appData(o), "Zed/conversations"),
        join(
          o.env.XDG_DATA_HOME || join(o.homeDir, ".local/share"),
          "zed/conversations",
        ),
      ],
    ],
    ["pi", "Pi", [join(o.homeDir, ".pi/agent/sessions")]],
  ] as const) {
    const s = new Source(o, id, label);
    results.push(s);
    if (id === "zed") {
      const bases = [
        join(appData(o), "Zed"),
        join(o.env.XDG_DATA_HOME || join(o.homeDir, ".local/share"), "zed"),
        join(o.env.LOCALAPPDATA || join(o.homeDir, "AppData/Local"), "Zed"),
      ];
      for (const dir of new Set(bases)) {
        for (const r of await table(
          join(dir, "threads/threads.db"),
          "threads",
          ["id", "updated_at", "created_at"],
          s.note,
        )) {
          const ts = [
            ...new Set([stamp(r.created_at), stamp(r.updated_at)]),
          ].filter((t) => s.valid(t));
          if (ts.length) {
            s.sessions.add(String(r.id));
            for (const t of ts) s.event(t);
          }
        }
      }
    }
    for (const root of roots) {
      if (!existsSync(root)) continue;
      s.note("dated local conversations only");
      if (id === "windsurf") {
        for (const f of files(join(root, "cascade"), /\.pb$/)) {
          // Private binary format. Only file activity is observable.
          let time;
          try {
            time = statSync(f).mtimeMs;
          } catch {
            continue;
          }
          if (s.valid(time)) {
            s.sessions.add(basename(f, ".pb"));
            s.event(time, undefined, 0, 0, 0, false);
            s.note("binary sessions dated by last modification");
          }
        }
      }
      for (const f of files(root, /\.(?:jsonl|json)$/)) {
        const take = (r: any) => {
          if (!r || typeof r !== "object") return;
          const m = r.message ?? r,
            t = stamp(m.timestamp ?? r.timestamp ?? r.created_at);
          if (!s.valid(t)) return;
          if (m.role === "user")
            s.prompt(t, f, content(m.content ?? m.text), r.cwd);
          else if (m.role === "assistant") {
            s.message(t, f);
            s.event(t);
            if (m.usage) s.add(t, m.model, m.usage, m.usage.cost?.total);
          }
        };
        if (f.endsWith(".jsonl")) await jsonl(f, take);
        else {
          const d = json(f);
          if (Array.isArray(d?.messages)) for (const m of d.messages) take(m);
        }
      }
    }
  }
  return results;
}
export async function aider(o: Options, repos: string[]) {
  const s = new Source(o, "aider", "Aider");
  for (const dir of repos) {
    let t = NaN;
    await lines(join(dir, ".aider.chat.history.md"), (line) => {
      if (line.startsWith("# aider chat started at "))
        t = stamp(line.slice(24).trim());
      else if (line.startsWith("#### "))
        s.prompt(t, dir + ":" + t, line.slice(5), dir);
    });
  }
  return s;
}
