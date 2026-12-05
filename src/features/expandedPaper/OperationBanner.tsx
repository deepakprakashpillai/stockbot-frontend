import { Button } from "@/components/ui/button";
import { Alert } from "./parts";
import type { OperationState } from "./useOperation";
import { humanize } from "./presentation";

function step(op: NonNullable<OperationState["op"]>): string {
  if (op.kind === "command")
    return op.commandId
      ? "Waiting for the backend to apply the command"
      : `Sending ${op.body.action.toLowerCase()} request`;
  if (!op.versionId) return "Step 1 of 4: saving the exact strategy version";
  if (!op.trialId) return "Step 2 of 4: creating the approved-policy draft";
  if (!op.commandId) return "Step 3 of 4: requesting start";
  return "Step 4 of 4: waiting for the backend to apply the start";
}

export function OperationBanner({ operation }: { operation: OperationState }) {
  const { op, error, running, canReplay } = operation;
  if (!op && !error) return null;
  const receipt = op?.receipt;
  const settled = receipt && ["APPLIED", "REJECTED"].includes(receipt.status);
  const label = op?.kind === "start" ? "Start" : humanize(op?.body.action);
  return (
    <div className="space-y-2">
      {error && (
        <Alert tone="bad">
          {error}
          {canReplay &&
            " The outcome is uncertain, so the original request was kept. Replaying it uses the same key, so it cannot create a duplicate."}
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
          Applied does not mean fresh quotes or a filled basket.
        </Alert>
      )}
      <div className="flex gap-2">
        {canReplay && !running && (
          <Button size="sm" onClick={operation.replay}>
            Replay same request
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
