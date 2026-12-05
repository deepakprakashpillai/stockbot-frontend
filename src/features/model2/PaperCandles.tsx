export type PaperCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
};
export function PaperCandles({
  candles,
  label = "NIFTY synthetic five-second candlestick chart",
  emptyText = "Start the simulator to receive candles.",
}: {
  candles: PaperCandle[];
  label?: string;
  emptyText?: string;
}) {
  const data = candles.slice(-80);
  const values = data.flatMap((c) => [c.high, c.low]);
  const lo = Math.min(...values),
    hi = Math.max(...values),
    pad = Math.max((hi - lo) * 0.15, 2);
  const min = lo - pad,
    max = hi + pad;
  const y = (p: number) => 28 + ((max - p) / (max - min)) * 290;
  const step = 650 / Math.max(data.length, 20),
    x = (i: number) => 35 + i * step + step / 2;
  const stamp = (t: number) =>
    new Date(t * 1000).toLocaleTimeString("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
  if (!data.length)
    return (
      <div className="flex h-[390px] items-center justify-center text-sm text-muted-foreground">
        {emptyText}
      </div>
    );
  return (
    <svg
      viewBox="0 0 760 370"
      className="h-[390px] w-full"
      role="img"
      aria-label={label}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const price = min + ((max - min) * i) / 4;
        return (
          <g key={i}>
            <line
              x1="25"
              x2="690"
              y1={y(price)}
              y2={y(price)}
              stroke="currentColor"
              opacity="0.08"
            />
            <text
              x="700"
              y={y(price) + 4}
              fill="currentColor"
              opacity="0.5"
              fontSize="11"
            >
              {price.toFixed(1)}
            </text>
          </g>
        );
      })}
      {data.map((c, i) => {
        const color = c.close >= c.open ? "#10b981" : "#f43f5e";
        return (
          <g key={c.time}>
            <title>
              {stamp(c.time)} O {c.open.toFixed(2)} H {c.high.toFixed(2)} L{" "}
              {c.low.toFixed(2)} C {c.close.toFixed(2)}
            </title>
            <line
              x1={x(i)}
              x2={x(i)}
              y1={y(c.high)}
              y2={y(c.low)}
              stroke={color}
            />
            <rect
              x={x(i) - Math.min(step * 0.3, 8)}
              y={Math.min(y(c.open), y(c.close))}
              width={Math.min(step * 0.6, 16)}
              height={Math.max(1, Math.abs(y(c.open) - y(c.close)))}
              fill={color}
            />
            {i % Math.max(1, Math.ceil(data.length / 5)) === 0 && (
              <text
                x={x(i)}
                y="345"
                textAnchor="middle"
                fill="currentColor"
                opacity="0.5"
                fontSize="10"
              >
                {stamp(c.time)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
