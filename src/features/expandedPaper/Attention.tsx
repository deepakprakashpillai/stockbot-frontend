import { useQueries } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  getStatus,
  listDecisions,
  listEvents,
  type TrialSummary,
} from "@/api/expandedPaper";
import { Alert, ReasonList } from "./parts";
import { useCatalogue } from "./useCatalogue";
import {
  endedWithPosition,
  endedWithPositionLabel,
  formatTime,
  isAlertReason,
  partnerDecisionsText,
  trialTitle,
} from "./presentation";

/**
 * "Needs your attention": list problems, stale data, failed trials, alerts,
 * outcomes that need a review and the partner's open decisions. It shares
 * queries with the trial cards, so it adds no extra requests.
 */
export function Attention({
  trials,
  listError,
  listIsStale,
}: {
  trials: TrialSummary[];
  listError: Error | null;
  listIsStale: boolean;
}) {
  const { reason, catalogue } = useCatalogue();
  const statuses = useQueries({
    queries: trials.map((t) => ({
      queryKey: ["expanded", "status", t.trial_id],
      queryFn: () => getStatus(t.trial_id),
      refetchInterval: 2000,
    })),
  });
  const decisions = useQueries({
    queries: trials.map((t) => ({
      queryKey: ["expanded", "decisions", t.trial_id],
      queryFn: () => listDecisions(t.trial_id),
      refetchInterval: 5000,
    })),
  });
  const events = useQueries({
    queries: trials.map((t) => ({
      queryKey: ["expanded", "events", t.trial_id],
      queryFn: () => listEvents(t.trial_id, 30),
      refetchInterval: 10000,
    })),
  });

  const items: ReactNode[] = [];
  if (listError)
    items.push(
      <Alert key="list" tone="bad">
        {listError.message}
        {listIsStale ? " Showing the last saved list; it may be stale." : ""}
      </Alert>,
    );
  trials.forEach((listed, i) => {
    const panel = statuses[i]?.data;
    const failure = statuses[i]?.error ?? decisions[i]?.error;
    const trial = panel?.detail.trial ?? listed;
    const name = trialTitle(trial);
    const warnCodes =
      panel?.latest_decision?.reasons.filter(isAlertReason) ?? [];
    const alertEvents = (events[i]?.data ?? []).filter((e) =>
      isAlertReason(e.type),
    );
    const key = trial.trial_id;
    if (failure && panel)
      items.push(
        <Alert key={`${key}-stale`}>
          <Name>{name}</Name>Could not refresh:{" "}
          {failure.message.replace(/\.?$/, ".")} Showing the last good data from{" "}
          {formatTime(panel.as_of)}; it may be stale.
        </Alert>,
      );
    if (endedWithPosition(trial.state, panel))
      items.push(
        <Alert key={`${key}-held`} tone="bad">
          <Name>{name}</Name>
          {endedWithPositionLabel(trial.state)}. The trial has ended, but a
          position is still held. Stopping does not close a position.
        </Alert>,
      );
    if (trial.state === "FAILED")
      items.push(
        <Alert key={`${key}-failed`} tone="bad">
          <Name>{name}</Name>This trial failed.
        </Alert>,
      );
    if (panel?.detail.execution_status === "UNRESOLVED")
      items.push(
        <Alert key={`${key}-unresolved`} tone="bad">
          <Name>{name}</Name>The result could not be worked out automatically
          and needs a person to review it.
        </Alert>,
      );
    if (trial.reason)
      items.push(
        <Alert key={`${key}-reason`} tone="neutral">
          <Name>{name}</Name>
          <span title={trial.reason}>{reason(trial.reason)}</span>
        </Alert>,
      );
    if (warnCodes.length)
      items.push(
        <Alert key={`${key}-decision`} tone="warn">
          <Name>{name}</Name>
          <span className="font-medium">Latest decision:</span>{" "}
          <ReasonList codes={warnCodes} reason={reason} />
        </Alert>,
      );
    alertEvents.slice(0, 3).forEach((e) =>
      items.push(
        <Alert key={`${key}-event-${e.sequence}`} tone="info">
          <Name>{name}</Name>
          <span title={e.type}>
            {reason(e.type)} ({formatTime(e.created_at)})
          </span>
        </Alert>,
      ),
    );
  });

  const decisionsText = partnerDecisionsText(catalogue?.pending_decisions);
  const decisionsOpen = !!decisionsText?.startsWith("Waiting");

  return (
    <section
      aria-label="Needs your attention"
      data-testid="alerts-strip"
      className={
        items.length || decisionsOpen
          ? "space-y-2 rounded-xl border-2 border-amber-500/60 bg-amber-500/5 p-3"
          : "space-y-2 rounded-xl border p-3"
      }
    >
      <h2 className="text-base font-semibold">Needs your attention</h2>
      {decisionsText && decisionsOpen && (
        <p className="rounded-lg border border-amber-500/60 bg-amber-500/10 p-2 text-sm font-medium text-amber-900">
          {decisionsText}
        </p>
      )}
      {items}
      {!items.length && !decisionsOpen && (
        <p className="text-sm text-muted-foreground">
          Nothing needs your attention right now.
        </p>
      )}
      {decisionsText && !decisionsOpen && (
        <p className="text-xs text-muted-foreground">{decisionsText}</p>
      )}
    </section>
  );
}

function Name({ children }: { children: ReactNode }) {
  return <span className="block text-xs font-semibold">{children}</span>;
}
