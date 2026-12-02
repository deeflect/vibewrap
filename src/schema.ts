/**
 * Shared contract between the local data/CLI engine (Codex)
 * and the Direction B interactive story + PNG/video renderer (Opus 5.5).
 *
 * PRIVACY RULE: Never put raw user prompt bodies, file paths with secrets,
 * or credentials in WrappedReport. Aggregate counts, matched single vibe
 * words, and repo basenames only.
 */

export type ToolId =
  | "claude-code"
  | "codex"
  | "cursor"
  | "opencode"
  | "antigravity"
  | "gemini-cli"
  | "t3-code"
  | "cline"
  | "roo-code"
  | "kilo-code"
  | "copilot"
  | "windsurf"
  | "aider"
  | "zed"
  | "pi"
  | "shell"
  | "git";

export interface DetectedSource {
  id: ToolId;
  label: string;
  found: boolean;
  sessions: number;
  prompts: number;
  tokens: number;
  /** Short honest note shown in CLI / diagnostics (e.g., "stats-cache + history", "deduped 42 T3 sessions") */
  detail?: string;
}

export interface ModelStat {
  /** Normalized display name, e.g. "Claude Opus 5.5", "GPT-6.2 Codex", "Gemini 4 Neon" */
  name: string;
  rawId: string;
  provider: string;
  tokens: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  estimatedApiUsd: number;
  /** Share of total tokens (0..100) */
  sharePct: number;
  sessions?: number;
}

export interface MonthlyPoint {
  /** "2026-01" .. "2026-12" */
  month: string;
  /** "Jan" .. "Dec" */
  label: string;
  prompts: number;
  hours: number;
  tokens: number;
  commits: number;
}

export interface PeakDay {
  /** "2026-11-14" */
  date: string;
  /** "Nov 14" */
  label: string;
  prompts: number;
  hours: number;
  topProject?: string;
}

export interface WordCount {
  word: string;
  count: number;
}

export interface ProjectStat {
  /** Basename only (or anonymized "Project A" when --redact-projects is used) */
  name: string;
  prompts: number;
  commits: number;
  hours: number;
  sharePct: number;
}

export interface ComparisonLine {
  /** Short punchy zero-slop comparison headline (dee-write style, <= 12 words) */
  headline: string;
  /** Optional single crisp secondary fact */
  sub?: string;
  /** Numeric anchor for visual bar/illustration scaling (optional) */
  metricLabel?: string;
}

export interface SpendSummary {
  hasTokenData: boolean;
  /** Honest API-equivalent value calculated offline from 2026 list rates + exact logged cost */
  estimatedApiUsd: number;
  /** Estimated dollars saved via prompt caching */
  cacheSavingsUsd: number;
  /** Exact logged cost from tools that record USD directly (e.g. OpenCode, Cline) */
  loggedDirectUsd: number;
  /** Only populated if user explicitly entered monthly sub spend in CLI / --monthly-spend */
  userMonthlySpendUsd?: number;
  /** Only populated if userMonthlySpendUsd > 0: estimatedApiUsd / (userMonthlySpendUsd * activeMonths) */
  estimatedRoiMultiple?: number;
  /** Honest short basis label, e.g. "Estimated API list value · computed offline" */
  disclaimer: string;
  /** Top cost-driving model */
  topCostModel?: { name: string; usd: number; sharePct: number };
  /** What-it-buys comparison */
  comparison: ComparisonLine;
  /** Cache savings punchline */
  cacheLine?: string;
}

export interface RageSummary {
  /** "prompts" when analyzed from local prompt text, "git" when fallen back to git commit messages, "none" if unavailable */
  mode: "prompts" | "git" | "none";
  swears: number;
  politeness: number;
  /** swears / max(politeness, 1) */
  curseToPleaseRatio: number;
  /** "feral" | "spicy" | "polite" | "stoic" */
  toneBucket: "feral" | "spicy" | "polite" | "stoic";
  nameCallsTotal: number;
  topNameCalls: WordCount[];
  topSwears: WordCount[];
  topPolite: WordCount[];
  /** Fat-finger rage typos like "fuckign", "shti", "wtff", "borken" */
  typoRage: WordCount[];
  allCapsCount: number;
  /** Git fallback counts when mode === "git" */
  gitRoast?: {
    fixCommits: number;
    wipCommits: number;
    revertCommits: number;
    panicCommits: number;
    topCommitWords: WordCount[];
  };
  headline: string;
  subline?: string;
  typoLine?: string;
}

