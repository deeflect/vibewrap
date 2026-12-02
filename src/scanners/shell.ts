import { join } from "node:path";
import { Options, Source, appData, bump, lines, stamp } from "./common.js";
const agents = new Set(
  "claude codex agy cursor opencode aider cline copilot gemini pi".split(" "),
);
const safe = new Set([
  ...agents,
  ..."git sudo cd ls pwd cat rg grep find mkdir mv rm cp touch npm npx pnpm yarn bun node python python3 cargo go gh docker code brew echo ssh curl make just vim nvim clear exit".split(
    " ",
  ),
]);
export async function shell(o: Options) {
  const s = new Source(o, "shell", "Shell history");
  const add = (cmd: string, t: number) => {
    if (Number.isFinite(t) && !s.valid(t)) return;
    const parts = cmd.trim().split(/\s+/);
    if (!parts[0]) return;
    const word = parts[0]
      .split(/[\\/]/)
      .pop()!
      .replace(/\.exe$/i, "")
      .toLowerCase();
    bump(s.commands, safe.has(word) ? word : "other");
    s.found = true;
    if (Number.isFinite(t)) s.event(t);
    else s.note("includes undated commands");
    if (agents.has(word)) s.launches++;
    if (word === "git") {
      s.gitCommands++;
      if (
        parts.includes("push") &&
        parts.some((x) => /^(-f|--force(?:-with-lease)?)(?:=|$)/.test(x))
      )
        s.force++;
    }
    if (word === "sudo") s.sudo++;
  };
  let bashTime = NaN;
  await lines(join(o.homeDir, ".bash_history"), (line) => {
    if (/^#\d{9,}$/.test(line)) {
      bashTime = stamp(+line.slice(1));
      return;
    }
    add(line, bashTime);
    bashTime = NaN;
  });
  await lines(join(o.homeDir, ".zsh_history"), (line) => {
    const m = /^: (\d+):\d+;(.*)/.exec(line);
    add(m ? m[2] : line, m ? stamp(+m[1]) : NaN);
  });
  let fish = "";
  await lines(
    join(
      o.env.XDG_DATA_HOME || join(o.homeDir, ".local/share"),
      "fish/fish_history",
    ),
    (line) => {
      if (line.startsWith("- cmd: ")) {
        if (fish) add(fish, NaN);
        fish = line.slice(7);
      }
      if (fish && /^\s+when: \d+/.test(line)) {
        add(fish, stamp(Number(line.split(":")[1])));
        fish = "";
      }
    },
  );
  if (fish) add(fish, NaN);
  const paths = new Set([
    join(
      appData(o),
      "Microsoft/Windows/PowerShell/PSReadLine/ConsoleHost_history.txt",
    ),
    join(
      o.homeDir,
      ".local/share/powershell/PSReadLine/ConsoleHost_history.txt",
    ),
  ]);
  for (const f of paths) await lines(f, (line) => add(line, NaN));
  return s;
}
