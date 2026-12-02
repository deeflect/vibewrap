import { join } from "node:path";
import { existsSync } from "node:fs";
import { Options, Source, stamp } from "./common.js";
import { table, query } from "../sqlite.js";
export async function t3(o: Options, providers: Source[] = []) {
  const s = new Source(o, "t3-code", "T3 Code"),
    db = join(o.homeDir, ".t3/userdata/statev2.sqlite");
  if (!existsSync(db)) return s;
  const names = (
    (await query(
      db,
      "SELECT name FROM sqlite_master WHERE type='table'",
      s.note,
    )) ?? []
  ).map((x) => x.name);
  let overlaps = 0,
    transfers = 0;
  for (const name of names.filter((n) =>
    /^orchestration_v2_projection_(subagents|context_transfers)$/.test(n),
  )) {
    for (const r of await table(
      db,
      name,
      [
        "created_at",
        "createdAt",
        "spawned_at",
        "started_at",
        "updated_at",
        "provider_session_id",
        "child_thread_id",
        "thread_id",
      ],
      s.note,
    )) {
      const t = stamp(
        r.created_at ??
          r.createdAt ??
          r.spawned_at ??
          r.started_at ??
          r.updated_at,
      );
      if (!s.valid(t)) continue;
      s.event(t);
      if (name.endsWith("transfers")) transfers++;
      else {
        const id = String(
          r.provider_session_id ?? r.child_thread_id ?? r.thread_id,
        );
        if (providers.some((p) => p.sessions.has(id))) overlaps++;
        if (!providers.some((p) => p.spawnIds.has(id))) s.agents++;
      }
    }
  }
  s.note(
    `Provider sessions excluded · ${overlaps} linked subagents · ${transfers} context transfers`,
  );
  return s;
}
