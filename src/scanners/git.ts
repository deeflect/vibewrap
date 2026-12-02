import { resolve, join, dirname, extname, isAbsolute } from "node:path";
import { existsSync, realpathSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { Options, Source, entries, bump, ranked, stamp } from "./common.js";
export function discover(o: Options, projects: Iterable<string>) {
  const repos = new Set<string>();
  function add(p: string) {
    if (!isAbsolute(p)) return;
    try {
      p = realpathSync(p);
    } catch {
      return;
    }
    while (p !== dirname(p)) {
      if (existsSync(join(p, ".git"))) {
        repos.add(p);
        return;
      }
      p = dirname(p);
    }
  }
  for (const p of o.gitDirs) add(resolve(p));
  for (const p of projects) {
    if (repos.size >= 30) break;
    add(p);
  }
  function walk(p: string, depth: number) {
    if (repos.size >= 30) return;
    if (existsSync(join(p, ".git"))) {
      add(p);
      return;
    }
    if (depth)
      for (const e of entries(p))
        if (
          e.isDirectory() &&
          !e.name.startsWith(".") &&
          e.name !== "node_modules"
        )
          walk(join(p, e.name), depth - 1);
  }
  for (const base of ["Coding", "Projects", "code", "dev", "src"])
    walk(join(o.homeDir, base), 3);
  return [...repos].slice(0, 30);
}
export function git(o: Options, repos: string[]) {
  const s = new Source(o, "git", "Git"),
    langs = new Map<string, number>(),
    seen = new Set<string>();
  const languages: Record<string, string> = {
    ts: "TypeScript",
    tsx: "TypeScript",
    js: "JavaScript",
    jsx: "JavaScript",
    mjs: "JavaScript",
    py: "Python",
    rs: "Rust",
    go: "Go",
    swift: "Swift",
    css: "CSS",
    html: "HTML",
    java: "Java",
    cpp: "C++",
    c: "C",
    rb: "Ruby",
    kt: "Kotlin",
    sh: "Shell",
    vue: "Vue",
  };
  const stats = {
    commits: 0,
    linesAdded: 0,
    linesDeleted: 0,
    reposTouched: 0,
    topLanguages: ranked(langs),
  };
  for (const dir of repos) {
    let out: string;
    try {
      out = execFileSync(
        "git",
        [
          "-C",
          dir,
          "--no-pager",
          "log",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          "--no-show-signature",
          "--since=" + new Date(o.year, 0, 1).toISOString(),
          "--until=" + new Date(o.year + 1, 0, 1).toISOString(),
          "--format=%x00%H%x00%ct%x00%s%x00",
          "--numstat",
          "HEAD",
          "--",
        ],
        {
          encoding: "utf8",
          timeout: 4000,
          maxBuffer: 32 << 20,
          stdio: ["ignore", "pipe", "ignore"],
        },
      );
    } catch {
      s.note("empty, unavailable, or over-limit repository skipped");
      continue;
    }
    let touched = false;
    const parts = out.split("\0");
    for (let i = 1; i + 3 < parts.length; i += 4) {
      const hash = parts[i],
        t = stamp(+parts[i + 1]);
      if (seen.has(hash) || !s.valid(t)) continue;
      touched = true;
      seen.add(hash);
      stats.commits++;
      s.event(t, dir, 0, 1);
      if (/\b(?:final|pls|oops)\b/i.test(parts[i + 2])) s.panicCommits++;
      for (const w of new Set(
        parts[i + 2]
          .toLowerCase()
          .match(/\b(?:fix|wip|revert|final|pls|oops)\b/g) ?? [],
      ))
        bump(s.gitWords, w);
      for (const line of parts[i + 3].split("\n")) {
        const m = /^(\d+)\t(\d+)\t(.+)$/.exec(line);
        if (!m) continue;
        stats.linesAdded += +m[1];
        stats.linesDeleted += +m[2];
        const language = languages[extname(m[3]).slice(1)];
        if (language) bump(langs, language, +m[1] + +m[2]);
      }
    }
    if (touched) stats.reposTouched++;
  }
  stats.topLanguages = ranked(langs);
  if (stats.commits) s.gitStats = stats;
  return s;
}
