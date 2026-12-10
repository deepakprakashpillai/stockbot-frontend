import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import {
  getPeriodReport,
  getReport,
  getStatus,
  type StatusPanel,
  type TrialSummary,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Alert, Pill, ProvenanceBadge, ReasonList } from "./parts";
import { SessionPanel } from "./SessionPanel";
import { useCatalogue } from "./useCatalogue";
import type { OperationState } from "./useOperation";
import {
  OUTCOMES,
  endedWithPosition,
  endedWithPositionLabel,
  formatMoney,
  formatTime,
  humanize,
  moneyTone,
  stateLabel,
  todayIst,
  trialTitle,
} from "./presentation";

/** One trial at a glance; "Show controls and details" opens the full view. */
export function TrialCard({
  trial: listed,
  expanded,
  onToggle,
  operation,
}: {
  trial: TrialSummary;
  expanded: boolean;
  onToggle: () => void;
  operation: OperationState;
}) {
  const { reason } = useCatalogue();
  const id = listed.trial_id;
  const today = todayIst();
  const status = useQuery({
    queryKey: ["expanded", "status", id],
    queryFn: () => getStatus(id),
    refetchInterval: 2000,
  });
  const report = useQuery({
    queryKey: ["expanded", "report", id],
    queryFn: () => getReport(id),
    refetchInterval: 5000,
  });
  const todayReport = useQuery({
    queryKey: ["expanded", "period", id, "range", today, today, "DAY"],
    queryFn: () => getPeriodReport(id, today, today, "DAY"),
    refetchInterval: 15000,
  });
  const panel = status.data;
  const trial = panel?.detail.trial ?? listed;
  const outcome = panel ? OUTCOMES[panel.detail.execution_status] : null;
  const decision = panel?.latest_decision;
  const todayNet = todayReport.data?.totals.realized_net;

  return (
    <article
      className="rounded-xl border bg-card shadow-sm"
      aria-label={trialTitle(trial)}
    >
      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="mr-auto text-base font-semibold">
            {trialTitle(trial)}
          </h3>
          {trial.scope.shadow && <Pill tone="info">Comparison run</Pill>}
          {trial.fixture_only && <ProvenanceBadge provenance="SYNTHETIC" />}
          {endedWithPosition(trial.state, panel) ? (
            <Pill tone="bad">
              <span title={trial.state}>
                {endedWithPositionLabel(trial.state)}
              </span>
            </Pill>
          ) : (
            <Pill tone={trial.state === "FAILED" ? "bad" : "neutral"}>
              <span title={trial.state}>{stateLabel(trial.state)}</span>
            </Pill>
          )}
        </div>

        {status.error && !panel && (
          <Alert tone="bad">{status.error.message}</Alert>
        )}

        <dl className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          <Figure title="Status">
            {outcome ? (
              <>
                <Pill tone={outcome.tone}>{outcome.label}</Pill>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {outcome.explain}
                </span>
              </>
            ) : (
              "Loading…"
            )}
          </Figure>
          <Figure title="Open position">
            {panel ? <PositionSummary panel={panel} /> : "Loading…"}
          </Figure>
          <Figure title="Today's profit or loss">
            <span className={cn("text-lg font-semibold", moneyTone(todayNet))}>
              {todayReport.error
                ? "Unavailable"
                : todayReport.data
                  ? formatMoney(todayNet)
                  : "Loading…"}
            </span>
            <span className="block text-xs text-muted-foreground">
              After fees, closed trades only
            </span>
          </Figure>
          <Figure title="Total so far">
            <span
              className={cn(
                "text-lg font-semibold",
                moneyTone(report.data?.realized_net),
              )}
            >
              {report.data
                ? formatMoney(report.data.realized_net)
                : report.error
                  ? "Unavailable"
                  : "Loading…"}
            </span>
            <span className="block text-xs text-muted-foreground">
              {report.data
                ? `After ${formatMoney(report.data.realized_fees)} fees, since the trial started`
                : "After fees, since the trial started"}
            </span>
          </Figure>
        </dl>

        <div className="rounded-lg bg-muted/40 p-3 text-sm">
          <p className="text-xs font-medium text-muted-foreground">
            Latest decision
          </p>
          {!panel ? (
            <p>Loading…</p>
          ) : !decision ? (
            <p className="text-muted-foreground">
              No decision yet. The strategy decides at its scheduled times.
            </p>
          ) : (
            <>
              <p className="font-medium" title={decision.type}>
                {humanize(decision.type)} · {formatTime(decision.available_at)}
              </p>
              <ReasonList codes={decision.reasons} reason={reason} />
            </>
          )}
        </div>

        <Button
          variant={expanded ? "secondary" : "outline"}
          size="sm"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <ChevronDown
            className={cn("transition-transform", expanded && "rotate-180")}
            aria-hidden="true"
          />
          {expanded ? "Hide controls and details" : "Show controls and details"}
        </Button>
      </div>
      {expanded && (
        <div className="border-t p-4">
          <SessionPanel trialId={id} operation={operation} showHeader={false} />
        </div>
      )}
    </article>
  );
}

function Figure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border px-3 py-2">
      <dt className="text-xs text-muted-foreground">{title}</dt>
      <dd className="mt-1 text-sm">{children}</dd>
    </div>
  );
}

/** "Sell 24000 PE, Buy 23800 PE" or a plain sentence when nothing is held. */
function PositionSummary({ panel }: { panel: StatusPanel }) {
  const position = panel.detail.position;
  const pending = panel.detail.outstanding_request;
  if (!position && !pending)
    return <span className="text-muted-foreground">None</span>;
  const legs = position?.basket.legs ?? pending?.basket.legs ?? [];
  return (
    <>
      <span className="block font-medium">
        {position
          ? humanize(position.status)
          : `${humanize(pending?.action)} order waiting to fill`}
      </span>
      <span className="block text-xs text-muted-foreground">
        {legs
          .map((l) => `${humanize(l.side)} ${l.strike} ${l.option_type}`)
          .join(", ")}
      </span>
    </>
  );
}
