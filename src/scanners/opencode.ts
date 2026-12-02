import { join } from "node:path";
import { existsSync } from "node:fs";
import { Options, Source, stamp, n } from "./common.js";
import { table, query } from "../sqlite.js";
export async function opencode(o: Options) {
  const s = new Source(o, "opencode", "OpenCode");
  const roots = [
    o.env.XDG_DATA_HOME,
    join(o.homeDir, ".local/share"),
    ...(o.platform === "win32"
      ? [o.env.LOCALAPPDATA, o.env.APPDATA, join(o.homeDir, "AppData/Local")]
      : []),
  ];
  const db = roots
    .filter(Boolean)
    .map((p) => join(p!, "opencode/opencode.db"))
    .find(existsSync);
  if (!db) return s;
  const rows = await table(
    db,
    "session",
    [
      "id",
      "directory",
      "time_created",
      "model",
      "cost",
      "tokens_input",
      "tokens_output",
      "tokens_reasoning",
      "tokens_cache_read",
      "tokens_cache_write",
    ],
    s.note,
  );
  const projects = new Map(rows.map((r) => [String(r.id), r.directory]));
  const detailed = new Set<string>();
  const columns = await query(db, "PRAGMA table_info(message)", s.note);
  if (
    ["data", "session_id", "time_created"].every((k) =>
      columns?.some((c) => c.name === k),
    )
  ) {
    const messages =
      (await query(
        db,
        `SELECT session_id,time_created,
      json_extract(data,'$.role') AS role,json_extract(data,'$.modelID') AS model,
      json_extract(data,'$.tokens') AS tokens,json_extract(data,'$.cost') AS cost
      FROM message WHERE json_valid(data)`,
        s.note,
      )) ?? [];
    for (const r of messages) {
      const t = stamp(r.time_created),
        id = String(r.session_id);
      if (r.tokens || n(r.cost)) detailed.add(id);
      if (!s.valid(t)) continue;
      if (r.role === "user") {
        s.prompt(t, id, undefined, projects.get(id));
        continue;
      }
      if (r.role !== "assistant") continue;
      s.message(t, id);
      s.event(t, projects.get(id));
      const u = JSON.parse(r.tokens || "{}");
      s.add(
        t,
        r.model,
        {
          input: u.input,
          output: u.output,
          reasoning: u.reasoning,
          read: u.cache?.read,
          write: u.cache?.write,
        },
        n(r.cost) > 0 ? r.cost : undefined,
      );
    }
  }
  for (const r of rows) {
    const t = stamp(r.time_created);
    if (!s.valid(t)) continue;
    s.sessions.add(String(r.id));
    s.event(t, r.directory);
    if (!detailed.has(String(r.id)))
      s.add(
        t,
        r.model,
        {
          input: r.tokens_input,
          output: r.tokens_output,
          reasoning: r.tokens_reasoning,
          read: r.tokens_cache_read,
          write: r.tokens_cache_write,
        },
        n(r.cost) > 0 ? r.cost : undefined,
      );
  }
  s.note("session database");
  return s;
}
