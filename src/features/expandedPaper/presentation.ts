import type {
  Catalogue,
  ExecutionStatus,
  FinancialReport,
  OptionIndex,
  OptionModel,
  Setup,
  StatusPanel,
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
/**
 * "Model 6A" rather than "Model 6 6A": when the variant already starts with
 * the model number, the number is not repeated. Otherwise "Model 2 wing_200".
 */
export function variantLabel(model: string, configuration: string) {
  const label = modelLabel(model);
  const number = /(\d+)$/.exec(label)?.[1];
  return number && configuration.startsWith(number)
    ? `${label.slice(0, -number.length)}${configuration}`
    : `${label} ${configuration}`;
}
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
export function provenanceOf(trial: Pick<TrialSummary, "provenance">) {
  const kind: Provenance = trial.provenance;
  return kind;
}
export const PROVENANCE_TEXT: Record<
  Provenance,
  { label: string; detail: string; className: string }
> = {
  SYNTHETIC: {
    label: "Test data",
    detail: "Built from controlled test data, not market prices.",
    className: "border-violet-500/50 bg-violet-500/10 text-violet-700",
  },
  REAL_FEED: {
    label: "Live prices",
    detail:
      "Pretend money on live market prices. Not counted as an approved trial.",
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
      "The outcome could not be worked out automatically. A person needs to review it, and no new entry can start in this scope until then.",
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

/** Reason text comes from the backend catalogue; unknown codes show verbatim. */
export type ReasonLookup = (code: string) => string;
/** Codes that only record what would have happened; no trade was blocked. */
export const LOGGED_ONLY_CODES = [
  "WOULD_PAUSE_DAILY",
  "WOULD_PAUSE_MONTHLY",
  "WOULD_PAUSE_STREAK",
  "MAXLOSS_OVER",
];
export const LOGGED_ONLY_NOTE = "logged only — no trade was blocked";

export type ReasonNotice = { tone: Tone; note?: string };
/** Reasons worth the operator's attention (warnings and alerts). */
export const isAlertReason = (code: string) =>
  reasonNotice(code).tone !== "neutral";

/** How a reason code is shown. Unknown codes are plain and verbatim. */
export function reasonNotice(code: string): ReasonNotice {
  if (LOGGED_ONLY_CODES.includes(code))
    return { tone: "warn", note: LOGGED_ONLY_NOTE };
  if (code === "STOP_SHADOW_BIDASK")
    return { tone: "info", note: "measurement only — never an exit" };
  if (code === "LOSS_STREAK_RESUMED") return { tone: "info", note: "alert" };
  if (code === "STRIKE_SUB") return { tone: "info" };
  return { tone: "neutral" };
}

export const SCALED_PENDING_CODE =
  "SCALED_REAL_FEED_ADMISSION_PENDING_ACCESS_AND_DATA";
export const SCALED_PENDING_TEXT =
  "Not available yet: waiting for BSE access and data checks";
/** Preflight text: the scaled-index wait is not a partner decision. */
export const preflightText = (code: string, reason: ReasonLookup) =>
  code === SCALED_PENDING_CODE ? SCALED_PENDING_TEXT : reason(code);

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
/** "Your decisions: all answered (5 Dec 2026)", or what is still open. */
export function partnerDecisionsText(
  decisions: Catalogue["pending_decisions"] | undefined,
): string | null {
  if (!decisions) return null;
  const open = decisions.filter((d) => d.status !== "RESOLVED");
  if (open.length)
    return `Waiting on your decision: ${open.map((d) => `${d.id} (${d.title})`).join("; ")}`;
  const days = [
    ...new Set(decisions.map((d) => d.resolved_on).filter(Boolean)),
  ].sort();
  const last = days.at(-1);
  const when = last
    ? ` (${DAY_FORMAT.format(new Date(`${last}T00:00:00Z`))})`
    : "";
  return `Your decisions: all answered${when}`;
}

type OpenMargin = NonNullable<FinancialReport["open_margin"]>;
export const marginBasisLabel = (basis: string) =>
  basis === "ASSUMED" ? "estimated" : humanize(basis).toLowerCase();
export function openMarginSummary(margin: OpenMargin) {
  const bases = Object.keys(margin.by_basis);
  return {
    total: formatMoney(margin.total_margin),
    basis: bases.length ? bases.map(marginBasisLabel).join(", ") : "none",
    missing: margin.missing_margin_count,
    positions: margin.open_position_count,
  };
}

export const FEED_TEXT: Record<
  string,
  { label: string; tone: Tone; detail: string }
> = {
  WAITING: { label: "Waiting", tone: "neutral", detail: "No update yet." },
  UNKNOWN_SCOPE: {
    label: "Unknown",
    tone: "warn",
    detail: "The feed scope could not be determined.",
  },
  RECEIVING: {
    label: "Live",
    tone: "good",
    detail: "Updates are arriving. This is not approval to trade.",
  },
  STALE: {
    label: "Delayed",
    tone: "warn",
    detail: "No recent update inside the freshness window.",
  },
  INTERRUPTED: {
    label: "Disconnected",
    tone: "bad",
    detail: "The connection dropped.",
  },
  RECOVERING: { label: "Recovering", tone: "warn", detail: "Reconnecting." },
  ENDED: { label: "Ended", tone: "neutral", detail: "The feed has ended." },
  CLOCK_INVALID: {
    label: "Clock problem",
    tone: "bad",
    detail: "The server clock could not be trusted.",
  },
};

/**
 * A setup is available only when the backend registers it, supports starting
 * it and has no open partner decisions. Anything else is shown as blocked.
 */
export function setupBlockers(
  setup: Setup,
  decisionTitle: (id: string) => string = (id) => id,
): string[] {
  const reasons: string[] = [];
  if (!setup.adapter_registered)
    reasons.push(
      setup.index === "SENSEX" || setup.index === "BANKNIFTY"
        ? SCALED_PENDING_TEXT
        : "Not available for this index yet",
    );
  else if (!setup.public_start_supported)
    reasons.push("Starting this setup is not supported yet");
  if (setup.pending_decisions.length)
    reasons.push(
      `Waiting on your decision ${setup.pending_decisions.map(decisionTitle).join("; ")}`,
    );
  if (setup.adapter_registered && !setup.configurations.length)
    reasons.push("No variants are offered");
  return reasons;
}
export const isAvailable = (setup: Setup) => setupBlockers(setup).length === 0;

export type LifecycleAction = "START" | "PAUSE" | "RESUME" | "STOP" | "FLATTEN";
/** Plain names for the session buttons (the backend action names stay as-is). */
export const ACTION_LABEL: Record<LifecycleAction, string> = {
  START: "Start",
  PAUSE: "Pause",
  RESUME: "Resume",
  STOP: "Stop for good",
  FLATTEN: "Close position",
};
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

/** Plain names for the trial's life-cycle state. */
const STATE_TEXT: Record<string, string> = {
  CREATED: "Not started",
  STARTING: "Starting",
  WARMING: "Getting ready",
  RUNNING: "Running",
  PAUSED: "Paused",
  STOPPING: "Stopping",
  STOPPED: "Stopped",
  FAILED: "Failed",
};
export const stateLabel = (state: string) =>
  STATE_TEXT[state] ?? humanize(state);

/** Results where a position is, or may still be, held. */
export const HELD_STATUSES: ExecutionStatus[] = [
  "ENTRY_PENDING",
  "OPEN",
  "EXIT_PENDING",
  "AWAITING_SETTLEMENT",
  "UNRESOLVED",
];
export const holdsPosition = (panel: StatusPanel | undefined) =>
  !!panel &&
  (!!panel.detail.position ||
    HELD_STATUSES.includes(panel.detail.execution_status));
/** True when the trial has ended (stopped or failed) but still holds a position. */
export const endedWithPosition = (
  state: string,
  panel: StatusPanel | undefined,
) => ["STOPPED", "FAILED"].includes(state) && holdsPosition(panel);
/** "Stopped – position still open" */
export const endedWithPositionLabel = (state: string) =>
  `${stateLabel(state)} – position still open`;

/** Trials that belong on the Today view: still active, or in the current cycle. */
export function isCurrent(trial: TrialSummary, today = todayIst()) {
  return (
    [
      "CREATED",
      "STARTING",
      "WARMING",
      "RUNNING",
      "PAUSED",
      "STOPPING",
    ].includes(trial.state) || trial.scope.expiry >= today
  );
}

const SHORT_DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
/** "10 Dec" from "2026-12-10"; anything unexpected is shown as given. */
export function shortDay(day: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? SHORT_DAY.format(new Date(`${day}T00:00:00Z`))
    : day;
}

/** "Model 6 6A · Nifty · expiry 10 Dec" */
export const trialTitle = (trial: Pick<TrialSummary, "scope">) =>
  `${variantLabel(trial.scope.model, trial.scope.configuration)} · ${indexLabel(trial.scope.index)} · expiry ${shortDay(trial.scope.expiry)}`;

export function sessionLabel(trial: TrialSummary): string {
  const { scope } = trial;
  return [
    variantLabel(scope.model, scope.configuration),
    indexLabel(scope.index),
    scope.expiry,
    stateLabel(trial.state),
    trial.fixture_only ? "Test data" : "",
    scope.shadow ? "Comparison run" : "",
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
