import type {
  Catalogue,
  CandlePage,
  ComparisonReport,
  PreflightResult,
  ExecutionStatus,
  FinancialReport,
  PeriodAmounts,
  PeriodReport,
  Setup,
  StatusPanel,
  TrialSummary,
} from "@/api/expandedPaper";

export const TRIAL_ID = "11111111-1111-4111-8111-111111111111";

export const trial = (over: Partial<TrialSummary> = {}): TrialSummary => ({
  counted_trial: false,
  trial_id: TRIAL_ID,
  definition_hash: "h".repeat(8),
  fixture_only: false,
  provenance: "REAL_FEED",
  reason: null,
  revision: 3,
  scope: {
    configuration: "6A",
    expiry: "2026-12-10",
    index: "NIFTY",
    model: "MODEL6",
    owner: "local",
    shadow: false,
  },
  sequence: 10,
  state: "RUNNING",
  ...over,
});

const leg = {
  expiry: "2026-12-10",
  key: "NSE_FO|1",
  lot_size: 75,
  option_type: "PE",
  side: "SELL",
  snapshot_id: "22222222-2222-4222-8222-222222222222",
  strike: "24000",
  tick_size: "0.05",
};

export function statusPanel(
  execution: ExecutionStatus,
  over: Partial<StatusPanel["detail"]> = {},
  trialOver: Partial<TrialSummary> = {},
): StatusPanel {
  const t = trial(trialOver);
  const held = ["OPEN", "EXIT_PENDING", "AWAITING_SETTLEMENT", "UNRESOLVED"];
  return {
    version: "stockbot.expanded-paper-api.v1",
    as_of: "2026-12-05T04:00:00Z",
    detail: {
      version: "stockbot.expanded-paper-api.v1",
      binding: {
        adapter_version: "a",
        artifact_hash: "b",
        code_version: "c",
        fixture_only: t.fixture_only,
        parameter_version_id: "33333333-3333-4333-8333-333333333333",
        policy_hash: "p",
        policy_version: "v",
        scope: t.scope,
        state_schema: "s",
      },
      checkpoint_at: null,
      entry_deadline_at: null,
      execution_status: execution,
      latest_flatten_result: null,
      operator_flatten: null,
      outcome: execution === "SKIPPED" ? "SKIPPED_NO_ENTRY" : null,
      outstanding_request: null,
      pending_activation_or_retry_at: null,
      pending_flatten_command_id: null,
      position: held.includes(execution)
        ? {
            basket: { legs: [leg] },
            id: "44444444-4444-4444-8444-444444444444",
            status:
              execution === "AWAITING_SETTLEMENT" || execution === "UNRESOLVED"
                ? execution
                : "OPEN",
          }
        : null,
      recovery_blocked: false,
      trial: t,
      ...over,
    },
    feed: {
      version: "stockbot.expanded-paper-api.v1",
      execution_qualification_evaluated: false,
      freshness_window_ms: 2000,
      as_of: "2026-12-05T04:00:00Z",
      checkpoint_at: null,
      connection_generation: 1,
      last_scoped_update_at: "2026-12-05T03:59:58Z",
      last_scoped_update_sequence: 99,
      recovery_blocked: false,
      runtime_lease_valid: true,
      scoped_keys: ["NSE_INDEX|Nifty 50", "NSE_FO|1"],
      status: "RECEIVING",
      stream_id: null,
      trial: t,
    },
    latest_decision:
      execution === "SKIPPED"
        ? {
            available_at: "2026-12-05T03:50:00Z",
            code_digest: "d",
            feature_references: {},
            id: "55555555-5555-4555-8555-555555555555",
            input_references: {},
            ordinal: 2,
            outputs: {},
            policy_digest: null,
            reasons: ["SKIP_FLAT"],
            source_sequence: 41,
            type: "SKIPPED",
          }
        : null,
    schedule: {
      basis: "PINNED_CALENDAR",
      execution_qualification_evaluated: false,
      actions: [
        {
          at: "2026-12-05T09:45:00Z",
          attempt: 1,
          kind: "ENTRY",
          skip_reason: null,
        },
      ],
      availability: "AVAILABLE",
      calendar_hash: "c",
      next_calendar_action_at: "2026-12-05T09:45:00Z",
      reason: null,
      timers: [],
    },
  };
}

export const amounts = (net = "1250.50"): PeriodAmounts => ({
  cash_flow: net,
  entry_cash_flow: "-500",
  official_settlement_count: 1,
  quote_closed_count: 2,
  realized_fees: "40.25",
  realized_gross: "1290.75",
  realized_net: net,
});

