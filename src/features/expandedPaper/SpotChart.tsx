import { useEffect, useRef, useState } from "react";
import { authenticatedFetch } from "@/api/client";
import { getRuntimeConfig } from "@/lib/config";
import { PaperCandles, type PaperCandle } from "../model2/PaperCandles";
import { addTick, spotKey, tickFromQuote } from "./spotCandles";
import { indexLabel } from "./presentation";

/**
 * The expanded API publishes no candle history, so this chart is built only
 * from real last-price observations this browser reads while it is open. It is
 * not a backend candle series and starts empty after a reload.
 */
export function SpotChart({
  index,
  fixture,
  keys,
}: {
  index: string;
  fixture: boolean;
  keys: string[];
}) {
  const key = spotKey(keys);
  const [candles, setCandles] = useState<PaperCandle[]>([]);
  const [error, setError] = useState("");
  const seen = useRef(new Set<number>());

  useEffect(() => {
    seen.current = new Set();
    setCandles([]);
    if (!key || fixture) return;
    let stopped = false;
    async function poll() {
      try {
        const response = await authenticatedFetch(
          `${getRuntimeConfig().apiBaseUrl}/api/v1/market-data/quotes?instrument_keys=${encodeURIComponent(key!)}`,
        );
        if (!response.ok)
          throw new Error(`Quote request failed (${response.status}).`);
        const data = (await response.json()) as { items?: unknown[] };
        const tick = tickFromQuote(data.items?.[0]);
        if (tick && !stopped)
          setCandles((current) => addTick(current, seen.current, tick));
        if (!stopped) setError("");
      } catch (failure) {
        if (!stopped)
          setError(
            failure instanceof Error ? failure.message : "Quotes unavailable.",
          );
      }
    }
    void poll();
    const timer = setInterval(() => void poll(), 5000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [key, fixture]);

  const note = fixture
    ? "This is a synthetic fixture session, so there is no market price series to chart."
    : !key
      ? "This session's feed scope has no index spot instrument, so there is nothing to chart."
      : "One-minute candles built from last-price readings this browser takes every 5 seconds while the page is open. Not a backend candle history; it starts empty after a reload.";
  return (
    <div className="space-y-2">
      <PaperCandles
        candles={candles}
        label={`${indexLabel(index)} one-minute spot candlestick chart`}
        emptyText={
          fixture || !key
            ? "No spot chart available."
            : "Waiting for spot readings…"
        }
      />
      <p className="text-xs text-muted-foreground">{note}</p>
      {error && (
        <p role="status" className="text-xs text-amber-700">
          {error}
        </p>
      )}
    </div>
  );
}
