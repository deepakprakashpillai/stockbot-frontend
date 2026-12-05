import { expect, it } from "vitest";
import { addTick, spotKey, tickFromQuote } from "./spotCandles";

it("finds the index spot among scoped instruments", () => {
  expect(spotKey(["NSE_FO|1", "NSE_INDEX|Nifty 50"])).toBe(
    "NSE_INDEX|Nifty 50",
  );
  expect(spotKey(["NSE_FO|1"])).toBeNull();
});

it("reads a last-price observation and ignores unusable quotes", () => {
  const item = {
    fields: {
      last_price: {
        value: "24010.5",
        sequence: 7,
        received_at: "2026-12-05T04:00:10Z",
      },
    },
  };
  expect(tickFromQuote(item)).toEqual({
    sequence: 7,
    at: Date.parse("2026-12-05T04:00:10Z") / 1000,
    price: 24010.5,
  });
  expect(tickFromQuote({ fields: {} })).toBeNull();
});

it("builds one-minute candles once per journal sequence", () => {
  const seen = new Set<number>();
  const base = Date.parse("2026-12-05T04:00:00Z") / 1000;
  let candles = addTick([], seen, { sequence: 1, at: base + 5, price: 100 });
  candles = addTick(candles, seen, { sequence: 2, at: base + 20, price: 105 });
  candles = addTick(candles, seen, { sequence: 3, at: base + 40, price: 98 });
  candles = addTick(candles, seen, { sequence: 3, at: base + 41, price: 1 });
  candles = addTick(candles, seen, { sequence: 4, at: base + 70, price: 99 });
  expect(candles).toEqual([
    { time: base, open: 100, high: 105, low: 98, close: 98 },
    { time: base + 60, open: 99, high: 99, low: 99, close: 99 },
  ]);
});