export interface StyleSummary {
  available: boolean;
  oneWordPrompts: number;
  topOneWords: WordCount[];
  rubberStampCount: number;
  rubberStampPct: number;
  longestSessionMessages: number;
  longestSessionHours?: number;
  longestSessionDate?: string;
  avgPromptChars: number;
  headline: string;
  marathonLine?: string;
}

export interface FirepowerSummary {
  available: boolean;
  toolCalls: number;
  toolCallsPerActiveDay: number;
  subagentsSpawned: number;
  /** Cursor ai-code-tracking.db or similar when present */
  aiCodeTracking?: {
    scoredCommits: number;
    aiLinesAdded: number;
    humanLinesAdded: number;
    aiSharePct: number;
  };
  gitStats?: {
    commits: number;
    linesAdded: number;
    linesDeleted: number;
    reposTouched: number;
    topLanguages: WordCount[];
  };
  headline: string;
  subline?: string;
}

export interface TerminalSummary {
  available: boolean;
  totalCommands: number;
  topCommands: WordCount[];
  agentLaunchCount: number;
  gitCommandCount: number;
  sudoCount: number;
  forcePushCount: number;
  topProjects: ProjectStat[];
  headline: string;
  subline?: string;
}

export interface LeverageSummary {
  available: boolean;
  userChars: number;
  userWords: number;
  outputWordsEstimated: number;
  novelsTyped: number;
  /** outputWordsEstimated / max(userWords, 1) */
  leverageRatio: number;
  headline: string;
  subline?: string;
}

export type ArchetypeId =
  | "swearing-agent-wrangler"
  | "pre-dawn-shipper"
  | "manners-model-whisperer"
  | "one-word-commander"
  | "token-furnace"
  | "model-hopper"
  | "single-model-loyalist"
  | "streak-machine"
  | "weekend-commit-machine"
  | "endless-thread-hermit"
  | "tab-accept-philosopher"
  | "quiet-shipper";

export interface ArchetypeResult {
  id: ArchetypeId;
  title: string;
  /** Short dry 1-line diagnosis (dee-write style) */
  caption: string;
  /** 3 concise evidence pills / rows */
  traits: Array<{ label: string; value: string }>;
}

export type SlideId =
  | "opener"
  | "rhythm"
  | "spend"
  | "roster"
  | "rage"
  | "style"
  | "firepower"
  | "terminal"
  | "leverage"
  | "archetype"
  | "share";

export interface WrappedReport {
  schemaVersion: 1;
  year: number;
  generatedAt: string;
  timezone: string;
  /** User display handle (optional, e.g. git user.name or OS username, redacted if requested) */
  handle?: string;
  isDemo?: boolean;

  /** Ordered list of slides that have enough real signal to render */
  enabledSlides: SlideId[];

  sources: DetectedSource[];

  time: {
    activeHours: number;
    activeDays: number;
    longestStreakDays: number;
    weekendPct: number;
    /** Length 24, index 0..23 in user's local timezone */
    hourHistogram: number[];
    peakHour: number;
    peakHourLabel: string;
    chronotype: string;
    monthly: MonthlyPoint[];
    growthMultiple?: number;
    peakDay?: PeakDay;
    comparison: ComparisonLine;
    streakLine: string;
  };

  volume: {
    totalPrompts: number;
    totalSessions: number;
    totalTokens: number;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens: number;
    cacheWriteTokens: number;
    wikipediaCopies: number;
    novelsEquivalent: number;
    paperStackKm: number;
    readingYears: number;
    comparison: ComparisonLine;
  };

  spend: SpendSummary;

  roster: {
    available: boolean;
    totalToolsUsed: number;
    totalModelsUsed: number;
    topModels: ModelStat[];
    toolBreakdown: Array<{ id: ToolId; label: string; sharePct: number; count: number }>;
    /** Model evolution from early year to late year when detectable */
    evolution?: { earlyModel: string; lateModel: string; line: string };
    headline: string;
  };

  rage: RageSummary;
  style: StyleSummary;
  firepower: FirepowerSummary;
  terminal: TerminalSummary;
  leverage: LeverageSummary;
  archetype: ArchetypeResult;

  /** Pre-selected 4 hero tiles + 1 punchline for the 16:9 / 9:16 viral share card */
  shareCard: {
    stats: Array<{ label: string; value: string }>;
    headline: string;
    rosterLine: string;
    footerTag: string;
  };
}
