import type { PaperCandle } from "./PaperCandles";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authenticatedFetch } from "@/api/client";
import { getRuntimeConfig } from "@/lib/config";
import { Button } from "@/components/ui/button";
export type SimulationStatus = {
  candles?: PaperCandle[];
  session_id?: string;
  stage: string;
  message: string;
  running: boolean;
  connected: boolean;
  ticks: number;
  clock?: string;
  position?: string;
  last_packet_at?: string;
  quotes?: { key: string; bid_price: string; ask_price: string }[];
};
export function ControlledPaperTest() {
  const client = useQueryClient();
  const [, setParams] = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const base = `${getRuntimeConfig().apiBaseUrl}/api/v1/ui-test`;
  const status = useQuery({
    queryKey: ["controlled-paper-test"],
    queryFn: async () => {
      const r = await authenticatedFetch(base);
      if (!r.ok) throw new Error("Simulator unavailable");
      return r.json() as Promise<SimulationStatus>;
    },
    refetchInterval: 1000,
  });
  useEffect(() => {
    if (status.data?.session_id)
      setParams({ session: status.data.session_id }, { replace: true });
  }, [status.data?.session_id, setParams]);
  async function action(name: string) {
    setBusy(true);
    setError("");
    try {
      const r = await authenticatedFetch(`${base}/${name}`, { method: "POST" });
      if (!r.ok)
        throw new Error(
          (await r.json()).error?.message || "Simulator command rejected",
        );
      await client.invalidateQueries();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Simulator command failed");
    } finally {
      setBusy(false);
    }
  }
  const s = status.data;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 px-4 py-3">
      <div>
        <p className="text-sm font-medium">
          Synthetic upstream{" "}
          <span className="ml-2 text-xs text-muted-foreground">
            {s?.connected ? "● Receiving" : "○ Offline"} · {s?.ticks ?? 0}{" "}
            packets
          </span>
        </p>
        <p className="text-xs text-muted-foreground">
          {s?.clock
            ? new Date(s.clock).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              }) + " IST"
            : "Independent test database · no real orders"}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy || !s || s.running}
          onClick={() => void action("start")}
        >
          Start continuous feed
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !s?.running}
          onClick={() => void action(s?.connected ? "disconnect" : "reconnect")}
        >
          {s?.connected ? "Disconnect feed" : "Reconnect feed"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !s?.connected || s.position !== "OPEN"}
          onClick={() => void action("target")}
        >
          Move to target
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy || !s?.running}
          onClick={() => void action("stop")}
        >
          Stop simulator
        </Button>
      </div>
      {(error || status.error || s?.stage === "FAILED") && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error || status.error?.message || s?.message}
        </p>
      )}
      <details className="w-full text-xs text-muted-foreground">
        <summary>How to test</summary>
        <p className="mt-2">
          Start the feed, then Start session. Entry is attempted after about 10
          seconds on the test clock. Use Move to target to test expiry-day exit,
          or disconnect, reconnect and explicitly Resume. Chart candles
          aggregate synthetic spot quotes into 5-second bars; strategy entry
          uses separate completed 5-minute test bars. The normal feed status
          uses the real calendar.
        </p>
      </details>
    </div>
  );
}
