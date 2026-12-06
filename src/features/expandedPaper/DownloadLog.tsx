import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { downloadAuditCsv } from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Alert } from "./parts";
import { todayIst } from "./presentation";

/** One button that saves a day's full log as a CSV file. */
export function DownloadLog({ trialId }: { trialId: string }) {
  const [day, setDay] = useState(todayIst());
  const csv = useMutation({
    mutationFn: () => downloadAuditCsv(trialId, day),
    onSuccess: (file) => {
      const url = URL.createObjectURL(file.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
      <input
        type="date"
        aria-label="Day to download"
        title="Day to download"
        className="rounded-md border bg-background p-1.5 text-sm"
        value={day}
        onChange={(e) => setDay(e.target.value)}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={!day || csv.isPending}
        onClick={() => csv.mutate()}
      >
        {csv.isPending ? "Preparing…" : "Download log (CSV)"}
      </Button>
      {csv.data && (
        <span
          className="text-xs text-muted-foreground"
          title={`SHA-256 ${csv.data.sha256 ?? "not provided"}`}
        >
          Saved {csv.data.filename} · {csv.data.rows ?? "?"} rows
        </span>
      )}
      {csv.error && <Alert tone="bad">{csv.error.message}</Alert>}
    </div>
  );
}
