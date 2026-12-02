import { join } from "node:path";
import { Source, Options, files, entries, jsonl, stamp, n } from "./common.js";
import { table } from "../sqlite.js";
export async function codex(o: Options) {
  const s = new Source(o, "codex", "Codex CLI"),
    root = o.env.CODEX_HOME || join(o.homeDir, ".codex");
  const history = new Set<string>(),
    states = new Set<string>();
  await jsonl(join(root, "history.jsonl"), (r) => {
    const t = stamp(r.ts ?? r.timestamp),
      id = String(r.session_id ?? t);
    if (s.valid(t)) {
      history.add(id);
      s.prompt(t, id, r.text);
    }
  });
  if (history.size) s.note("history");
  const db = entries(root)
    .filter((e) => /^state_\d+\.sqlite$/.test(e.name))
    .sort((a, b) =>
      b.name.localeCompare(a.name, undefined, { numeric: true }),
    )[0];
  if (db) {
    const path = join(root, db.name);
    for (const r of await table(
      path,
      "threads",
      ["id", "created_at", "cwd", "model", "tokens_used"],
      s.note,
    )) {
      const t = stamp(r.created_at);
      if (!s.valid(t)) continue;
      const id = String(r.id);
      s.sessions.add(id);
      s.event(t, r.cwd);
      if (n(r.tokens_used)) {
        states.add(id);
        s.add(t, r.model, { unknown: r.tokens_used });
      }
    }
    for (const r of await table(
      path,
      "thread_spawn_edges",
      ["child_thread_id", "child_id"],
      s.note,
    ))
      if (s.sessions.has(String(r.child_thread_id ?? r.child_id)))
        s.spawnIds.add(String(r.child_thread_id ?? r.child_id));
    s.agents = s.spawnIds.size;
    s.note("thread database");
  }
  if (
    !states.size ||
    !history.size ||
    [...history].some((id) => !states.has(id))
  ) {
    const seen = new Set<string>();
    for (const dir of ["sessions", "archived_sessions"])
      for (const f of files(join(root, dir), /\.jsonl$/)) {
        let id = f,
          model = "",
          project = "",
          previous = 0,
          skip = false;
        await jsonl(f, (r) => {
          if (skip) return;
          const p = r.payload ?? {},
            t = stamp(r.timestamp);
          if (r.type === "session_meta") {
            id = String(p.id ?? f);
            project = p.cwd;
            skip = seen.has(id);
            seen.add(id);
            if (skip) return;
            if (s.valid(t)) {
              s.sessions.add(id);
              s.event(t, project);
            }
            return;
          }
          if (!s.valid(t)) return;
          if (r.type === "turn_context") {
            model = p.model ?? model;
            project = p.cwd ?? project;
          }
          if (
            r.type === "event_msg" &&
            p.type === "user_message" &&
            !history.has(id)
          )
            s.prompt(t, id, p.message, project);
          if (r.type === "response_item" && p.type === "function_call")
            s.tools++;
          if (states.has(id) || p.type !== "token_count" || !p.info) return;
          const cum = n(p.info.total_token_usage?.total_tokens);
          if (cum && previous === cum) return;
          const u = p.info.last_token_usage;
          if (u)
            s.add(t, model, {
              input: Math.max(0, n(u.input_tokens) - n(u.cached_input_tokens)),
              output: u.output_tokens,
              read: u.cached_input_tokens,
            });
          else if (cum > previous) s.add(t, model, { unknown: cum - previous });
          previous = cum;
        });
      }
  }
  if (states.size) s.note("thread totals lack input/output split");
  return s;
}
