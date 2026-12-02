import { join } from "node:path";
import { existsSync } from "node:fs";
import { Options, Source, appData, stamp, n } from "./common.js";
import { query, table } from "../sqlite.js";
export async function cursor(o: Options) {
  const s = new Source(o, "cursor", "Cursor");
  const db = join(appData(o), "Cursor/User/globalStorage/state.vscdb");
  if (existsSync(db)) {
    const tables = await query(
      db,
      "SELECT name FROM sqlite_master WHERE name IN ('cursorDiskKV','ItemTable')",
      s.note,
    );
    const sessions = new Map<string, number>(),
      seen = new Set<string>();
    for (const prefix of ["composerData:", "bubbleId:"])
      for (const { name } of tables ?? []) {
        // Filter in SQLite: assistant code, attachments and tool output can be megabytes per bubble.
        const sql = `SELECT key,json_extract(value,'$.createdAt') AS created,json_extract(value,'$.timestamp') AS ts,
        json_extract(value,'$.lastUpdatedAt') AS updated,json_extract(value,'$.type') AS type,
        json_extract(value,'$.role') AS role,
        CASE WHEN json_extract(value,'$.type')=1 OR json_extract(value,'$.role')='user' THEN json_extract(value,'$.text') END AS prompt
        FROM "${name}" WHERE key GLOB '${prefix}*' AND json_valid(value)`;
        for (const r of (await query(db, sql, s.note)) ?? []) {
          if (seen.has(r.key)) continue;
          seen.add(r.key);
          const id = r.key.split(":")[1];
          if (prefix === "composerData:") {
            const t = stamp(r.created ?? r.updated ?? r.ts);
            sessions.set(id, t);
            if (s.valid(t)) {
              s.sessions.add(id);
              s.event(t);
            }
          } else {
            const t = stamp(r.created ?? r.ts);
            if (!s.valid(t)) continue;
            if (r.type === 1 || r.role === "user") s.prompt(t, id, r.prompt);
            else {
              s.message(t, id);
              s.event(t);
            }
          }
        }
      }
    if (sessions.size) s.note("composer database · undated bubbles excluded");
  }
  const track = join(o.homeDir, ".cursor/ai-tracking/ai-code-tracking.db");
  const rows = await table(
    track,
    "scored_commits",
    [
      "timestamp",
      "commitDate",
      "commitTimestamp",
      "createdAt",
      "commit_date",
      "scoredAt",
      "composerLinesAdded",
      "tabLinesAdded",
      "humanLinesAdded",
      "v2AiPercentage",
    ],
    s.note,
  );
  let count = 0,
    ai = 0,
    human = 0,
    pct = 0;
  for (const r of rows) {
    const t = stamp(
      r.commitDate ??
        r.commitTimestamp ??
        r.timestamp ??
        r.commit_date ??
        r.createdAt ??
        r.scoredAt,
    );
    if (!s.valid(t)) continue;
    count++;
    ai += n(r.composerLinesAdded) + n(r.tabLinesAdded);
    human += n(r.humanLinesAdded);
    pct += n(r.v2AiPercentage);
    s.event(t);
  }
  if (count)
    s.tracking = {
      scoredCommits: count,
      aiLinesAdded: ai,
      humanLinesAdded: human,
      aiSharePct: ai + human ? (100 * ai) / (ai + human) : pct / count,
    };
  return s;
}
