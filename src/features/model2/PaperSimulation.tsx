import { PaperCandles } from "./PaperCandles";
import {
  ControlledPaperTest,
  type SimulationStatus,
} from "./ControlledPaperTest";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { authenticatedFetch } from "@/api/client";
import { getRuntimeConfig } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any>; // The backend currently publishes these responses as open objects.
type Setup = { entry_session: string; expiry: string; trial_create: Obj };
const base = () => `${getRuntimeConfig().apiBaseUrl}/api/v1`;
class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
async function request<T>(path: string, body?: Obj, key?: string): Promise<T> {
  const response = await authenticatedFetch(
    `${base()}${path}`,
    body
      ? {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(key ? { "Idempotency-Key": key } : {}),
          },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new HttpError(
      typeof data.detail === "string"
        ? data.detail
        : data.error?.message || `Request failed (${response.status}).`,
      response.status,
    );
  return data as T;
}
async function collection(path: string): Promise<Obj[]> {
  let cursor: string | null = null;
  const items: Obj[] = [];
  do {
    const page: Obj = await request(
      `${path}${path.includes("?") ? "&" : "?"}limit=200${cursor ? `&after=${encodeURIComponent(cursor)}` : ""}`,
    );
    items.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return items;
}
const label = (s: unknown) => String(s ?? "—").replaceAll("_", " ");
const time = (s: unknown) =>
  typeof s === "string" && !Number.isNaN(Date.parse(s))
    ? new Intl.DateTimeFormat("en-IN", {
        dateStyle: "medium",
        timeStyle: "medium",
        timeZone: "Asia/Kolkata",
      }).format(new Date(s)) + " IST"
    : "Not yet";
const money = (s: unknown) => (s == null ? "Unavailable" : `₹${String(s)}`);
const pendingKey = "stockbot-paper-pending";
type Pending = {
  path: string;
  body: Obj;
  key: string;
  commandId?: string;
  kind: "create" | "command";
};

export function PaperSimulation() {
  const client = useQueryClient();
  const simulation = useQuery<SimulationStatus>({
    queryKey: ["controlled-paper-test"],
    queryFn: () => request<SimulationStatus>("/ui-test"),
    enabled: false,
  });
  const [params, setParams] = useSearchParams();
  const selected = params.get("session");
  const [setupIndex, setSetupIndex] = useState(0);
  const [readiness, setReadiness] = useState<Obj | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState<Pending | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(pendingKey) || "null");
    } catch {
      return null;
    }
  });
  const setups = useQuery({
    queryKey: ["paper-setups"],
    queryFn: () =>
      request<{ items: Setup[] }>(
        "/live-algorithms/model2_overnight_iron_condor/paper-setups",
      ),
    refetchInterval: 30000,
  });
  const sessions = useQuery({
    queryKey: ["paper-sessions"],
    queryFn: async () => {
      const rows = await collection("/live-trials");
      const details = await Promise.all(
        rows.map((row) => request<Obj>(`/live-trials/${row.id}`)),
      );
      return details.filter(
        (row) => row.definition?.algorithm?.model2_provisional,
      );
    },
    refetchInterval: 10000,
  });
  const detail = useQuery({
    queryKey: ["paper-session", selected],
    queryFn: () => request<Obj>(`/live-trials/${selected}`),
    enabled: !!selected,
    refetchInterval: 5000,
  });
  const positions = useQuery({
    queryKey: ["paper-positions", selected],
    queryFn: () => collection(`/live-trials/${selected}/positions`),
    enabled: !!selected,
    refetchInterval: 5000,
  });
  const report = useQuery({
    queryKey: ["paper-report", selected],
    queryFn: () => request<Obj>(`/live-trials/${selected}/report`),
    enabled: !!selected,
    refetchInterval: 5000,
  });
  const intents = useQuery({
    queryKey: ["paper-intents", selected],
    queryFn: () => collection(`/live-trials/${selected}/intents`),
    enabled: !!selected,
    refetchInterval: 5000,
  });
  const decisions = useQuery({
    queryKey: ["paper-decisions", selected],
    enabled: !!selected,
    refetchInterval: 2000,
    queryFn: async () => {
      const rows: Obj[] = [];
      let cursor: number[] | null = null;
      do {
        const page: Obj = await request(
          `/live-trials/${selected}/decisions?limit=200${cursor ? `&after_sequence=${cursor[0]}&after_ordinal=${cursor[1]}` : ""}`,
        );
        rows.push(...(page.items || []));
        cursor = page.next_cursor;
      } while (cursor);
      return rows.slice(-100);
    },
  });
  useEffect(() => {
    if (!selected && sessions.data?.length)
      setParams(
        { session: sessions.data[sessions.data.length - 1].id },
        { replace: true },
      );
  }, [selected, sessions.data, setParams]);
  const setup = setups.data?.items[setupIndex];
  const trial = detail.data;
  const paper = report.data?.paper;
  const gaps: Obj[] = trial?.gaps || [];
  const unacknowledged = gaps.filter((g) => !g.acknowledged);
  const savePending = (p: Pending | null) => {
    setPending(p);
    if (p) localStorage.setItem(pendingKey, JSON.stringify(p));
    else localStorage.removeItem(pendingKey);
  };
  async function perform(p: Pending) {
    setBusy(true);
    setMessage("");
    savePending(p);
    let current = p;
    try {
      if (p.kind === "create") {
        const result = await request<Obj>(p.path, p.body, p.key);
        savePending(null);
        setParams({ session: result.id });
        setMessage("Session created. Start it when you are ready.");
      } else {
        if (!p.commandId) {
          const accepted = await request<Obj>(p.path, p.body, p.key);
          current = { ...p, commandId: accepted.id };
          savePending(current);
        }
        let result: Obj | undefined;
        for (let i = 0; i < 30; i++) {
          result = await request<Obj>(
            `/live-trial-commands/${current.commandId}`,
          );
          if (["APPLIED", "REJECTED"].includes(result.status)) break;
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        if (!result || !["APPLIED", "REJECTED"].includes(result.status)) {
          setMessage(
            "Command is still processing. Check its status again before sending another command.",
          );
        } else {
          savePending(null);
          setMessage(
            result.status === "APPLIED"
              ? `${label(result.command)} applied.`
              : `Command rejected: ${label(result.result?.reason || "No reason provided")}. Refresh the session before trying again.`,
          );
        }
      }
    } catch (error) {
      if (
        error instanceof HttpError &&
        error.status >= 400 &&
        error.status < 500 &&
        !current.commandId
      ) {
        savePending(null);
        setMessage(`${error.message} Refresh the session before trying again.`);
      } else {
        setMessage(
          `${error instanceof Error ? error.message : "Request failed"} You can retry the same request safely.`,
        );
      }
    } finally {
      setBusy(false);
      await client.invalidateQueries({ queryKey: ["paper-session"] });
      await client.invalidateQueries({ queryKey: ["paper-sessions"] });
      await client.invalidateQueries({ queryKey: ["paper-report"] });
    }
  }
  async function check() {
    if (!setup) return;
    setBusy(true);
    setMessage("");
    try {
      setReadiness(await request("/live-trials/preflight", setup.trial_create));
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Readiness check failed");
    } finally {
      setBusy(false);
    }
  }
  function command(action: string) {
    if (!trial || pending) return;
    void perform({
      kind: "command",
      path: `/live-trials/${trial.id}/commands`,
      body: {
        command: action,
        expected_revision: trial.revision,
        acknowledged_gap_ids:
          action === "RESUME" ? unacknowledged.map((g) => g.id) : [],
      },
      key: crypto.randomUUID(),
    });
  }
  const isTest = import.meta.env.VITE_UI_TEST === "1";
  const feed = isTest
    ? simulation.data?.connected
      ? "RECEIVING"
      : "DISCONNECTED"
    : trial?.feed?.status;
  const history = decisions.data?.length
    ? decisions.data.slice().reverse()
    : trial?.latest_decision
      ? [trial.latest_decision]
      : [];
  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-muted-foreground">
            MODEL 2 · NIFTY OVERNIGHT {isTest && "· SYNTHETIC DATA"}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Provisional paper simulation
          </h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link to="/paper/models">Other paper models</Link>
          </Button>
          {trial?.state === "CREATED" && (
            <Button
              disabled={busy || !!pending}
              onClick={() => command("START")}
            >
              Start session
            </Button>
          )}
          {trial?.effective_state === "PAUSED" && (
            <Button
              disabled={
                busy ||
                !!pending ||
                (unacknowledged.length > 0 && feed !== "RECEIVING")
              }
              onClick={() => command("RESUME")}
            >
              Resume and acknowledge gaps
            </Button>
          )}
        </div>
      </header>
      {isTest && <ControlledPaperTest />}
      {message && (
        <div
          role="status"
          className="rounded-lg border bg-muted px-4 py-2 text-sm"
        >
          {message}
        </div>
      )}
      {pending && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 p-3 text-sm"
        >
          <span>Previous request outcome unconfirmed.</span>
          <Button
            size="sm"
            disabled={busy}
            onClick={() => void perform(pending)}
          >
            {pending.commandId ? "Check command status" : "Retry request"}
          </Button>
        </div>
      )}
      {(detail.error || sessions.error) && (
        <p role="alert" className="text-sm text-destructive">
          {detail.error?.message || sessions.error?.message}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric
          title="Session"
          value={label(trial?.effective_state ?? "NOT STARTED")}
          detail={trial?.reason ? label(trial.reason) : "No real orders"}
        />
        <Metric
          title={isTest ? "Simulator feed" : "Market feed"}
          value={label(feed ?? "WAITING")}
          detail={
            isTest
              ? `${simulation.data?.ticks ?? 0} packets received`
              : `Last quote: ${time(trial?.feed?.last_update_at)}`
          }
        />
        <Metric
          title="Realized P&L"
          value={money(paper?.realized_net)}
          detail={
            paper
              ? `Fees ${money(paper.costs)} · ${paper.reconciled ? "Reconciled" : "Not reconciled"}`
              : "Waiting for a session"
          }
        />
        <Metric
          title="Position"
          value={
            positions.data?.find((p) => p.status === "UNRESOLVED")
              ? "UNRESOLVED"
              : positions.data?.find((p) => p.status === "OPEN")
                ? "OPEN"
                : positions.data?.length
                  ? "CLOSED"
                  : "NO TRADE"
          }
          detail={
            trial?.latest_decision
              ? label(trial.latest_decision.type)
              : "Waiting for entry conditions"
          }
        />
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,1fr)]">
        <Card className="gap-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>NIFTY 50</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {isTest
                  ? "Synthetic spot · 5-second candles · IST"
                  : "Paper market view"}
              </p>
            </div>
            <span className="text-sm font-mono">
              {simulation.data?.candles?.at(-1)?.close.toFixed(2) ?? "—"}
            </span>
          </CardHeader>
          <CardContent className="px-2">
            {isTest ? (
              <div>
                {trial?.state === "CREATED" && (
                  <p className="mx-4 rounded-md bg-primary/5 px-3 py-2 text-sm text-primary">
                    Waiting to start — click Start session above to advance the
                    market clock.
                  </p>
                )}
                <PaperCandles candles={simulation.data?.candles ?? []} />
              </div>
            ) : (
              <div className="flex h-[390px] items-center justify-center px-6 text-sm text-muted-foreground">
                Live candle history is not exposed by the current paper-session
                API.
              </div>
            )}
          </CardContent>
          <div className="flex flex-wrap gap-4 border-t px-6 pt-3 text-xs text-muted-foreground">
            <span>One lot</span>
            <span>200-point wings</span>
            <span>Entry 15:20 / retry 15:25 IST</span>
            <span>Expiry-eve strategy</span>
          </div>
        </Card>
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>Strategy decisions</CardTitle>
          </CardHeader>
          <CardContent className="max-h-[450px] space-y-3 overflow-y-auto">
            {decisions.error && (
              <p role="alert" className="text-sm">
                Decision history unavailable: {decisions.error.message}
              </p>
            )}
            {!history.length ? (
              <div className="py-8 text-sm text-muted-foreground">
                <p>No decision recorded yet.</p>
                <p className="mt-2">
                  {trial?.state === "CREATED"
                    ? "Click Start session to begin evaluating entry conditions."
                    : "Waiting for completed entry bars and an eligible basket."}
                </p>
              </div>
            ) : (
              history.map((d: Obj, i: number) => (
                <div
                  key={`${d.sequence}-${d.ordinal}-${i}`}
                  className="border-l-2 border-primary/40 pl-3"
                >
                  <p className="text-sm font-medium">{label(d.type)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {(d.reasons || []).map(label).join(" · ") ||
                      "No reason recorded"}
                  </p>
                  <details className="mt-1 text-xs text-muted-foreground">
                    <summary>Evidence · #{d.sequence}</summary>
                    <pre className="mt-2 overflow-auto whitespace-pre-wrap">
                      {JSON.stringify(
                        {
                          inputs: d.inputs,
                          features: d.features,
                          outputs: d.outputs,
                        },
                        null,
                        2,
                      )}
                    </pre>
                  </details>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      <Card className="gap-3">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Trades</CardTitle>
          <span className="text-xs text-muted-foreground">
            {positions.data?.length ?? 0} positions
          </span>
        </CardHeader>
        <CardContent className="space-y-3">
          {positions.error ? (
            <p role="alert">Positions unavailable: {positions.error.message}</p>
          ) : !positions.data?.length ? (
            <p className="py-4 text-sm text-muted-foreground">
              No simulated positions yet. Entry and skip reasons appear in
              Strategy decisions.
            </p>
          ) : (
            positions.data.map((p) => (
              <div key={p.id} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-sm">
                    {label(p.status)}{" "}
                    {p.status === "UNRESOLVED" &&
                      "· Settlement or exit requires attention"}
                  </p>
                  <p className="text-sm">
                    Realized net {money(p.realized_net)}
                  </p>
                </div>
                <details className="mt-2 text-xs text-muted-foreground">
                  <summary>Position and leg details</summary>
                  <p className="mt-2 break-all">
                    {p.id} · Gross {money(p.realized_gross)}
                  </p>
                  {[p.entry_intent_id, p.exit_intent_id]
                    .filter(Boolean)
                    .map((id) => {
                      const intent = intents.data?.find((x) => x.id === id);
                      return (
                        <div key={id} className="mt-2">
                          <p>
                            {label(intent?.action)} · {label(intent?.state)}
                          </p>
                          <pre className="overflow-auto whitespace-pre-wrap">
                            {JSON.stringify(intent?.legs ?? [], null, 2)}
                          </pre>
                        </div>
                      );
                    })}
                </details>
              </div>
            ))
          )}
        </CardContent>
      </Card>
      {(gaps.length > 0 || trial?.effective_state === "PAUSED") && (
        <Card className="gap-3 border-amber-500/40">
          <CardHeader>
            <CardTitle>Recovery required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              Reconnect the feed, then explicitly resume. An open basket will be
              closed using qualifying quotes.
            </p>
            {gaps.map((g) => (
              <details key={g.id}>
                <summary>
                  {label(g.cause)} ·{" "}
                  {g.acknowledged ? "Acknowledged" : "Not acknowledged"}
                </summary>
                <p className="mt-2 break-all">Gap ID: {g.id}</p>
                <p>
                  {time(g.started_at)} →{" "}
                  {g.ended_at ? time(g.ended_at) : "End not recorded"}
                </p>
              </details>
            ))}
          </CardContent>
        </Card>
      )}
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Session setup & saved sessions
        </summary>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div className="space-y-3">
            <p className="text-sm font-medium">Start a paper session</p>
            {setups.error ? (
              <p role="alert">{setups.error.message}</p>
            ) : !setups.data?.items.length ? (
              <p className="text-sm text-muted-foreground">
                {isTest
                  ? "Use Start continuous feed above to create a test session."
                  : "No prepared expiry setup is available."}
              </p>
            ) : (
              <>
                <label htmlFor="setup" className="text-xs">
                  Available setup
                </label>
                <select
                  id="setup"
                  className="w-full rounded-md border bg-background p-2 text-sm"
                  value={setupIndex}
                  onChange={(e) => {
                    setSetupIndex(Number(e.target.value));
                    setReadiness(null);
                  }}
                >
                  {setups.data.items.map((s, i) => (
                    <option key={i} value={i}>
                      Entry {s.entry_session} · Expiry {s.expiry} (IST)
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={busy || !!pending}
                    onClick={() => void check()}
                  >
                    Check readiness
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || !!pending || !readiness?.ready}
                    onClick={() =>
                      setup &&
                      void perform({
                        kind: "create",
                        path: "/live-trials",
                        body: setup.trial_create,
                        key: crypto.randomUUID(),
                      })
                    }
                  >
                    Create session
                  </Button>
                </div>
              </>
            )}
            {readiness && (
              <div className="text-sm">
                <strong>
                  {readiness.ready ? "Ready to create" : "Not ready"}
                </strong>
                {(readiness.blockers || []).map((x: string) => (
                  <p key={x}>Blocker: {label(x)}</p>
                ))}
                {(readiness.warnings || []).map((x: string) => (
                  <p key={x}>Note: {label(x)}</p>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-3">
            <label htmlFor="session" className="text-sm font-medium">
              Saved sessions
            </label>
            <select
              id="session"
              className="w-full rounded-md border bg-background p-2 text-sm"
              value={selected || ""}
              onChange={(e) => setParams({ session: e.target.value })}
            >
              <option value="" disabled>
                Select session
              </option>
              {sessions.data
                ?.slice()
                .reverse()
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {label(s.effective_state)} · {s.id}
                  </option>
                ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Sessions remain saved after closing the browser.
            </p>
          </div>
        </div>
      </details>
      <details className="rounded-lg border p-4">
        <summary className="cursor-pointer text-sm font-medium">
          Account & technical details
        </summary>
        <div className="mt-3 space-y-2 text-sm">
          <p>
            Starting capital {money(paper?.starting_capital)} · Cash{" "}
            {money(paper?.cash)} · Equity {money(paper?.equity)}
          </p>
          {isTest && paper?.last_valid_mark && (
            <p>
              Latest synthetic-clock mark (net estimate):{" "}
              {money(paper.last_valid_mark.net_estimate)}
            </p>
          )}
          <p>
            Backend feed: {label(trial?.feed?.status)} · Last quote{" "}
            {time(trial?.feed?.last_update_at)}
          </p>
          {report.error && (
            <p role="alert">Report unavailable: {report.error.message}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Simulated money only. Results are provisional and are not counted as
            an approved trial. Equity may be unavailable when quotes cannot be
            valued as fresh against the server clock.
          </p>
        </div>
      </details>
    </div>
  );
}
function Metric({
  title,
  value,
  detail,
}: {
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground" title={detail}>
        {detail}
      </p>
    </div>
  );
}