export const financial = (): FinancialReport => ({
  version: "stockbot.expanded-paper-api.v1",
  currency: "INR",
  account_initialized: true,
  cash: "501250.50",
  checkpoint_at: null,
  fills: [
    {
      book_sequence: 5,
      filled_at: "2026-12-05T04:10:00Z",
      instrument_key: "NSE_FO|1",
      intent_id: "i",
      leg_ordinal: 0,
      observed_at: "2026-12-05T04:09:59Z",
      price: "102.50",
      recorded_at: "2026-12-05T04:10:01Z",
      session_id: TRIAL_ID,
      side: "SELL",
      simulator_version: "s1",
      stream_id: "st",
      units: 75,
    },
  ],

  held_entry_cash: "0",
  ledger: [],
  official_settlement_count: 0,
  open_margin: null,
  positions: [],
  quote_closed_count: 0,
  realized_fees: "40.25",
  realized_gross: "1290.75",
  realized_net: "1250.50",
  reconciliation: "MATCHED",
  settlements: [],
  starting_capital: "500000",
  trial: trial(),
});

export const periodReport = (): PeriodReport => ({
  version: "stockbot.expanded-paper-api.v1",
  currency: "INR",
  realization_basis: "QUOTE_EXIT_OR_OFFICIAL_APPLICATION",
  account_initialized: true,
  buckets: [
    {
      bucket_start: "2026-12-04",
      cash_flow: "1250.50",
      entry_cash_flow: "-500",
      included_from_day: "2026-12-04",
      included_to_day: "2026-12-04",
      official_settlement_count: 0,
      quote_closed_count: 1,
      realized_fees: "40.25",
      realized_gross: "1290.75",
      realized_net: "1250.50",
    },
  ],
  checkpoint_at: null,
  closed_trades: [],
  current_position_status: null,
  from_day: "2026-11-29",
  group_by: "DAY",
  reconciliation: "MATCHED",
  report_kind: "DATE_RANGE",
  to_day: "2026-12-05",
  totals: amounts(),
  trial: trial(),
});

export const comparison = (): ComparisonReport => ({
  version: "stockbot.expanded-paper-api.v1",
  currency: "INR",
  counted_trial: false,
  aggregation_basis: "SELECTED_UNIQUE_PRIMARY_TRIALS_ONLY",
  exposure_basis: "CURRENT_CHECKPOINT_CONTRACT_UNITS",
  as_of: "2026-12-05T04:00:00Z",
  fixture_only: false,
  from_day: "2026-11-29",
  group_by: "DAY",
  historical_comparison_status: "NOT_EVALUATED_NO_MATCHED_BASELINE",
  items: [
    {
      account_initialized: true,
      buckets: [],
      checkpoint_at: null,
      current_position_status: null,
      totals: amounts("100"),
      trial: trial(),
    },
    {
      account_initialized: true,
      buckets: [],
      checkpoint_at: null,
      current_position_status: "OPEN",
      totals: amounts("-30"),
      trial: trial({
        trial_id: "99999999-9999-4999-8999-999999999999",
        scope: { ...trial().scope, shadow: true, configuration: "6B" },
      }),
    },
  ],
  model6_with_hedge: amounts("70"),
  model6_without_hedge: amounts("100"),
  primary_open_exposure: [],
  primary_totals: amounts("100"),
  selected_primary_hedge_count: 1,
  to_day: "2026-12-05",
});

export const setups = (): Setup[] => [
  {
    adapter_registered: true,
    adapter_version: "a",
    artifact_hash: "x",
    code_version: "model6-nifty-paper-v1",
    configurations: [
      { configuration: "6A", shadow_required: false },
      { configuration: "6B", shadow_required: true },
    ],
    index: "NIFTY",
    model: "MODEL6",
    pending_decisions: [],
    policy_hash: "y",
    policy_version: "draft1",
    public_start_supported: true,
  },
  {
    adapter_registered: false,
    adapter_version: null,
    artifact_hash: null,
    code_version: null,
    configurations: [],
    index: "NIFTY",
    model: "MODEL4",
    pending_decisions: [],
    policy_hash: null,
    policy_version: null,
    public_start_supported: false,
  },
  {
    adapter_registered: false,
    adapter_version: null,
    artifact_hash: null,
    code_version: null,
    configurations: [],
    index: "SENSEX",
    model: "MODEL2",
    pending_decisions: [],
    policy_hash: null,
    policy_version: null,
    public_start_supported: false,
  },
];

