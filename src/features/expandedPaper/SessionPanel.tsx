import { useQuery } from "@tanstack/react-query";
import {
  getReport,
  getStatus,
  listDecisions,
  listEvents,
  type DecisionRow,
  type FinancialReport,
  type AuditEvent,
  type StatusPanel,
} from "@/api/expandedPaper";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCatalogue } from "./useCatalogue";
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
  operation,
}: {
  trialId: string;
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
  const failure = status.error ?? decisions.error;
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
      {failure && (
        <Alert>
          Could not refresh: {failure.message.replace(/\.?$/, ".")} Showing the
          last good data from {formatTime(panel.as_of)}; it may be stale.
        </Alert>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">
          {modelLabel(trial.scope.model)} {trial.scope.configuration} ·{" "}
          {indexLabel(trial.scope.index)} · expiry {trial.scope.expiry}
        </h2>
        <ProvenanceBadge provenance={trial.provenance} />
        {trial.scope.shadow && (
          <Pill tone="info">Shadow (comparison only)</Pill>
        )}
        <Pill tone={trial.state === "FAILED" ? "bad" : "neutral"}>
          Session {humanize(trial.state)}
        </Pill>
        <Pill>Not a counted trial</Pill>
      </div>
      {trial.reason && <Alert tone="neutral">{humanize(trial.reason)}</Alert>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric
          title="Outcome"
          value={<Pill tone={outcome.tone}>{outcome.label}</Pill>}
          detail={outcome.explain}
        />
        <FeedMetric panel={panel} />
        <Metric
          title="Realized P&L (net)"
          value={formatMoney(report.data?.realized_net)}
          valueClass={moneyTone(report.data?.realized_net)}
          detail={
            report.data
              ? `Fees ${formatMoney(report.data.realized_fees)} · ${humanize(report.data.reconciliation)}`
              : report.error
                ? `Report unavailable: ${report.error.message}`
                : "Loading…"
          }
        />
        <Metric
          title="Cash"
          value={formatMoney(report.data?.cash)}
          detail="Unrealized P&L and open equity are not available."
        />
      </div>

      <OpenMarginPanel margin={report.data?.open_margin} />

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <DecisionCard panel={panel} reason={reason} />
        <ScheduleCard panel={panel} reason={reason} />
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <PositionCard panel={panel} report={report.data} />
        <Controls trial={trial} panel={panel} operation={operation} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Spot candles</CardTitle>
        </CardHeader>
        <CardContent>
          <SpotChart trialId={trialId} index={trial.scope.index} />
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <HistoryCard
          rows={decisions.data}
          loading={decisions.isLoading}
          reason={reason}
        />
        <EventsCard
          rows={events.data}
          loading={events.isLoading}
          reason={reason}
        />
      </div>
    </div>
  );
}

function OpenMarginPanel({
  margin,
}: {
  margin: FinancialReport["open_margin"] | undefined;
}) {
  const summary = margin ? openMarginSummary(margin) : null;
  return (
    <Card data-testid="open-margin">
      <CardHeader>
        <CardTitle>Open margin (all models)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        {!summary ? (
          <p className="text-muted-foreground">Not available yet.</p>
        ) : (
          <>
            <p className="text-lg font-semibold">{summary.total}</p>
            <p className="text-muted-foreground">
              Basis: {summary.basis} · {summary.positions} open{" "}
              {summary.positions === 1 ? "position" : "positions"}
            </p>
            {summary.missing > 0 && (
              <p className="text-amber-900">
                {summary.missing} without a margin figure
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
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

function DecisionCard({
  panel,
  reason,
}: {
  panel: StatusPanel;
  reason: ReasonLookup;
}) {
  const d = panel.latest_decision;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Latest decision</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {!d ? (
          <Empty>
            No decision has been saved yet. The strategy decides at its
            scheduled times.
          </Empty>
        ) : (
          <>
            <p className="font-medium">{humanize(d.type)}</p>
            <div>
              <ReasonList codes={d.reasons} reason={reason} />
            </div>
            <p className="text-xs text-muted-foreground">
              Based on inputs available {formatTime(d.available_at)} · journal #
              {d.source_sequence}.{d.ordinal}
            </p>
            {d.reasons.length > 0 && (
              <p className="text-xs text-muted-foreground">
                Codes: {d.reasons.join(", ")}
              </p>
            )}
          </>
        )}
        <p className="border-t pt-2 text-xs text-muted-foreground">
          The feed can be newer than the last decision. Feed update:{" "}
          {formatTime(panel.feed.last_scoped_update_at)}. Feed activity is not
          approval to trade.
        </p>
      </CardContent>
    </Card>
  );
}

function ScheduleCard({
  panel,
  reason,
}: {
  panel: StatusPanel;
  reason: ReasonLookup;
}) {
  const schedule = panel.schedule;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Schedule</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 text-sm">
        {schedule.availability === "UNAVAILABLE" ? (
          <Alert tone="neutral">
            Calendar unavailable
            {schedule.reason ? `: ${humanize(schedule.reason)}` : ""}. No dates
            are guessed.
          </Alert>
        ) : (
          <>
            <p>
              Next calendar action:{" "}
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
                  {t.lifecycle_enabled ? "" : " · lifecycle paused"}
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="text-xs text-muted-foreground">
          A calendar action does not guarantee an entry. Times are in IST.
        </p>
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
        <CardTitle>Position and fills</CardTitle>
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
                  Pending {humanize(pending?.action)} basket (attempt{" "}
                  {pending?.attempt_number ?? 1}) — not filled yet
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
                    <th>Fills</th>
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
                            ? "Not filled"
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
            Operator flatten requested; the paper close completes separately
            from the command.
          </p>
        )}
        {report && report.settlements.length > 0 && (
          <div className="border-t pt-2">
            <p className="font-medium">Official settlement</p>
            {report.settlements.map((s, i) => (
              <p key={i} className="text-xs text-muted-foreground">
                Applied {formatTime(s.applied_at)}
              </p>
            ))}
          </div>
        )}
        {report && (
          <p className="text-xs text-muted-foreground">
            {report.fills.length} fills · {report.quote_closed_count} closed at
            quotes · {report.official_settlement_count} official settlements
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function HistoryCard({
  rows,
  loading,
  reason,
}: {
  rows: DecisionRow[] | undefined;
  loading: boolean;
  reason: ReasonLookup;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Decision history</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[360px] space-y-3 overflow-y-auto">
        {loading ? (
          <Empty>Loading…</Empty>
        ) : !rows?.length ? (
          <Empty>No decisions recorded yet.</Empty>
        ) : (
          rows.map((d) => (
            <div key={d.id} className="border-l-2 border-primary/40 pl-3">
              <p className="text-sm font-medium">{humanize(d.type)}</p>
              <div className="text-xs text-muted-foreground">
                <ReasonList codes={d.reasons} reason={reason} />
              </div>
              <p className="text-xs text-muted-foreground">
                Journal #{d.source_sequence}.{d.ordinal}
              </p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function EventsCard({
  rows,
  loading,
  reason,
}: {
  rows: AuditEvent[] | undefined;
  loading: boolean;
  reason: ReasonLookup;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Audit and alerts</CardTitle>
      </CardHeader>
      <CardContent className="max-h-[360px] space-y-2 overflow-y-auto text-xs">
        {loading ? (
          <Empty>Loading…</Empty>
        ) : !rows?.length ? (
          <Empty>No events yet.</Empty>
        ) : (
          rows.map((event) => (
            <div key={event.sequence} className="rounded border p-2">
              <p className="font-medium">{humanize(event.type)}</p>
              {event.type === "LOSS_STREAK_RESUMED" && (
                <p className="mt-1">
                  <Pill tone="info">Alert</Pill> {reason(event.type)}
                </p>
              )}
              <p className="text-muted-foreground">
                {formatTime(event.created_at)}
              </p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
