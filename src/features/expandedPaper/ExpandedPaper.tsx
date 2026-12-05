import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import {
  listTrials,
  type OptionIndex,
  type OptionModel,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, Empty } from "./parts";
import { OperationBanner } from "./OperationBanner";
import { ReportsPanel } from "./ReportsPanel";
import { SessionPanel } from "./SessionPanel";
import { SetupPanel } from "./SetupPanel";
import { useOperation } from "./useOperation";
import {
  INDICES,
  MODELS,
  PROVENANCE_TEXT,
  provenanceOf,
  sessionLabel,
} from "./presentation";

const SELECTED_KEY = "stockbot-expanded-paper-session";
const field = "rounded-md border bg-background p-2 text-sm";

function remembered(): string {
  try {
    return localStorage.getItem(SELECTED_KEY) ?? "";
  } catch {
    return "";
  }
}

export function ExpandedPaper() {
  const [params, setParams] = useSearchParams();
  const model = (params.get("model") ?? "") as OptionModel | "";
  const index = (params.get("index") ?? "") as OptionIndex | "";
  const tab = params.get("tab") ?? "session";
  const operation = useOperation();

  const trials = useQuery({
    queryKey: ["expanded", "trials", model, index],
    queryFn: () => listTrials({ model, index }),
    refetchInterval: 10000,
  });
  const sessions = useMemo(() => trials.data ?? [], [trials.data]);

  // Restore the chosen session from the address, then from this browser.
  const wanted = params.get("session") || remembered();
  const active =
    sessions.find((t) => t.trial_id === wanted) ?? sessions[0] ?? undefined;
  useEffect(() => {
    if (!active) return;
    try {
      localStorage.setItem(SELECTED_KEY, active.trial_id);
    } catch {
      /* optional convenience */
    }
  }, [active]);

  // Show a newly created session as soon as the backend reports it.
  const createdId =
    operation.op?.kind === "start" ? operation.op.trialId : undefined;
  useEffect(() => {
    if (createdId) {
      setParams(
        (p) => {
          p.set("session", createdId);
          p.set("tab", "session");
          return p;
        },
        { replace: true },
      );
    }
  }, [createdId, setParams]);

  function change(name: string, value: string) {
    setParams(
      (p) => {
        if (value) p.set(name, value);
        else p.delete(name);
        return p;
      },
      { replace: true },
    );
  }

  const real = sessions.filter((t) => provenanceOf(t) === "REAL_FEED");
  const synthetic = sessions.filter((t) => provenanceOf(t) === "SYNTHETIC");

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium tracking-wider text-muted-foreground">
            EXPANDED MODELS
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            Provisional paper simulation
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Simulated money only · no real orders · results are not counted as
            an approved trial
          </p>
        </div>
        <Button asChild variant="outline">
          <Link to="/paper">Model 2 trial</Link>
        </Button>
      </header>

      <div className="grid gap-2 text-xs sm:grid-cols-3">
        {(["SYNTHETIC", "REAL_FEED"] as const).map((kind) => (
          <p
            key={kind}
            className={`rounded-lg border p-2 ${PROVENANCE_TEXT[kind].className}`}
          >
            <strong>{PROVENANCE_TEXT[kind].label}.</strong>{" "}
            {PROVENANCE_TEXT[kind].detail}
          </p>
        ))}
        <p className="rounded-lg border p-2">
          <strong>Replay.</strong> Replays are not published by this API, so
          none appear here. Never mix a replay with a live result.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm">
          Model
          <select
            className={field}
            value={model}
            onChange={(e) => change("model", e.target.value)}
          >
            <option value="">All models</option>
            {MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Index
          <select
            className={field}
            value={index}
            onChange={(e) => change("index", e.target.value)}
          >
            <option value="">All indices</option>
            {INDICES.map((i) => (
              <option key={i.value} value={i.value}>
                {i.label}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-[280px] flex-1 gap-1 text-sm">
          Saved session
          <select
            className={field}
            value={active?.trial_id ?? ""}
            onChange={(e) => change("session", e.target.value)}
          >
            {!sessions.length && <option value="">No saved sessions</option>}
            {real.length > 0 && (
              <optgroup label={PROVENANCE_TEXT.REAL_FEED.label}>
                {real.map((t) => (
                  <option key={t.trial_id} value={t.trial_id}>
                    {sessionLabel(t)}
                  </option>
                ))}
              </optgroup>
            )}
            {synthetic.length > 0 && (
              <optgroup label={PROVENANCE_TEXT.SYNTHETIC.label}>
                {synthetic.map((t) => (
                  <option key={t.trial_id} value={t.trial_id}>
                    {sessionLabel(t)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </label>
      </div>

      {trials.error && (
        <Alert tone="bad">
          {trials.error.message}
          {trials.data ? " Showing the last saved list; it may be stale." : ""}
        </Alert>
      )}
      <OperationBanner operation={operation} />

      <Tabs value={tab} onValueChange={(v) => change("tab", v)}>
        <TabsList>
          <TabsTrigger value="session">Session</TabsTrigger>
          <TabsTrigger value="setup">Start a session</TabsTrigger>
          <TabsTrigger value="reports">Reports</TabsTrigger>
        </TabsList>
        <TabsContent value="session">
          {active ? (
            <SessionPanel
              key={active.trial_id}
              trialId={active.trial_id}
              operation={operation}
            />
          ) : (
            <Empty>
              {trials.isLoading
                ? "Loading saved sessions…"
                : "No saved sessions match. Open “Start a session” to see what is available."}
            </Empty>
          )}
        </TabsContent>
        <TabsContent value="setup">
          <SetupPanel model={model} index={index} operation={operation} />
        </TabsContent>
        <TabsContent value="reports">
          <ReportsPanel trial={active} trials={sessions} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
