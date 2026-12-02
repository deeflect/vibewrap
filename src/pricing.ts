import type { ModelStat, SpendSummary } from "./schema.js";
import { total, type Usage } from "./scanners/common.js";
import { compact, money, spendLine } from "./comparisons.js";
// USD per million text tokens. Standard short-context rate, shortest cache retention.
// Snapshot: 2026-12-01. Unknown model IDs and undifferentiated totals remain unpriced.
type Rate = [input: number, output: number, read: number, write: number];
const rates = new Map<string, Rate>();
function register(
  ids: string,
  input: number,
  output: number,
  read: number,
  write = input,
) {
  for (const id of ids.split(" ")) rates.set(id, [input, output, read, write]);
}
// https://platform.claude.com/docs/en/about-claude/pricing
register(
  "claude-opus-4-5 claude-opus-4-6 claude-opus-4-7 claude-opus-4-8 claude-opus-5",
  5,
  25,
  0.5,
  6.25,
);
register("claude-opus-5-5", 4, 20, 0.2, 5);
register("claude-fable-5", 10, 50, 1, 12.5);
register("claude-fable-5-1", 10, 50, 0.25, 12.5);
register("claude-fable-5-2", 8, 40, 0.2, 10);
register(
  "claude-sonnet-4-5 claude-sonnet-4-6 claude-sonnet-5",
  3,
  15,
  0.3,
  3.75,
);
register("claude-sonnet-5-5", 2, 10, 0.1, 2.5);
register("claude-haiku-4-5", 1, 5, 0.1, 1.25);
register("claude-haiku-5-5", 0.1, 0.5, 0.01, 0.125);
// https://developers.openai.com/api/docs/pricing
register("gpt-6.2-astra", 8, 40, 0.4, 10);
register("gpt-6-sol", 2, 10, 0.2, 2.5);
register("gpt-6-astra", 10, 50, 1, 12.5);
register("gpt-6.2-sol gpt-6.1-sol", 2, 10, 0.1, 2.5);
register("gpt-6.1-terra", 1, 5, 0.05, 1.25);
register("gpt-6-luna", 0.1, 0.5, 0.01, 0.125);
register("gpt-5 gpt-5-codex gpt-5.1 gpt-5.1-codex", 1.25, 10, 0.125);
register("gpt-5.2 gpt-5.2-codex gpt-5.3-codex", 1.75, 14, 0.175);
register("gpt-4.1 o3", 2, 8, 0.5);
register("o4-mini", 1.1, 4.4, 0.275);
// https://ai.google.dev/gemini-api/docs/pricing
register("gemini-4-carbon gemini-4-argon", 4, 20, 0.2);
register("gemini-4-neon", 3, 15, 0.15);
register("gemini-4-hydrogen", 1.5, 7.5, 0.075);
register("gemini-3.8-flash", 0.75, 3.75, 0.075);
register("gemini-2.5-pro", 1.25, 10, 0.125);
register("gemini-2.5-flash", 0.3, 2.5, 0.03);
// https://api-docs.deepseek.com/quick_start/pricing (off-peak reference rate)
register(
  "deepseek-flash deepseek-v4.1-flash deepseek-v4-flash",
  0.15,
  0.6,
  0.003,
);
register("deepseek-v4-pro", 0.66, 1.98, 0.022);
// https://docs.z.ai/guides/overview/pricing
register("glm-5.3-flash", 0.15, 0.5, 0.03);
register("glm-5.3 glm-5.2 glm-5.1", 1.4, 4.4, 0.26);
register("glm-5", 1, 3.2, 0.2);
// https://docs.x.ai/developers/models/grok-4.7
register("grok-4.7", 2, 6, 0.5);
// https://www.alibabacloud.com/help/en/model-studio/model-pricing (international, implicit cache)
register("qwen3-max", 1.2, 6, 0.24, 1.5);
// https://platform.moonshot.ai/docs/pricing/chat
register("kimi-k2.5", 0.6, 3, 0.1);
function canonical(model: string) {
  const name = model.replace(
    /-(?:latest|high|medium|low|xhigh|\d{8}|\d{4}-\d{2}-\d{2})$/,
    "",
  );
  return name.startsWith("claude-")
    ? name.replace(/(\d)\.(\d)/g, "$1-$2")
    : name;
}
function identity(id: string) {
  const family = id.split("-")[0],
    providers: Record<string, string> = {
      claude: "Anthropic",
      gpt: "OpenAI",
      o3: "OpenAI",
      o4: "OpenAI",
      gemini: "Google",
      grok: "xAI",
      glm: "Z.ai",
      deepseek: "DeepSeek",
      qwen: "Alibaba",
      qwen3: "Alibaba",
      kimi: "Moonshot",
    };
  const name = id
    .replace(/^(claude-\w+)-(\d)-(\d)$/, "$1-$2.$3")
    .split("-")
    .map((s) =>
      /^(gpt|glm)$/.test(s)
        ? s.toUpperCase()
        : s[0]?.toUpperCase() + s.slice(1),
    )
    .join(" ");
  return { name, provider: providers[family] ?? "Unknown" };
}
export function price(usage: Usage[], months: number, monthly?: number) {
  const models = new Map<string, ModelStat>();
  let usd = 0,
    logged = 0,
    saved = 0,
    unpriced = 0,
    all = 0;
  for (const u of usage) {
    const id = canonical(u.model),
      rate = rates.get(id),
      tokens = total(u);
    all += tokens;
    const value =
      u.direct ??
      (rate
        ? (u.input * rate[0] +
            u.output * rate[1] +
            u.read * rate[2] +
            u.write * rate[3]) /
          1e6
        : 0);
    logged += u.direct ?? 0;
    usd += value;
    if (rate)
      saved +=
        (u.read * (rate[0] - rate[2]) - u.write * (rate[3] - rate[0])) / 1e6;
    if (u.direct == null) unpriced += rate ? u.unknown : tokens;
    if (id === "unknown") continue;
    const m = models.get(id) ?? {
      ...identity(id),
      rawId: id,
      tokens: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      estimatedApiUsd: 0,
      sharePct: 0,
    };
    m.tokens += tokens;
    m.inputTokens += u.input;
    m.outputTokens += u.output;
    m.cacheReadTokens += u.read;
    m.cacheWriteTokens += u.write;
    m.estimatedApiUsd += value;
    models.set(id, m);
  }
  const topModels = [...models.values()].sort((a, b) => b.tokens - a.tokens);
  for (const m of topModels) m.sharePct = all ? (100 * m.tokens) / all : 0;
  const richest = topModels.reduce<ModelStat | undefined>(
    (a, b) => (!a || a.estimatedApiUsd < b.estimatedApiUsd ? b : a),
    undefined,
  );
  const spend: SpendSummary = {
    hasTokenData: all > 0,
    estimatedApiUsd: usd,
    cacheSavingsUsd: Math.max(0, saved),
    loggedDirectUsd: logged,
    disclaimer:
      "Estimated API list value · Dec 2026 standard short-context rates" +
      (logged ? " · includes recorded costs" : "") +
      (unpriced ? " · " + compact(unpriced) + " unpriced tokens" : ""),
    comparison: {
      headline:
        usd || !unpriced
          ? spendLine(usd)
          : "Token totals recorded. Price unavailable.",
    },
  };
  if (richest && richest.estimatedApiUsd > 0)
    spend.topCostModel = {
      name: richest.name,
      usd: richest.estimatedApiUsd,
      sharePct: (100 * richest.estimatedApiUsd) / usd,
    };
  if (saved > 0)
    spend.cacheLine = "Prompt caching saved about " + money(saved) + ".";
  if (monthly !== undefined) {
    spend.userMonthlySpendUsd = monthly;
    if (monthly > 0 && months > 0 && usd > 0)
      spend.estimatedRoiMultiple = usd / (monthly * months);
  }
  return { spend, topModels };
}
