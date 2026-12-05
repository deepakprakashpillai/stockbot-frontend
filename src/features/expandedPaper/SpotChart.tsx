import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCandles } from "@/api/expandedPaper";
import { PaperCandles, type PaperCandle } from "../model2/PaperCandles";
import { Alert } from "./parts";
import { indexLabel, todayIst } from "./presentation";

const DAY = 86_400_000;
const addDays = (day: string, delta: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + delta * DAY)
    .toISOString()
    .slice(0, 10);

/** Committed provider bars for the session's prepared spot or VIX instrument. */
export function SpotChart({
  trialId,
  index,
}: {
  trialId: string;
  index: string;
}) {
  const today = todayIst();
  const [series, setSeries] = useState<"SPOT" | "VIX">("SPOT");
  const [days, setDays] = useState(1);
  const from = addDays(today, -(days - 1));
  const query = useQuery({
    queryKey: ["expanded", "candles", trialId, series, from, today],
    queryFn: () => getCandles(trialId, from, today, series),
    refetchInterval: 30000,
  });
  const page = query.data;
  const candles: PaperCandle[] = (page?.items ?? []).map((c) => ({
    time: Date.parse(c.start) / 1000,
    open: Number(c.open),
    high: Number(c.high),
    low: Number(c.low),
    close: Number(c.close),
  }));
  const none = page && page.instrument_key === null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-3 text-sm">
        <label className="flex items-center gap-1">
          Series
          <select
            className="rounded-md border bg-background p-1"
            value={series}
            onChange={(e) => setSeries(e.target.value as "SPOT" | "VIX")}
          >
            <option value="SPOT">{indexLabel(index)} spot</option>
            <option value="VIX">India VIX</option>
          </select>
        </label>
        <label className="flex items-center gap-1">
          Days
          <select
            className="rounded-md border bg-background p-1"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            {[1, 3, 7, 31].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
      {query.error && <Alert tone="bad">{query.error.message}</Alert>}
      <PaperCandles
        candles={candles}
        label={`${indexLabel(index)} ${series.toLowerCase()} candlestick chart`}
        emptyText={
          none
            ? "This session has no market preparation, so there are no bars."
            : query.isLoading
              ? "Loading candles…"
              : "No completed bars in this range yet."
        }
      />
      <p className="text-xs text-muted-foreground">
        Committed provider-completed bars (latest revision per bar, IST). Bars
        are never invented.
        {page?.truncated
          ? " The range was capped; older bars are not shown."
          : ""}
        {page && page.incomplete_bars_skipped > 0
          ? ` ${page.incomplete_bars_skipped} incomplete bar${page.incomplete_bars_skipped === 1 ? "" : "s"} skipped.`
          : ""}
      </p>
    </div>
  );
}
