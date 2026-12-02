import { join, basename, dirname } from "node:path";
import {
  Options,
  Source,
  files,
  json,
  jsonl,
  content,
  stamp,
  n,
} from "./common.js";
export async function antigravity(o: Options) {
  const ag = new Source(o, "antigravity", "Antigravity"),
    gem = new Source(o, "gemini-cli", "Gemini CLI");
  const seen = new Set<string>();
  for (const root of [
    join(o.homeDir, ".gemini"),
    join(o.homeDir, ".t3/userdata/providers/antigravity"),
  ]) {
    for (const f of files(root, /^transcript\.jsonl$/)) {
      const uuid = f
        .split(/[\\/]/)
        .find((p) =>
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            p,
          ),
        );
      const fallback = uuid ?? f;
      let skip = false,
        checked = false;
      await jsonl(f, (r) => {
        const id = String(r.conversation_id ?? r.session_id ?? fallback);
        if (!checked) {
          skip = seen.has(id);
          seen.add(id);
          checked = true;
        }
        if (skip) return;
        const t = stamp(r.created_at ?? r.timestamp ?? r.createdAt);
        if (!ag.valid(t)) return;
        const m = r.message ?? r,
          u = r.usage ?? r.token_usage ?? m.usage ?? r;
        if ((r.type ?? r.role) === "USER_INPUT" || m.role === "user")
          ag.prompt(
            t,
            id,
            content(m.content ?? r.user_input ?? r.text ?? m),
            r.cwd,
          );
        else {
          ag.message(t, id);
          ag.event(t, r.cwd);
        }
        if (u.input_tokens != null || u.output_tokens != null)
          ag.add(t, r.model ?? m.model, u);
        ag.tools += Array.isArray(r.tool_calls)
          ? r.tool_calls.length
          : n(r.tool_calls);
      });
    }
  }
  for (const f of files(join(o.homeDir, ".gemini/tmp"), /\.json$/)) {
    if (basename(dirname(f)) !== "chats") continue;
    const data = json(f);
    if (!Array.isArray(data?.messages)) continue;
    const id = String(data.sessionId ?? f);
    if (seen.has(id)) continue;
    seen.add(id);
    for (const r of data.messages) {
      const t = stamp(r.timestamp ?? r.created_at);
      if (!gem.valid(t)) continue;
      if (r.type === "user") gem.prompt(t, id, content(r.content));
      else {
        gem.message(t, id);
        gem.event(t);
        const u = r.tokens;
        if (u)
          gem.add(t, r.model, {
            input: Math.max(0, n(u.input) - n(u.cached)),
            read: u.cached,
            output: u.output,
            reasoning: u.thoughts,
          });
        gem.tools += Array.isArray(r.toolCalls) ? r.toolCalls.length : 0;
      }
    }
  }
  return [ag, gem];
}
