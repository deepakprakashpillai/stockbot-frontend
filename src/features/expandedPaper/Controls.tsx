import { useState } from "react";
import type { StatusPanel, TrialSummary } from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "./parts";
import { newCommand } from "./operations";
import type { OperationState } from "./useOperation";
import { allowedActions, type LifecycleAction } from "./presentation";

const COPY: Record<
  LifecycleAction,
  { label: string; confirm?: string; reason: string }
> = {
  START: { label: "Start", reason: "Begin paper capture" },
  PAUSE: { label: "Pause", reason: "Operator pause" },
  RESUME: { label: "Resume", reason: "Operator resume" },
  STOP: {
    label: "Stop",
    reason: "Operator stop",
    confirm:
      "Stop ends the session for good. A held position stays held and is not closed by stopping.",
  },
  FLATTEN: {
    label: "Flatten",
    reason: "Operator flatten",
    confirm:
      "Flatten queues a simulated close of the open position at available quotes. It completes separately from this request, and works while paused.",
  },
};

export function Controls({
  trial,
  panel,
  operation,
}: {
  trial: TrialSummary;
  panel: StatusPanel;
  operation: OperationState;
}) {
  const [confirming, setConfirming] = useState<LifecycleAction | null>(null);
  const actions = allowedActions(trial.state);
  const busy = operation.running || operation.canReplay;
  const holding = !!panel.detail.position;
  function submit(action: LifecycleAction) {
    setConfirming(null);
    operation.run(
      newCommand(trial.trial_id, action, trial.revision, COPY[action].reason),
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Operator controls</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {actions.length === 0 ? (
          <Empty>
            No actions are available while the session is{" "}
            {trial.state.toLowerCase()}.
          </Empty>
        ) : (
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <Button
                key={action}
                size="sm"
                variant={
                  action === "FLATTEN" || action === "STOP"
                    ? "outline"
                    : "default"
                }
                disabled={busy || (action === "FLATTEN" && !holding)}
                title={
                  action === "FLATTEN" && !holding
                    ? "Nothing is held to flatten"
                    : undefined
                }
                onClick={() =>
                  COPY[action].confirm ? setConfirming(action) : submit(action)
                }
              >
                {COPY[action].label}
              </Button>
            ))}
          </div>
        )}
        {confirming && (
          <div
            role="alertdialog"
            className="rounded-lg border border-amber-500/60 p-3"
          >
            <p>{COPY[confirming].confirm}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={() => submit(confirming)}>
                Confirm {COPY[confirming].label.toLowerCase()}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirming(null)}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Revision {trial.revision}. A saved command is an acknowledgment, not a
          fill. Pretend money only; no real orders.
        </p>
      </CardContent>
    </Card>
  );
}
