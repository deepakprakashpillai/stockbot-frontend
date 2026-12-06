import { useQuery } from "@tanstack/react-query";
import { getStatus, listDecisions, listEvents } from "@/api/expandedPaper";
import { Alert, ReasonList } from "./parts";
import { useCatalogue } from "./useCatalogue";
import {
  formatTime,
  humanize,
  isAlertReason,
  partnerDecisionsText,
} from "./presentation";

/**
 * One strip that is always visible: list problems, stale data, session
 * warnings, alerts and the state of the partner's pending decisions.
 * It shares queries with the session view, so it adds no extra requests.
 */
export function AlertsStrip({
  trialId,
  listError,
  listIsStale,
}: {
  trialId: string | undefined;
  listError: Error | null;
  listIsStale: boolean;
}) {
  const { reason, catalogue } = useCatalogue();
  const status = useQuery({
    queryKey: ["expanded", "status", trialId],
    queryFn: () => getStatus(trialId!),
    refetchInterval: 2000,
    enabled: !!trialId,
  });
  const decisions = useQuery({
    queryKey: ["expanded", "decisions", trialId],
    queryFn: () => listDecisions(trialId!),
    refetchInterval: 5000,
    enabled: !!trialId,
  });
  const events = useQuery({
    queryKey: ["expanded", "events", trialId],
    queryFn: () => listEvents(trialId!, 30),
    refetchInterval: 10000,
    enabled: !!trialId,
  });
  const panel = status.data;
  const failure = status.error ?? decisions.error;
  const trial = panel?.detail.trial;
  const latest = panel?.latest_decision;
  const warnCodes = latest?.reasons.filter(isAlertReason) ?? [];
  const alertEvents = (events.data ?? []).filter((e) => isAlertReason(e.type));
  const decisionsText = partnerDecisionsText(catalogue?.pending_decisions);
  const decisionsOpen = !!decisionsText?.includes("still open");

  return (
    <div className="space-y-2" data-testid="alerts-strip">
      {listError && (
        <Alert tone="bad">
          {listError.message}
          {listIsStale ? " Showing the last saved list; it may be stale." : ""}
        </Alert>
      )}
      {failure && panel && (
        <Alert>
          Could not refresh: {failure.message.replace(/\.?$/, ".")} Showing the
          last good data from {formatTime(panel.as_of)}; it may be stale.
        </Alert>
      )}
      {trial?.state === "FAILED" && (
        <Alert tone="bad">This session failed.</Alert>
      )}
      {trial?.reason && <Alert tone="neutral">{humanize(trial.reason)}</Alert>}
      {warnCodes.length > 0 && (
        <Alert tone="warn">
          <span className="font-medium">Latest decision:</span>{" "}
          <ReasonList codes={warnCodes} reason={reason} />
        </Alert>
      )}
      {alertEvents.slice(0, 3).map((e) => (
        <Alert key={e.sequence} tone="info">
          <span title={e.type}>
            {reason(e.type)} ({formatTime(e.created_at)})
          </span>
        </Alert>
      ))}
      {decisionsText && (
        <p
          className={
            decisionsOpen
              ? "rounded-lg border border-amber-500/60 bg-amber-500/10 p-2 text-sm font-medium text-amber-900"
              : "text-xs text-muted-foreground"
          }
        >
          {decisionsText}
        </p>
      )}
    </div>
  );
}
