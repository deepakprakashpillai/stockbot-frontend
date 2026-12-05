import type {
  ExecutionStatus,
  OptionIndex,
  OptionModel,
  Setup,
  TrialSummary,
} from "@/api/expandedPaper";

export const MODELS: { value: OptionModel; label: string }[] = [
  { value: "MODEL2", label: "Model 2" },
  { value: "MODEL4", label: "Model 4" },
  { value: "MODEL5", label: "Model 5" },
  { value: "MODEL6", label: "Model 6" },
  { value: "MONTHLY_HEDGE", label: "Monthly hedge" },
];
export const INDICES: { value: OptionIndex; label: string }[] = [
  { value: "NIFTY", label: "Nifty" },
  { value: "SENSEX", label: "Sensex" },
  { value: "BANKNIFTY", label: "Bank Nifty" },
];

export const modelLabel = (model: string) =>
  MODELS.find((m) => m.value === model)?.label ?? humanize(model);
export const indexLabel = (index: string) =>
  INDICES.find((i) => i.value === index)?.label ?? humanize(index);

export function humanize(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  const text = String(value).replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const IST = "Asia/Kolkata";
export function formatTime(value: string | null | undefined): string {
  if (!value || Number.isNaN(Date.parse(value))) return "Not available";
  return `${new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: IST,
  }).format(new Date(value))} IST`;
}
export function todayIst(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(now);
}

/** Monetary values are decimal strings; format without binary floats. */
export function formatMoney(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "")
    return "Unavailable";
  const text = String(value).trim();
  const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) return text;
  const [, sign, whole, fraction = ""] = match;
  let grouped: string;
  if (whole.length > 3) {
    const tail = whole.slice(-3);
    const head = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${head},${tail}`;
  } else grouped = whole;
  const fixed = (fraction + "00").slice(0, Math.max(2, fraction.length));
  const negative = sign === "-" && /[1-9]/.test(whole + fraction);
  return `${negative ? "−" : sign === "+" ? "+" : ""}₹${grouped}.${fixed}`;
}
export function moneyTone(value: string | null | undefined): string {
  if (!value) return "";
  if (value.startsWith("-") && /[1-9]/.test(value)) return "text-rose-600";
  return /[1-9]/.test(value) ? "text-emerald-600" : "";
}

export type Provenance = "SYNTHETIC" | "REAL_FEED";
export function provenanceOf(trial: Pick<TrialSummary, "fixture_only">) {
  const kind: Provenance = trial.fixture_only ? "SYNTHETIC" : "REAL_FEED";
  return kind;
}
export const PROVENANCE_TEXT: Record<
  Provenance,
  { label: string; detail: string; className: string }
> = {
  SYNTHETIC: {
    label: "Synthetic fixture",
    detail: "Built from controlled fixture data, not market prices.",
    className: "border-violet-500/50 bg-violet-500/10 text-violet-700",
  },
  REAL_FEED: {
    label: "Real-feed paper",
    detail: "Pretend money on the scoped live market feed. Not counted.",
    className: "border-sky-500/50 bg-sky-500/10 text-sky-700",
  },
};

export type Tone = "neutral" | "info" | "good" | "warn" | "bad";
export const TONE_CLASS: Record<Tone, string> = {
  neutral: "border-border bg-muted/40 text-foreground",
  info: "border-sky-500/50 bg-sky-500/10 text-sky-800",
  good: "border-emerald-500/50 bg-emerald-500/10 text-emerald-800",
  warn: "border-amber-500/60 bg-amber-500/10 text-amber-900",
  bad: "border-rose-500/60 bg-rose-500/10 text-rose-800",
};

export const OUTCOMES: Record<
  ExecutionStatus,
  { label: string; tone: Tone; explain: string }
> = {
  WAITING: {
    label: "Waiting",
    tone: "neutral",
    explain: "No entry yet. The strategy is waiting for its scheduled entry.",
  },
  ENTRY_PENDING: {
    label: "Entry pending",
    tone: "info",
    explain: "An entry basket is requested and not yet filled.",
  },
  OPEN: {
    label: "Open",
    tone: "good",
    explain: "A simulated position is held.",
  },
  EXIT_PENDING: {
    label: "Exit pending",
    tone: "warn",
    explain: "An exit is requested. The position is still held until it fills.",
  },
  AWAITING_SETTLEMENT: {
    label: "Awaiting settlement",
    tone: "warn",
    explain:
      "Held to expiry. Profit is realized when official settlement is applied, which may be after expiry.",
  },
  UNRESOLVED: {
    label: "Unresolved",
    tone: "bad",
    explain:
      "The outcome could not be determined automatically. It needs operator review and blocks another entry in this scope.",
  },
  SKIPPED: {
    label: "Skipped",
    tone: "neutral",
    explain:
      "The strategy chose not to trade this cycle. This is a normal outcome, not an application fault.",
  },
  CLOSED: {
    label: "Closed",
    tone: "neutral",
    explain: "The position is closed and realized.",
  },
};

const REASONS: Record<string, string> = {
  SKIP_DATA: "Skipped: required market data was missing.",
  SKIP_STRIKE: "Skipped: no suitable strike was found.",
  SKIP_FLAT: "Skipped: the market was flat, so no trade was taken.",
  SKIP_LEGS: "Skipped: the required option legs were not available.",
  SKIP_SESSION: "Skipped: today is not a normal trading session.",
  HOLD_TO_SETTLEMENT: "Holding the position until official settlement.",
  WAITING_FOR_ENTRY_INPUTS: "Waiting for the inputs needed to enter.",
  WAITING_FOR_VERIFIED_OPENING_REFERENCE:
    "Waiting for a verified opening reference price.",
  SIGNAL_FINALIZED: "The signal for this cycle is final.",
  MODEL4_STOP_LATCHED: "Model 4 stop was triggered and is latched.",
  MODEL5_ENTRY_SELECTED: "Model 5 selected an entry.",
  MODEL6_ENTRY_SELECTED: "Model 6 selected an entry.",
  MODEL6_ENTRY_SELECTED_SUBSTITUTED:
    "Model 6 selected an entry using a substituted wing.",
  MODEL4_CONTROLLED_ENTRY_SELECTED: "Model 4 selected a controlled entry.",
  AMBIGUOUS_SHORT_STRIKE_TIE:
    "Skipped: two strikes tied for the short leg, so none was chosen.",
  MISSING_OR_AMBIGUOUS_SHORT_CONTRACT:
    "Skipped: the short contract was missing or ambiguous.",
  INVALID_PROTECTIVE_STRUCTURE:
    "Skipped: the protective legs did not form a valid structure.",
  D03_MISSING_WING_SUBSTITUTION:
    "A missing wing was substituted (partner decision D03).",
  BLOCK_PENDING_D03: "Blocked: waiting on partner decision D03.",
  D01_D04_MODEL4_REAL_FEED_POLICY_UNRESOLVED:
    "Blocked: Model 4 real-feed policy needs partner decisions D01 and D04.",
  AWAITING_OFFICIAL_SETTLEMENT: "Waiting for official settlement.",
  UNRESOLVED_SETTLEMENT: "Settlement could not be resolved automatically.",
  FIXTURE_ONLY: "This result comes from fixture data.",
};
export function reasonText(code: string): string {
  return REASONS[code] ?? humanize(code);
}
export const reasonsText = (codes: string[] | undefined) =>
  codes?.length ? codes.map(reasonText).join(" ") : "No reason recorded.";

export const FEED_TEXT: Record<
  string,
  { label: string; tone: Tone; detail: string }
> = {
  WAITING: { label: "Waiting", tone: "neutral", detail: "No update yet." },
  UNKNOWN_SCOPE: {
    label: "Unknown scope",
    tone: "warn",
    detail: "The feed scope could not be determined.",
  },
  RECEIVING: {
    label: "Receiving",
    tone: "good",
    detail: "Updates are arriving. This is not approval to trade.",
  },
  STALE: {
    label: "Stale",
    tone: "warn",
    detail: "No recent update inside the freshness window.",
  },
  INTERRUPTED: {
    label: "Interrupted",
    tone: "bad",
    detail: "The connection dropped.",
  },
  RECOVERING: { label: "Recovering", tone: "warn", detail: "Reconnecting." },
  ENDED: { label: "Ended", tone: "neutral", detail: "The feed has ended." },
  CLOCK_INVALID: {
    label: "Clock invalid",
    tone: "bad",
    detail: "The server clock could not be trusted.",
  },
};

/**
 * A setup is available only when the backend registers it, supports starting
 * it and has no open partner decisions. Anything else is shown as blocked.
 */
export function setupBlockers(setup: Setup): string[] {
  const reasons: string[] = [];
  if (!setup.adapter_registered)
    reasons.push("Not implemented as a registered runtime for this index");
  else if (!setup.public_start_supported)
    reasons.push("The backend does not support starting this setup");
  if (setup.pending_decisions.length)
    reasons.push(
      `Waiting on partner decision ${setup.pending_decisions.join(", ")}`,
    );
  if (setup.adapter_registered && !setup.configurations.length)
    reasons.push("No configurations are offered");
  return reasons;
}
export const isAvailable = (setup: Setup) => setupBlockers(setup).length === 0;

export type LifecycleAction = "START" | "PAUSE" | "RESUME" | "STOP" | "FLATTEN";
export function allowedActions(state: string): LifecycleAction[] {
  switch (state) {
    case "CREATED":
      return ["START"];
    case "STARTING":
    case "WARMING":
    case "RUNNING":
      return ["PAUSE", "FLATTEN", "STOP"];
    case "PAUSED":
      return ["RESUME", "FLATTEN", "STOP"];
    default:
      return [];
  }
}

export function sessionLabel(trial: TrialSummary): string {
  const { scope } = trial;
  return [
    `${modelLabel(scope.model)} ${scope.configuration}`,
    indexLabel(scope.index),
    scope.expiry,
    humanize(trial.state),
    trial.fixture_only ? "SYNTHETIC" : "",
    scope.shadow ? "SHADOW" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** Sessions that can be compared together share one index and provenance class. */
export function comparableWith(anchor: TrialSummary, other: TrialSummary) {
  return (
    anchor.scope.index === other.scope.index &&
    provenanceOf(anchor) === provenanceOf(other)
  );
}
