import { useQuery } from "@tanstack/react-query";
import {
  getReport,
  getStatus,
  listDecisions,
  listEvents,
  type FinancialReport,
  type StatusPanel,
  type TrialSummary,
} from "@/api/expandedPaper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCatalogue } from "./useCatalogue";
import { DownloadLog } from "./DownloadLog";
import { Timeline } from "./Timeline";
import { ReportsPanel } from "./ReportsPanel";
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
  formatTime,
  humanize,
  indexLabel,
  modelLabel,
  moneyTone,
  openMarginSummary,
  type ReasonLookup,
} from "./presentation";

export function SessionPanel({
  trialId,
  trials,
  operation,
}: {
  trialId: string;
  trials: TrialSummary[];
  operation: OperationState;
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
      <Empty>Loading session…</Empty>
    );

  const trial = panel.detail.trial;
  const outcome = OUTCOMES[panel.detail.execution_status];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">
          {modelLabel(trial.scope.model)} {trial.scope.configuration} ·{" "}
          {indexLabel(trial.scope.index)} · expiry {trial.scope.expiry}
        </h2>
        <ProvenanceBadge provenance={trial.provenance} />
        {trial.scope.shadow && (
          <Pill tone="info">Shadow (for comparison only)</Pill>
        )}
        <Pill tone={trial.state === "FAILED" ? "bad" : "neutral"}>
          <span title={trial.state}>Session {humanize(trial.state)}</span>
        </Pill>
        <Pill>Practice only</Pill>
        <span className="ml-auto">
          <DownloadLog trialId={trialId} />
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Metric
          title="Outcome"
          value={<Pill tone={outcome.tone}>{outcome.label}</Pill>}
          detail={outcome.explain}
        />
        <FeedMetric panel={panel} />
        <Metric
          title="Profit or loss so far (after fees)"
          value={formatMoney(report.data?.realized_net)}
          valueClass={moneyTone(report.data?.realized_net)}
          detail={
            report.data
              ? `Fees ${formatMoney(report.data.realized_fees)} · Ledger check: ${humanize(report.data.reconciliation)}`
              : report.error
                ? `Report unavailable: ${report.error.message}`
                : "Loading…"
          }
        />
        <OpenMarginMetric margin={report.data?.open_margin} />
        <Metric
          title="Cash"
          value={formatMoney(report.data?.cash)}
          detail="The value of open positions is not shown."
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
          <CardTitle>Spot candles</CardTitle>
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

      <ReportsPanel trial={trial} trials={trials} />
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
      title="Market feed"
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
        <CardTitle>What the strategy is doing</CardTitle>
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
              <p className="text-xs text-muted-foreground">
                Based on data from {formatTime(d.available_at)} · record #
                {d.source_sequence}.{d.ordinal}
              </p>
            </>
          )}
          <p className="text-xs text-muted-foreground">
            The feed can be newer than the last decision (last feed update:{" "}
            {formatTime(panel.feed.last_scoped_update_at)}). Feed activity is
            not approval to trade.
          </p>
        </div>
        <div className="space-y-1 border-t pt-2">
          <p className="text-xs font-medium text-muted-foreground">Schedule</p>
          {schedule.availability === "UNAVAILABLE" ? (
            <Alert tone="neutral">
              Calendar unavailable
              {schedule.reason ? `: ${humanize(schedule.reason)}` : ""}. No
              dates are guessed.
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
        <CardTitle>Position and trades</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!position && !pending ? (
          <Empty>
            No position. {OUTCOMES[panel.detail.execution_status].explain}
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
                  Pending {humanize(pending?.action)} order (attempt{" "}
                  {pending?.attempt_number ?? 1}) — not traded yet
                </>
              )}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="py-1 pr-2">Leg</th>
                    <th className="pr-2">Side</th>
                    <th className="pr-2">Lot</th>
                    <th>Trades</th>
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
            {report.fills.length} trades · {report.quote_closed_count} closed at
            market prices · {report.official_settlement_count} settled at expiry
          </p>
        )}
      </CardContent>
    </Card>
  );
}
