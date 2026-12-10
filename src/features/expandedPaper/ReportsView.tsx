import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listTrials } from "@/api/expandedPaper";
import { DownloadLog } from "./DownloadLog";
import { ModelIndexFilters } from "./Filters";
import { Empty, Pill, ProvenanceBadge } from "./parts";
import { ReportsPanel } from "./ReportsPanel";
import { SessionPanel } from "./SessionPanel";
import { field, remember, remembered, useFilters } from "./selection";
import type { OperationState } from "./useOperation";
import {
  PROVENANCE_TEXT,
  provenanceOf,
  sessionLabel,
  stateLabel,
  trialTitle,
} from "./presentation";

/** Profit and loss by period, past trials and the daily log download. */
export function ReportsView({ operation }: { operation: OperationState }) {
  const { model, index, params, change } = useFilters();
  const trials = useQuery({
    queryKey: ["expanded", "trials", model, index],
    queryFn: () => listTrials({ model, index }),
    refetchInterval: 10000,
  });
  const sessions = useMemo(() => trials.data ?? [], [trials.data]);
  const wanted = params.get("session") || remembered();
  const active = sessions.find((t) => t.trial_id === wanted) ?? sessions[0];
  useEffect(() => {
    if (active) remember(active.trial_id);
  }, [active]);

  const real = sessions.filter((t) => provenanceOf(t) === "REAL_FEED");
  const synthetic = sessions.filter((t) => provenanceOf(t) === "SYNTHETIC");

  return (
    <section className="space-y-4" aria-label="Reports">
      <div className="flex flex-wrap items-end gap-3">
        <ModelIndexFilters model={model} index={index} change={change} />
        <label className="grid min-w-0 flex-1 basis-full gap-1 text-sm sm:basis-[280px]">
          Trial
          <select
            className={`${field} w-full min-w-0`}
            value={active?.trial_id ?? ""}
            onChange={(e) => change("session", e.target.value)}
          >
            {!sessions.length && <option value="">No saved trials</option>}
            {real.length > 0 && (
              <optgroup label={PROVENANCE_TEXT.REAL_FEED.label}>
                {real.map((t) => (
                  <option key={t.trial_id} value={t.trial_id}>
                    {sessionLabel(t)}
                  </option>
                ))}
              </optgroup>
            )}
            {synthetic.length > 0 && (
              <optgroup label={PROVENANCE_TEXT.SYNTHETIC.label}>
                {synthetic.map((t) => (
                  <option key={t.trial_id} value={t.trial_id}>
                    {sessionLabel(t)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>

      {trials.error && (
        <p role="alert" className="text-sm text-destructive">
          {trials.error.message}
        </p>
      )}

      {active ? (
        <div className="space-y-4" key={active.trial_id}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-lg font-semibold">
              {trialTitle(active)}
            </h2>
            <ProvenanceBadge provenance={active.provenance} />
            {active.scope.shadow && <Pill tone="info">Comparison run</Pill>}
            <Pill tone={active.state === "FAILED" ? "bad" : "neutral"}>
              <span title={active.state}>{stateLabel(active.state)}</span>
            </Pill>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
            <p className="text-sm font-medium">Daily log</p>
            <DownloadLog trialId={active.trial_id} />
          </div>
          <ReportsPanel trial={active} trials={sessions} />
          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Full trial view: position, controls, chart and activity
            </summary>
            <div className="mt-3">
              <SessionPanel
                trialId={active.trial_id}
                operation={operation}
                showHeader={false}
              />
            </div>
          </details>
        </div>
      ) : (
        <Empty>
          {trials.isLoading ? "Loading trials…" : "No saved trials match."}
        </Empty>
      )}
    </section>
  );
}