export const catalogue = (): Catalogue => ({
  version: "stockbot.expanded-paper-api.v1",
  unknown_code_guidance: "Show unknown codes verbatim.",
  reasons: [
    {
      code: "SKIP_FLAT",
      category: "SKIP",
      summary: "Skipped: the market was flat.",
    },
    {
      code: "WOULD_PAUSE_DAILY",
      category: "RUNTIME",
      summary: "Daily loss limit would have paused trading.",
    },
    {
      code: "WOULD_PAUSE_MONTHLY",
      category: "RUNTIME",
      summary: "Monthly loss limit would have paused trading.",
    },
    {
      code: "WOULD_PAUSE_STREAK",
      category: "RUNTIME",
      summary: "A loss streak would have paused trading.",
    },
    {
      code: "MAXLOSS_OVER",
      category: "RUNTIME",
      summary: "Maximum loss was above the limit.",
    },
    {
      code: "STOP_SHADOW_BIDASK",
      category: "EXIT",
      summary: "Bid/ask stop measured for comparison.",
    },
    {
      code: "LOSS_STREAK_RESUMED",
      category: "OPERATOR",
      summary: "Trading resumed after a loss-streak pause.",
    },
    {
      code: "STRIKE_SUB",
      category: "ENTRY",
      summary: "A nearby strike was used instead.",
    },
  ],
  pending_decisions: ["D01", "D02", "D03", "D04", "D05", "D06"].map((id) => ({
    id,
    title: `Decision ${id}`,
    affects: "Models",
    status: "RESOLVED" as const,
    resolved_on: "2026-12-05",
    record:
      "docs/partner-review/2026-12-05-expanded-paper-decisions-D01-D06.md",
  })),
});

const candidate = (id: string) => ({
  id,
  version: "v1",
  body_hash: "h",
  approval_identity: "partner",
  approval_at: "2026-12-01T00:00:00Z",
});
export const preflightResult = (
  over: Partial<PreflightResult["readiness"]> = {},
  selection: boolean = true,
): PreflightResult => ({
  version: "stockbot.expanded-paper-api.v1",
  as_of: "2026-12-05T04:00:00Z",
  blockers: [],
  can_create: false,
  can_start: false,
  execution_qualification_evaluated: false,
  existing_cycle_trial_id: null,
  next_entry_at: "2026-12-10T04:15:00Z",
  policy_candidates: {
    basis: "APPROVED_REAL_POLICIES_PASSING_DRAFT_CHECKS",
    feature: [candidate("a1111111-1111-4111-8111-111111111111")],
    calendar: [candidate("a2222222-2222-4222-8222-222222222222")],
    instrument_manifest: [candidate("a3333333-3333-4333-8333-333333333333")],
    paper: [candidate("a4444444-4444-4444-8444-444444444444")],
    selection: selection
      ? {
          feature_policy_id: "a1111111-1111-4111-8111-111111111111",
          calendar_policy_id: "a2222222-2222-4222-8222-222222222222",
          instrument_manifest_id: "a3333333-3333-4333-8333-333333333333",
          paper_policy_id: "a4444444-4444-4444-8444-444444444444",
        }
      : null,
  },
  preparation_current: true,
  preparation_day: "2026-12-05",
  preparation_hash: "ph",
  preparation_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  readiness: {
    eligible: true,
    blocking: [],
    deferred_to_start: ["QUOTE_ADMISSION"],
    ...over,
  },
  scheduled_actions: [],
  scope: trial().scope,
  setup: setups()[0],
  unresolved_trial_id: null,
});

export const candlePage = (over: Partial<CandlePage> = {}): CandlePage => ({
  version: "stockbot.expanded-paper-api.v1",
  trial_id: TRIAL_ID,
  series: "SPOT",
  instrument_key: "NSE_INDEX|Nifty 50",
  interval: "PROVIDER_COMPLETED_BAR",
  basis: "COMMITTED_JOURNAL_THROUGH_EVALUATED_CURSOR",
  provenance: "REAL_FEED",
  from_day: "2026-12-05",
  to_day: "2026-12-05",
  items: [
    {
      start: "2026-12-05T03:45:00Z",
      end: "2026-12-05T03:46:00Z",
      open: "24000",
      high: "24010",
      low: "23990",
      close: "24005",
      volume: null,
      revision_sequence: 3,
    },
  ],
  truncated: false,
  incomplete_bars_skipped: 2,
  ...over,
});

export const openMargin = (): NonNullable<FinancialReport["open_margin"]> => ({
  as_of_day: "2026-12-05",
  by_basis: { ASSUMED: "150000.00" },
  complete: false,
  currency: "INR",
  missing_margin_count: 1,
  open_position_count: 2,
  positions: [
    {
      index: "NIFTY",
      margin: "150000.00",
      margin_basis: "ASSUMED",
      margin_source: "DERIVED",
      model: "MODEL6",
      position_id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      shadow: false,
      trial_id: TRIAL_ID,
    },
    {
      index: "NIFTY",
      margin: null,
      margin_basis: null,
      margin_source: "MISSING",
      model: "MODEL5",
      position_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      shadow: false,
      trial_id: TRIAL_ID,
    },
  ],
  total_margin: "150000.00",
});
