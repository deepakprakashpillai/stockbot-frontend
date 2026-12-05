import type { PaperCandle } from "../model2/PaperCandles";

export type SpotTick = { sequence: number; at: number; price: number };

/** The index spot is the one scoped instrument that is an exchange index. */
export function spotKey(keys: string[]): string | null {
  return keys.find((key) => /_INDEX\|/i.test(key)) ?? null;
}

type QuoteField = {
  value?: unknown;
  sequence?: number;
  received_at?: string;
};
/** Reads the last-price observation from one /market-data/quotes item. */
export function tickFromQuote(item: unknown): SpotTick | null {
  const field = (item as { fields?: { last_price?: QuoteField } } | undefined)
    ?.fields?.last_price;
  if (!field) return null;
  const price = Number(field.value);
  const at = Date.parse(field.received_at ?? "") / 1000;
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    !Number.isFinite(at) ||
    typeof field.sequence !== "number"
  )
    return null;
  return { sequence: field.sequence, at, price };
}

/** Adds a tick once (by journal sequence) and keeps candles in time order. */
export function addTick(
  candles: PaperCandle[],
  seen: Set<number>,
  tick: SpotTick,
  bucketSeconds = 60,
): PaperCandle[] {
  if (seen.has(tick.sequence)) return candles;
  seen.add(tick.sequence);
  const time = Math.floor(tick.at / bucketSeconds) * bucketSeconds;
  const next = [...candles];
  const index = next.findIndex((c) => c.time === time);
  if (index === -1) {
    next.push({
      time,
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
    });
    next.sort((a, b) => a.time - b.time);
  } else {
    const c = next[index];
    next[index] = {
      ...c,
      high: Math.max(c.high, tick.price),
      low: Math.min(c.low, tick.price),
      close: tick.price,
    };
  }
  return next.slice(-240);
}
