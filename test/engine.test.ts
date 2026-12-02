import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { resolve, join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { buildReport, type ScanOptions } from "../src/analytics.js";
import { price } from "../src/pricing.js";
import { query } from "../src/sqlite.js";
process.env.TZ = "America/Los_Angeles";
const dt = "2026-06-11T16:00:00Z",
  ts = Date.parse(dt),
  old = "2025-01-03T16:00:00Z";
function fixture(t: TestContext) {
  const homeDir = mkdtempSync(resolve("test/fixture-"));
  t.after(() => rmSync(homeDir, { recursive: true, force: true }));
  const env = {
    HOME: homeDir,
    USERPROFILE: homeDir,
    PATH: process.env.PATH,
    TZ: process.env.TZ,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: join(homeDir, ".gitconfig"),
    TSX_DISABLE_CACHE: "1",
  };
  const scan = (opts: ScanOptions = {}) =>
    buildReport({
      homeDir,
      year: 2026,
      platform: "linux",
      env,
      gitDirs: [],
      ...opts,
    });
  function put(p: string, v: string) {
    const f = join(homeDir, p);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, v);
    return f;
  }
  const json = (p: string, v: unknown) => put(p, JSON.stringify(v));
  const rows = (p: string, ...v: unknown[]) =>
    put(p, v.map((x) => JSON.stringify(x)).join("\n"));
  function db(p: string, sql: string) {
    const f = put(p, ""),
      db = new DatabaseSync(f);
    try {
      db.exec(sql);
    } finally {
      db.close();
    }
    return f;
  }
  return { homeDir, env, scan, put, json, rows, db };
}
test("power user combines six sources, bounds years, keeps prompt text and paths private", async (t) => {
  const f = fixture(t),
    project = join(f.homeDir, "private-project");
  f.json(".claude/stats-cache.json", {
    firstSessionDate: dt,
    lastComputedDate: "2026-12-31",
    totalSessions: 1,
    dailyActivity: [{ date: "2026-06-11", sessionCount: 1, toolCallCount: 12 }],
    dailyModelTokens: [
      { date: "2026-06-11", tokensByModel: { "claude-opus-5-5": 100 } },
    ],
    modelUsage: {
      "claude-opus-5-5": {
        inputTokens: 100,
        outputTokens: 7,
        cacheReadInputTokens: 35,
        cacheCreationInputTokens: 4,
      },
    },
  });
  f.rows(
    ".claude/history.jsonl",
    {
      timestamp: ts,
      display: "fuckign bro secret-prompt-body",
      project,
      sessionId: "a",
    },
    { timestamp: ts + 600000, display: "go", project, sessionId: "a" },
    { timestamp: old, display: "no", sessionId: "old" },
  );
  f.rows(".claude/projects/ignored/session.jsonl", {
    type: "assistant",
    timestamp: dt,
    message: { model: "gpt-5", usage: { input_tokens: 999999 } },
  });
  f.rows(".codex/history.jsonl", {
    ts: ts / 1000,
    text: "fix",
    session_id: "b",
  });
  f.db(
    ".codex/state_5.sqlite",
    `CREATE TABLE threads(id,created_at,cwd,model,tokens_used);INSERT INTO threads VALUES('b',${ts / 1000},'','gpt-6.2-sol',900);
    CREATE TABLE thread_spawn_edges(child_thread_id);INSERT INTO thread_spawn_edges VALUES('b');`,
  );
  f.db(
    ".local/share/opencode/opencode.db",
    `CREATE TABLE session(id,directory,time_created,cost,model,tokens_input,tokens_output,tokens_reasoning,tokens_cache_read,tokens_cache_write);
    INSERT INTO session VALUES('c','',${ts},2,'gpt-5',200,10,5,3,1);`,
  );
  f.db(
    ".config/Cursor/User/globalStorage/state.vscdb",
    `CREATE TABLE cursorDiskKV(key,value);
    INSERT INTO cursorDiskKV VALUES('composerData:d','{"createdAt":"${dt}"}'),('bubbleId:d:x','{"createdAt":"${dt}","type":1,"text":"please"}');`,
  );
  f.rows(
    ".gemini/brain/e/transcript.jsonl",
    { type: "USER_INPUT", created_at: dt, content: "yes" },
    {
      type: "MODEL",
      created_at: dt,
      model: "gemini-4-neon",
      usage: { input_tokens: 70, output_tokens: 5, cache_read_tokens: 3 },
      tool_calls: [{}],
    },
  );
  f.put(
    ".zsh_history",
    `: ${ts / 1000}:0;claude --private secret-arg\n: ${ts / 1000}:0;git push --force\n`,
  );
  const r = await f.scan({ redactProjects: true });
  assert.equal(r.volume.totalSessions, 5);
  assert.equal(r.volume.totalPrompts, 5);
  assert.equal(r.volume.totalTokens, 146 + 900 + 219 + 78);
  assert.equal(r.firepower.toolCalls, 13);
  assert.equal(r.firepower.subagentsSpawned, 1);
  assert.equal(r.spend.loggedDirectUsd, 2);
  assert.equal(r.time.activeHours, 1 / 6);
  assert.equal(r.time.peakHour, 9);
  assert.equal(r.time.hourHistogram[9], 2);
  assert.equal(r.terminal.forcePushCount, 1);
  assert.equal(r.terminal.topProjects[0].name, "Project A");
  assert.equal(r.rage.typoRage[0].word, "fuckign");
  assert.doesNotMatch(
    JSON.stringify(r),
    /secret-prompt-body|private-project|secret-arg|\$200|userMonthlySpendUsd|estimatedRoiMultiple/,
  );
});
test("Cursor-only polite user on Windows, Linux and macOS", async (t) => {
  const f = fixture(t);
  for (const [platform, base] of [
    ["win32", "AppData/Roaming"],
    ["linux", ".config"],
    ["darwin", "Library/Application Support"],
  ] as const) {
    f.db(
      base + "/Cursor/User/globalStorage/state.vscdb",
      `CREATE TABLE ItemTable(key,value);INSERT INTO ItemTable VALUES('composerData:p','{"createdAt":"${dt}"}'),('bubbleId:p:1','{"type":1,"text":"please please thanks","createdAt":"${dt}"}');`,
    );
    const r = await f.scan({ platform });
    assert.equal(r.rage.politeness, 3);
    assert.equal(r.archetype.id, "manners-model-whisperer");
    assert.ok(!r.enabledSlides.includes("spend"));
    assert.equal(r.time.activeHours, 0.05);
  }
});
test("Git and shell history fallback, language totals, allowlisted shell names", async (t) => {
  const f = fixture(t),
    repo = join(f.homeDir, "Projects/sample");
  mkdirSync(repo, { recursive: true });
  const run = (...args: string[]) =>
    execFileSync("git", ["-C", repo, ...args], {
      env: {
        ...f.env,
        GIT_AUTHOR_DATE: dt,
        GIT_COMMITTER_DATE: dt,
        GIT_AUTHOR_NAME: "A",
        GIT_COMMITTER_NAME: "A",
        GIT_AUTHOR_EMAIL: "a@a",
        GIT_COMMITTER_EMAIL: "a@a",
      },
      stdio: "ignore",
    });
  run("init");
  f.put("Projects/sample/index.ts", "a\nb\n");
  run("add", ".");
  run("commit", "-m", "fix final private-commit");
  f.put(".bash_history", "codex private-command\nsecret-api-key\nsudo true\n");
  const r = await f.scan();
  assert.equal(r.rage.mode, "git");
  assert.equal(r.rage.gitRoast?.fixCommits, 1);
  assert.equal(r.firepower.gitStats?.linesAdded, 2);
  assert.equal(r.firepower.gitStats?.topLanguages[0].word, "TypeScript");
  assert.equal(r.terminal.totalCommands, 3);
  assert.equal(r.terminal.sudoCount, 1);
  assert.doesNotMatch(
    JSON.stringify(r),
    /private-command|private-commit|secret-api-key/,
  );
});
test("empty home, JSON CLI and invalid input", async (t) => {
  const f = fixture(t);
  assert.deepEqual((await f.scan()).enabledSlides, ["opener"]);
  const cli = (...args: string[]) =>
    execFileSync(process.execPath, ["--import", "tsx", "src/cli.ts", ...args], {
      encoding: "utf8",
      env: f.env,
      stdio: ["ignore", "pipe", "pipe"],
    });
  const stripped = JSON.parse(cli("--year", "2026", "--json"));
  assert.deepEqual(stripped.enabledSlides, ["opener"]);
  assert.equal(JSON.parse(cli("--demo-everyday", "--json")).isDemo, true);
  assert.throws(() => cli("--monthly-spend", "-1", "--json"));
});
test("exact costs replace estimated cost on the same row and ROI is opt-in", () => {
  const row = {
    t: ts,
    model: "claude-opus-5-5",
    input: 1e6,
    output: 1e6,
    read: 1e6,
    write: 1e6,
    unknown: 0,
  };
  const data = [
    row,
    { ...row, direct: 3 },
    {
      ...row,
      model: "unknown",
      input: 0,
      output: 0,
      read: 0,
      write: 0,
      unknown: 999,
    },
  ];
  const { spend } = price(data, 2);
  assert.equal(spend.estimatedApiUsd, 32.2);
  assert.equal(spend.loggedDirectUsd, 3);
  assert.equal(spend.cacheSavingsUsd, 5.6);
  assert.match(spend.disclaimer, /999 unpriced/);
  assert.ok(!("estimatedRoiMultiple" in spend));
  assert.doesNotMatch(JSON.stringify(spend), /\$200/);
  assert.equal(price(data, 2, 10).spend.estimatedRoiMultiple, 32.2 / 20);
  assert.ok(!("estimatedRoiMultiple" in price(data, 2, 0).spend));
});
test("read-only SQLite sees WAL and rejects writes", async (t) => {
  const f = fixture(t),
    file = f.db("live.db", "CREATE TABLE logs(id)");
  const writer = new DatabaseSync(file);
  try {
    writer.exec(
      "PRAGMA journal_mode=WAL; INSERT INTO logs VALUES(1);BEGIN IMMEDIATE;INSERT INTO logs VALUES(2)",
    );
    assert.equal(
      (await query(file, "SELECT count(*) AS n FROM logs", () => {}))?.[0].n,
      1,
    );
    assert.equal(await query(file, "DELETE FROM logs", () => {}), null);
  } finally {
    writer.close();
  }
});
test("transcript fallback, year boundaries and cumulative token deduplication", async (t) => {
  const f = fixture(t);
  f.rows(
    ".claude/projects/proj/a.jsonl",
    {
      type: "user",
      timestamp: dt,
      sessionId: "p",
      message: { content: "BORKEN" },
    },
    {
      type: "assistant",
      timestamp: dt,
      sessionId: "p",
      message: {
        id: "response",
        model: "claude-sonnet-4-5",
        usage: { input_tokens: 10 },
        content: [{ type: "tool_use" }],
      },
    },
    {
      type: "assistant",
      timestamp: dt,
      sessionId: "p",
      message: {
        id: "response",
        model: "claude-sonnet-4-5",
        usage: { input_tokens: 10 },
      },
    },
    {
      type: "file-history-snapshot",
      timestamp: dt,
      usage: { input_tokens: 999 },
    },
  );
  const tok = {
    timestamp: dt,
    type: "event_msg",
    payload: {
      type: "token_count",
      info: {
        total_token_usage: { total_tokens: 100 },
        last_token_usage: {
          input_tokens: 90,
          cached_input_tokens: 20,
          output_tokens: 10,
        },
      },
    },
  };
  f.rows(
    ".codex/archived_sessions/x.jsonl",
    { type: "session_meta", timestamp: dt, payload: { id: "x" } },
    { type: "turn_context", timestamp: dt, payload: { model: "gpt-5" } },
    {
      type: "event_msg",
      timestamp: dt,
      payload: { type: "user_message", message: "yes" },
    },
    tok,
    tok,
    {
      type: "event_msg",
      timestamp: "2026-01-01T07:59:00Z",
      payload: { type: "user_message", message: "old secret" },
    },
  );
  const r = await f.scan();
  assert.equal(r.volume.totalTokens, 110);
  assert.equal(r.volume.totalPrompts, 2);
  assert.equal(r.rage.allCapsCount, 1);
  assert.equal(r.style.rubberStampCount, 1);
  assert.equal(r.firepower.toolCalls, 1);
});

