import { useQuery } from "@tanstack/react-query";
import {
  getReport,
  getStatus,
  listDecisions,
  listEvents,
  type FinancialReport,
  type StatusPanel,
} from "@/api/expandedPaper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCatalogue } from "./useCatalogue";
import { Timeline } from "./Timeline";
import { Controls } from "./Controls";
import { SpotChart } from "./SpotChart";
import {
  Alert,
  Empty,
  Metric,
  Pill,
  ProvenanceBadge,
  ReasonList,
} from "./parts";
import type { OperationState } from "./useOperation";
import {
  FEED_TEXT,
  OUTCOMES,
  formatMoney,
  PROVENANCE_TEXT,
  formatTime,
  humanize,
  indexLabel,
  moneyTone,
  openMarginSummary,
  stateLabel,
  trialTitle,
  type ReasonLookup,
} from "./presentation";

/** Everything about one trial: figures, position, controls, chart and activity. */
export function SessionPanel({
  trialId,
  operation,
  showHeader = true,
}: {
  trialId: string;
  operation: OperationState;
  showHeader?: boolean;
}) {
  const { reason } = useCatalogue();
  const status = useQuery({
    queryKey: ["expanded", "status", trialId],
    queryFn: () => getStatus(trialId),
    refetchInterval: 2000,
  });
  const report = useQuery({
    queryKey: ["expanded", "report", trialId],
    queryFn: () => getReport(trialId),
    refetchInterval: 5000,
  });
  const decisions = useQuery({
    queryKey: ["expanded", "decisions", trialId],
    queryFn: () => listDecisions(trialId),
    refetchInterval: 5000,
  });
  const events = useQuery({
    queryKey: ["expanded", "events", trialId],
    queryFn: () => listEvents(trialId, 30),
    refetchInterval: 10000,
  });

  const panel = status.data;
  if (!panel)
    return status.error ? (
      <Alert tone="bad">{status.error.message}</Alert>
    ) : (
      <Empty>Loading trial…</Empty>
    );

  const trial = panel.detail.trial;
  const outcome = OUTCOMES[panel.detail.execution_status];

  return (
    <div className="space-y-4">
      {showHeader && (
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold">{trialTitle(trial)}</h2>
          <ProvenanceBadge provenance={trial.provenance} />
          {trial.scope.shadow && <Pill tone="info">Comparison run</Pill>}
          <Pill tone={trial.state === "FAILED" ? "bad" : "neutral"}>
            <span title={trial.state}>{stateLabel(trial.state)}</span>
          </Pill>
        </div>
      )}

      <div
        className={
          showHeader
            ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            : "grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
        }
      >
        {/* On Today the trial card already shows status and profit. */}
        {showHeader && (
          <Metric
            title="Status"
            value={<Pill tone={outcome.tone}>{outcome.label}</Pill>}
            detail={outcome.explain}
          />
        )}
        <FeedMetric panel={panel} />
        {showHeader && (
          <Metric
            title="Total profit or loss (after fees)"
            value={formatMoney(report.data?.realized_net)}
            valueClass={moneyTone(report.data?.realized_net)}
            detail={
              report.data
                ? `Fees ${formatMoney(report.data.realized_fees)}`
                : report.error
                  ? `Report unavailable: ${report.error.message}`
                  : "Loading…"
            }
          />
        )}
        <OpenMarginMetric margin={report.data?.open_margin} />
        <Metric
          title="Cash"
          value={formatMoney(report.data?.cash)}
          detail="Does not include the value of open positions."
        />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <PositionCard panel={panel} report={report.data} />
        <div className="space-y-4">
          <Controls trial={trial} panel={panel} operation={operation} />
          <StrategyCard panel={panel} reason={reason} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{indexLabel(trial.scope.index)} price chart</CardTitle>
        </CardHeader>
        <CardContent>
          <SpotChart trialId={trialId} index={trial.scope.index} />
        </CardContent>
      </Card>

      <Timeline
        decisions={decisions.data}
        events={events.data}
        loading={decisions.isLoading || events.isLoading}
        reason={reason}
      />

      <TroubleshootingDetails panel={panel} report={report.data} />
    </div>
  );
}

