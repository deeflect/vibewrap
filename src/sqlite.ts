import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export type Row = Record<string, any>;
export async function query(
  file: string,
  sql: string,
  note: (s: string) => void,
): Promise<Row[] | null> {
  if (!existsSync(file)) return null;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return db.prepare(sql).all();
    } finally {
      db.close();
    }
  } catch {
    try {
      // mode=ro honors WAL and database locks. immutable=1 can miss live WAL rows.
      const uri = pathToFileURL(file).href + "?mode=ro";
      const out = execFileSync("sqlite3", ["-readonly", "-json", uri, sql], {
        encoding: "utf8",
        timeout: 5000,
        maxBuffer: 64 << 20,
        stdio: ["ignore", "pipe", "ignore"],
      });
      return JSON.parse(out || "[]");
    } catch {
      note("SQLite unavailable, busy, or unsupported schema");
      return null;
    }
  }
}
export async function table(
  file: string,
  name: string,
  wanted: string[],
  note: (s: string) => void,
) {
  const columns = await query(file, 'PRAGMA table_info("' + name + '")', note);
  const selected = wanted.filter((k) => columns?.some((c) => c.name === k));
  if (!selected.length) return [];
  return (
    (await query(
      file,
      "SELECT " +
        selected.map((k) => '"' + k + '"').join(",") +
        ' FROM "' +
        name +
        '"',
      note,
    )) ?? []
  );
}
