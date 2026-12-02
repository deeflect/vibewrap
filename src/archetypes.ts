import type { ArchetypeId, ArchetypeResult, WrappedReport } from "./schema.js";
import { fmt } from "./comparisons.js";
type Signals = Pick<
  WrappedReport,
  "time" | "volume" | "roster" | "rage" | "style" | "firepower"
>;
export function archetype({
  time,
  volume,
  roster,
  rage,
  style,
  firepower,
}: Signals): ArchetypeResult {
  const choices: [boolean, ArchetypeId, string, string][] = [
    [
      rage.swears >= 3 &&
        rage.curseToPleaseRatio >= 3 &&
        roster.totalToolsUsed >= 2,
      "swearing-agent-wrangler",
      "Swearing Agent Wrangler",
      "Several agents. One vocabulary.",
    ],
    [
      rage.politeness >= 3 && rage.politeness > 3 * rage.swears,
      "manners-model-whisperer",
      "Manners Model Whisperer",
      "Even the terminal gets a thank-you.",
    ],
    [
      style.oneWordPrompts >= 3 &&
        style.oneWordPrompts >= volume.totalPrompts * 0.35,
      "one-word-commander",
      "One-Word Commander",
      "Management fits in one word.",
    ],
    [
      style.longestSessionMessages > 500,
      "endless-thread-hermit",
      "Endless Thread Hermit",
      "The thread kept going.",
    ],
    [
      volume.totalTokens >= 1e9,
      "token-furnace",
      "Token Furnace",
      "The meter needed another digit.",
    ],
    [
      roster.totalModelsUsed >= 4,
      "model-hopper",
      "Model Hopper",
      "Every model got an audition.",
    ],
    [
      time.hourHistogram.some(Boolean) && time.peakHour < 6,
      "pre-dawn-shipper",
      "Pre-Dawn Shipper",
      "The busiest hour came before breakfast.",
    ],
    [
      time.weekendPct > 35 && !!firepower.gitStats,
      "weekend-commit-machine",
      "Weekend Commit Machine",
      "Saturday had a commit log.",
    ],
    [
      time.longestStreakDays >= 30,
      "streak-machine",
      "Streak Machine",
      "The calendar ran out of gaps.",
    ],
    [
      (firepower.aiCodeTracking?.aiSharePct ?? 0) >= 85,
      "tab-accept-philosopher",
      "Tab-Accept Philosopher",
      "The diff came mostly from autocomplete.",
    ],
    [
      (roster.topModels[0]?.sharePct ?? 0) > 85,
      "single-model-loyalist",
      "Single-Model Loyalist",
      "One model kept the job.",
    ],
    [
      true,
      "quiet-shipper",
      "Quiet Shipper",
      "The activity log kept the receipt.",
    ],
  ];
  const [, id, title, caption] = choices.find((c) => c[0])!;
  const traits = [
    { label: "Active days", value: fmt(time.activeDays) },
    { label: "Sessions", value: fmt(volume.totalSessions) },
    { label: "Commits", value: fmt(firepower.gitStats?.commits ?? 0) },
  ];
  if (rage.mode === "prompts")
    traits[2] = {
      label: rage.politeness > rage.swears ? "Polite words" : "Swears",
      value: fmt(Math.max(rage.swears, rage.politeness)),
    };
  return { id, title, caption, traits };
}