function OpenMarginMetric({
  margin,
}: {
  margin: FinancialReport["open_margin"] | undefined;
}) {
  const summary = margin ? openMarginSummary(margin) : null;
  return (
    <div data-testid="open-margin">
      <Metric
        title="Margin in use (all models)"
        value={summary ? summary.total : "Not available yet."}
        detail={
          summary ? (
            <>
              How it is measured: {summary.basis} · {summary.positions} open{" "}
              {summary.positions === 1 ? "position" : "positions"}
              {summary.missing > 0 && (
                <span className="block text-amber-900">
                  {summary.missing} without a margin figure
                </span>
              )}
            </>
          ) : undefined
        }
      />
    </div>
  );
}

function FeedMetric({ panel }: { panel: StatusPanel }) {
  const feed = panel.feed;
  const info = FEED_TEXT[feed.status] ?? {
    label: humanize(feed.status),
    tone: "neutral" as const,
    detail: "",
  };
  return (
    <Metric
      title="Live prices"
      value={<Pill tone={info.tone}>{info.label}</Pill>}
      detail={
        <>
          Last update: {formatTime(feed.last_scoped_update_at)}
          <br />
          {info.detail}
        </>
      }
    />
  );
}

function StrategyCard({
  panel,
  reason,
}: {
  panel: StatusPanel;
  reason: ReasonLookup;
}) {
  const d = panel.latest_decision;
  const schedule = panel.schedule;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest decision and schedule</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            Latest decision
          </p>
          {!d ? (
            <p className="text-muted-foreground">
              No decision yet. The strategy decides at its scheduled times.
            </p>
          ) : (
            <>
              <p className="font-medium" title={d.type}>
                {humanize(d.type)}
              </p>
              <ReasonList codes={d.reasons} reason={reason} />
              <p
                className="text-xs text-muted-foreground"
                title={`Record #${d.source_sequence}.${d.ordinal}`}
              >
                Based on prices from {formatTime(d.available_at)}
              </p>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            Prices can be newer than the last decision (last price update:{" "}
            {formatTime(panel.feed.last_scoped_update_at)}).
          </p>
        </div>
        <div className="space-y-1 border-t pt-2">
          <p className="text-xs font-medium text-muted-foreground">Schedule</p>
          {schedule.availability === "UNAVAILABLE" ? (
            <Alert tone="neutral">
              Calendar unavailable
              {schedule.reason ? `: ${reason(schedule.reason)}` : ""}. No dates
              are guessed.
            </Alert>
          ) : (
            <>
              <p>
                Next scheduled action:{" "}
                <strong>{formatTime(schedule.next_calendar_action_at)}</strong>
              </p>
              {!schedule.next_calendar_action_at && (
                <p className="text-xs text-muted-foreground">
                  None remaining. This is not an error.
                </p>
              )}
              <ul className="space-y-1 text-xs">
                {schedule.actions.map((a, i) => (
                  <li key={`${a.kind}-${a.at}-${i}`}>
                    {formatTime(a.at)} · {humanize(a.kind)}
                    {a.attempt > 1 ? ` (attempt ${a.attempt})` : ""}
                    {a.skip_reason ? ` · ${reason(a.skip_reason)}` : ""}
                  </li>
                ))}
                {schedule.timers.map((t) => (
                  <li key={`${t.kind}-${t.at}`}>
                    {formatTime(t.at)} · {humanize(t.kind)}
                    {t.overdue ? " · overdue" : ""}
                    {t.lifecycle_enabled ? "" : " · paused"}
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            A scheduled action does not guarantee a trade. Times are IST.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PositionCard({
  panel,
  report,
}: {
  panel: StatusPanel;
  report: FinancialReport | undefined;
}) {
  const position = panel.detail.position;
  const pending = panel.detail.outstanding_request;
  const fills = report?.fills ?? [];
  const legs = position?.basket.legs ?? pending?.basket.legs ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Open position and trades</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!position && !pending ? (
          <Empty>
            No open position. {OUTCOMES[panel.detail.execution_status].explain}
          </Empty>
        ) : (
          <>
            <p>
              {position ? (
                <>
                  Position{" "}
                  <Pill tone={OUTCOMES[position.status].tone}>
                    {humanize(position.status)}
                  </Pill>
                </>
              ) : (
                <>
                  {humanize(pending?.action)} order waiting to fill (attempt{" "}
                  {pending?.attempt_number ?? 1})
                </>
              )}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-2">Option</th>
                    <th className="pr-2">Buy or sell</th>
                    <th className="pr-2">Lot size</th>
                    <th>Filled</th>
                  </tr>
                </thead>
                <tbody>
                  {legs.map((leg) => {
                    const legFills = fills.filter(
                      (f) => f.instrument_key === leg.key,
                    );
                    return (
                      <tr
                        key={leg.key + leg.side}
                        className="border-t align-top"
                      >
                        <td className="py-1 pr-2">
                          {leg.strike} {leg.option_type}
                          <br />
                          <span className="text-muted-foreground">
                            {leg.expiry}
                          </span>
                        </td>
                        <td className="pr-2">{humanize(leg.side)}</td>
                        <td className="pr-2">{leg.lot_size}</td>
                        <td>
                          {legFills.length === 0
                            ? "Not traded yet"
                            : legFills.map((f, i) => (
                                <div key={i}>
                                  {humanize(f.side)} {f.units} @{" "}
                                  {formatMoney(f.price)} ·{" "}
                                  {formatTime(f.filled_at)}
                                </div>
                              ))}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
        {panel.detail.operator_flatten && (
          <p className="text-xs text-muted-foreground">
            A close was requested; it completes separately from the request.
          </p>
        )}
        {report && report.settlements.length > 0 && (
          <div className="border-t pt-2">
            <p className="font-medium">Official expiry settlement</p>
            {report.settlements.map((s, i) => (
              <p key={i} className="text-xs text-muted-foreground">
                Applied {formatTime(s.applied_at)}
              </p>
            ))}
          </div>
        )}
        {report && (
          <p className="text-xs text-muted-foreground">
            {report.fills.length} trade{report.fills.length === 1 ? "" : "s"} ·{" "}
            {report.quote_closed_count} closed at market prices ·{" "}
            {report.official_settlement_count} settled at expiry
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** Material for troubleshooting, collapsed by default. */
function TroubleshootingDetails({
  panel,
  report,
}: {
  panel: StatusPanel;
  report: FinancialReport | undefined;
}) {
  const trial = panel.detail.trial;
  const binding = panel.detail.binding;
  const rows: [string, string][] = [
    ["Data source", PROVENANCE_TEXT[trial.provenance].label],
    ["Data source meaning", PROVENANCE_TEXT[trial.provenance].detail],
    ["Ledger check", report ? humanize(report.reconciliation) : "Loading…"],
    ["Trial state code", trial.state],
    ["Result code", panel.detail.execution_status],
    ["Counted as an approved trial", trial.counted_trial ? "Yes" : "No"],
    ["Trial ID", trial.trial_id],
    ["Revision", String(trial.revision)],
    ["Definition hash", trial.definition_hash],
    ["Code version", binding.code_version],
    ["Rules version", binding.policy_version],
    ["Rules hash", binding.policy_hash],
    ["Adapter version", binding.adapter_version],
    ["Artifact hash", binding.artifact_hash],
    ["Parameter version ID", binding.parameter_version_id],
    ["Status as of", formatTime(panel.as_of)],
  ];
  return (
    <details className="rounded-lg border p-3 text-sm">
      <summary className="cursor-pointer font-medium">
        Details for troubleshooting
      </summary>
      <div className="mt-3 space-y-3">
        <p className="text-xs text-muted-foreground">
          Data sources: <strong>{PROVENANCE_TEXT.SYNTHETIC.label}</strong> —{" "}
          {PROVENANCE_TEXT.SYNTHETIC.detail}{" "}
          <strong>{PROVENANCE_TEXT.REAL_FEED.label}</strong> —{" "}
          {PROVENANCE_TEXT.REAL_FEED.detail} Replays are not published here, so
          none appear; never mix a replay with a live result.
        </p>
        <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2 border-b py-0.5">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="break-all text-right font-mono">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </details>
  );
}