test("editor extensions, T3 links and tracking keep independent totals", async (t) => {
  const f = fixture(t);
  for (const name of [
    "saoudrizwan.claude-dev",
    "rooveterinaryinc.roo-cline",
    "kilocode.kilo-code",
  ]) {
    const task = ".config/Code/User/globalStorage/" + name + "/tasks/123/";
    f.json(task + "ui_messages.json", [
      { ts, type: "say", say: "task", text: "please continue" },
      {
        ts,
        type: "say",
        say: "api_req_started",
        text: JSON.stringify({
          model: "claude-opus-5",
          tokensIn: 20,
          cost: 0.05,
        }),
      },
    ]);
    f.json(task + "api_conversation_history.json", [
      { timestamp: dt, role: "user", content: "same prompt" },
    ]);
  }
  f.json(".config/Code/User/workspaceStorage/proj/chatSessions/a.json", {
    creationDate: ts,
    requests: [{ message: { text: "why" } }],
  });
  f.rows(".pi/agent/sessions/p.jsonl", {
    timestamp: dt,
    message: { role: "user", content: [{ type: "text", text: "go" }] },
  });
  f.rows(".codeium/windsurf/conversations/session.jsonl", {
    timestamp: dt,
    role: "user",
    content: "ok",
  });
  f.db(
    ".local/share/zed/threads/threads.db",
    `CREATE TABLE threads(id,created_at,updated_at);INSERT INTO threads VALUES('z','${dt}','${dt}');`,
  );
  f.db(
    ".cursor/ai-tracking/ai-code-tracking.db",
    `CREATE TABLE scored_commits(commitDate,composerLinesAdded,tabLinesAdded,humanLinesAdded,v2AiPercentage);INSERT INTO scored_commits VALUES('${dt}',8,1,1,90);`,
  );
  f.rows(".codex/history.jsonl", { ts, text: "continue", session_id: "child" });
  f.db(
    ".codex/state_1.sqlite",
    `CREATE TABLE threads(id,created_at,tokens_used);INSERT INTO threads VALUES('child',${ts},10);CREATE TABLE thread_spawn_edges(child_thread_id);INSERT INTO thread_spawn_edges VALUES('child');`,
  );
  f.db(
    ".t3/userdata/statev2.sqlite",
    `CREATE TABLE orchestration_v2_projection_subagents(created_at,provider_session_id);INSERT INTO orchestration_v2_projection_subagents VALUES('${dt}','child'),('${dt}','distinct');CREATE TABLE orchestration_v2_projection_context_transfers(created_at);INSERT INTO orchestration_v2_projection_context_transfers VALUES('${dt}');`,
  );
  f.json(".gemini/tmp/proj/chats/a.json", {
    sessionId: "g",
    messages: [
      { type: "user", timestamp: dt, content: "yes" },
      {
        type: "gemini",
        timestamp: dt,
        model: "gemini-4-neon",
        tokens: { input: 15, cached: 5, output: 4, thoughts: 1 },
      },
    ],
  });
  f.put("Projects/repo/.git/HEAD", "ref: refs/heads/main\n");
  f.put(
    "Projects/repo/.aider.chat.history.md",
    "# aider chat started at 2026-06-11 09:00:00\n#### do it\n",
  );
  f.put(
    ".local/share/fish/fish_history",
    `- cmd: git status\n  when: ${ts / 1000}\n`,
  );
  f.put(
    ".local/share/powershell/PSReadLine/ConsoleHost_history.txt",
    "codex\n",
  );
  const r = await f.scan();
  assert.equal(r.volume.totalPrompts, 9);
  assert.equal(r.volume.totalTokens, 90);
  assert.equal(r.firepower.aiCodeTracking?.aiSharePct, 90);
  assert.equal(r.firepower.subagentsSpawned, 2);
  assert.match(
    r.sources.find((s) => s.id === "t3-code")!.detail!,
    /1 linked subagents · 1 context transfers/,
  );
  assert.equal(r.terminal.totalCommands, 2);
  assert.ok(Math.abs(r.spend.loggedDirectUsd - 0.15) < 1e-10);
  for (const id of [
    "cline",
    "roo-code",
    "kilo-code",
    "copilot",
    "pi",
    "windsurf",
    "zed",
    "aider",
    "gemini-cli",
  ])
    assert.ok(r.sources.find((s) => s.id === id)?.found, id);
});
test("streak, monthly growth and sessions spanning two months", async (t) => {
  const f = fixture(t);
  const prompt = (dt: string) => ({
    timestamp: dt,
    display: "fix",
    sessionId: "same",
  });
  f.rows(
    ".claude/history.jsonl",
    prompt("2026-01-31T12:00:00-08:00"),
    prompt("2026-02-01T12:00:00-08:00"),
    prompt("2026-02-02T12:00:00-08:00"),
  );
  const r = await f.scan();
  assert.equal(r.time.longestStreakDays, 3);
  assert.equal(r.time.growthMultiple, 2);
  assert.equal(r.style.longestSessionMessages, 3);
  assert.ok(Math.abs(r.time.weekendPct - 200 / 3) < 1e-8);
});
test("CLI renders local HTML through the renderer boundary", async (t) => {
  const f = fixture(t),
    dir = join(f.homeDir, "out");
  const stdout = execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "src/cli.ts",
      "--demo-everyday",
      "--no-open",
      "--no-interactive",
      "--out",
      dir,
    ],
    { env: f.env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  assert.equal(stdout, "");
  const { readdirSync, readFileSync } = await import("node:fs");
  const html = readdirSync(dir).find((name) => name.endsWith(".html"));
  assert.ok(html);
  assert.match(readFileSync(join(dir, html), "utf8"), /<!doctype html>/i);
});
test("system SQLite fallback and unavailable-reader diagnostic", (t) => {
  const f = fixture(t),
    db = f.db(
      "quoted #1.db",
      "CREATE TABLE fixture(n); INSERT INTO fixture VALUES(7)",
    );
  const script =
    "import { query } from './src/sqlite.ts';const notes=[];const rows=await query(process.argv[1],'SELECT n FROM fixture',s=>notes.push(s));console.log(JSON.stringify({rows,notes}));";
  const read = (path: string) =>
    JSON.parse(
      execFileSync(
        process.execPath,
        [
          "--no-experimental-sqlite",
          "--import",
          "tsx",
          "--input-type=module",
          "-e",
          script,
          db,
        ],
        {
          env: { ...f.env, PATH: path },
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
        },
      ),
    );
  const onlyUnavailable = read(f.homeDir);
  assert.equal(onlyUnavailable.rows, null);
  assert.equal(onlyUnavailable.notes.length, 1);
  try {
    execFileSync("sqlite3", ["-version"], { stdio: "ignore" });
  } catch {
    return;
  }
  assert.deepEqual(read(process.env.PATH!).rows, [{ n: 7 }]);
});
