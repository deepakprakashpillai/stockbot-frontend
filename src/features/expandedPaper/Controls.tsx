import { useState } from "react";
import type { StatusPanel, TrialSummary } from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "./parts";
import { newCommand } from "./operations";
import type { OperationState } from "./useOperation";
import {
  ACTION_LABEL,
  allowedActions,
  stateLabel,
  type LifecycleAction,
} from "./presentation";

const COPY: Record<LifecycleAction, { confirm?: string; reason: string }> = {
  START: { reason: "Begin paper capture" },
  PAUSE: { reason: "Operator pause" },
  RESUME: { reason: "Operator resume" },
  STOP: {
    reason: "Operator stop",
    confirm:
      "Stopping ends the trial for good. A position you are holding stays open; it is not closed by stopping.",
  },
  FLATTEN: {
    reason: "Operator flatten",
    confirm:
      "This asks for the open position to be closed at current prices (simulated). It completes separately from this request, and works while paused.",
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
        <CardTitle>Controls</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {actions.length === 0 ? (
          <Empty>
            No actions are available while the trial is{" "}
            {stateLabel(trial.state).toLowerCase()}.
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
                    ? "Nothing is held to close"
                    : undefined
                }
                onClick={() =>
                  COPY[action].confirm ? setConfirming(action) : submit(action)
                }
              >
                {ACTION_LABEL[action]}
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
                Confirm: {ACTION_LABEL[confirming].toLowerCase()}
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
          Pretend money only; no real orders. A request is only an
          acknowledgment; any trade happens separately.
        </p>
      </CardContent>
    </Card>
  );
}
