import { Button } from "@/components/ui/button";
import { Alert } from "./parts";
import type { OperationState } from "./useOperation";
import { ACTION_LABEL, humanize } from "./presentation";

function step(op: NonNullable<OperationState["op"]>): string {
  if (op.kind === "command")
    return op.commandId
      ? "Waiting for the system to carry it out"
      : `Sending: ${ACTION_LABEL[op.body.action].toLowerCase()}`;
  if (!op.versionId) return "Starting (1 of 4): saving the strategy";
  if (!op.trialId) return "Starting (2 of 4): creating the session";
  if (!op.commandId) return "Starting (3 of 4): asking it to start";
  return "Starting (4 of 4): waiting for it to begin";
}

export function OperationBanner({ operation }: { operation: OperationState }) {
  const { op, error, running, canReplay } = operation;
  if (!op && !error) return null;
  const receipt = op?.receipt;
  const settled = receipt && ["APPLIED", "REJECTED"].includes(receipt.status);
  const label =
    op?.kind === "start" ? "Start" : op ? ACTION_LABEL[op.body.action] : "";
  return (
    <div className="space-y-2">
      {error && (
        <Alert tone="bad">
          {error}
          {canReplay &&
            " We could not tell whether it went through. Sending it again is safe and cannot create a duplicate."}
        </Alert>
      )}
      {op && !settled && (running || canReplay) && (
        <Alert tone="info">{step(op)}…</Alert>
      )}
      {settled && receipt && (
        <Alert tone={receipt.status === "APPLIED" ? "good" : "bad"}>
          {label} {receipt.status === "APPLIED" ? "applied" : "rejected"}.
          {receipt.result
            ? ` ${Object.entries(receipt.result)
                .filter(
                  ([, v]) => typeof v === "string" || typeof v === "number",
                )
                .map(([k, v]) => `${humanize(k)}: ${humanize(v)}`)
                .join(" · ")}`
            : ""}{" "}
          Applied means the request was accepted; trades happen separately.
        </Alert>
      )}
      <div className="flex gap-2">
        {canReplay && !running && (
          <Button size="sm" onClick={operation.replay}>
            Send again
          </Button>
        )}
        {!running && (settled || error) && (
          <Button size="sm" variant="ghost" onClick={operation.dismiss}>
            Dismiss
          </Button>
        )}
      </div>
    </div>
  );
}
