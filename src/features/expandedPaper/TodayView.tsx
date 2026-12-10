import { useEffect, useMemo } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { getStatus, listTrials } from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Attention } from "./Attention";
import { Empty } from "./parts";
import { TrialCard } from "./TrialCard";
import type { OperationState } from "./useOperation";
import { remember, remembered } from "./selection";
import { holdsPosition, isCurrent } from "./presentation";

/** What is running today, whether it traded, and what needs a decision. */
export function TodayView({ operation }: { operation: OperationState }) {
  const [params, setParams] = useSearchParams();
  const trials = useQuery({
    queryKey: ["expanded", "trials", "", ""],
    queryFn: () => listTrials({ model: "", index: "" }),
    refetchInterval: 10000,
  });
  const all = useMemo(() => trials.data ?? [], [trials.data]);
  // Older or stopped trials are checked too, so a held position is never hidden.
  const older = all.filter((t) => !isCurrent(t));
  const olderStatus = useQueries({
    queries: older.map((t) => ({
      queryKey: ["expanded", "status", t.trial_id],
      queryFn: () => getStatus(t.trial_id),
      refetchInterval: 30000,
    })),
  });
  const holding = new Set(
    older
      .filter((_, i) => holdsPosition(olderStatus[i]?.data))
      .map((t) => t.trial_id),
  );
  const current = all.filter((t) => isCurrent(t) || holding.has(t.trial_id));

  // The open card: from the address, then this browser, then the first trial.
  const wanted = params.get("session") || remembered();
  const open =
    current.find((t) => t.trial_id === wanted)?.trial_id ??
    (params.get("session") === "" ? undefined : current[0]?.trial_id);
  useEffect(() => {
    if (open) remember(open);
  }, [open]);

  function toggle(trialId: string) {
    setParams(
      (p) => {
        p.set("session", open === trialId ? "" : trialId);
        return p;
      },
      { replace: true },
    );
  }

  return (
    <div className="space-y-4">
      <Attention
        trials={current}
        listError={trials.error}
        listIsStale={!!trials.data}
      />

      <section className="space-y-3" aria-label="Trials today">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Trials today</h2>
          <Button asChild size="sm" variant="outline">
            <Link to="/paper/start">Start a trial</Link>
          </Button>
        </div>
        {current.length ? (
          current.map((t) => (
            <TrialCard
              key={t.trial_id}
              trial={t}
              expanded={open === t.trial_id}
              onToggle={() => toggle(t.trial_id)}
              operation={operation}
            />
          ))
        ) : (
          <Empty>
            {trials.isLoading ? (
              "Loading trials…"
            ) : (
              <>
                Nothing is running today.{" "}
                <Link className="underline" to="/paper/start">
                  Start a trial
                </Link>{" "}
                or see past trials in{" "}
                <Link className="underline" to="/paper/reports">
                  Reports
                </Link>
                .
              </>
            )}
          </Empty>
        )}
      </section>
    </div>
  );
}
