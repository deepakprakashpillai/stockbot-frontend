import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  listTrials,
  type OptionIndex,
  type OptionModel,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Empty } from "./parts";
import { AlertsStrip } from "./AlertsStrip";
import { OperationBanner } from "./OperationBanner";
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
  // Older links used ?tab=setup for the start section.
  const startRequested =
    params.get("start") === "1" || params.get("tab") === "setup";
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
          p.delete("start");
          p.delete("tab");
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

  // With no saved session there is nothing else to show, so open the start steps.
  const showStart =
    startRequested || (!trials.isLoading && sessions.length === 0);

  const real = sessions.filter((t) => provenanceOf(t) === "REAL_FEED");
  const synthetic = sessions.filter((t) => provenanceOf(t) === "SYNTHETIC");

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Paper trading</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Pretend money only · no real orders · results are not counted as an
          approved trial
        </p>
      </header>

      <details className="rounded-lg border p-2 text-xs">
        <summary className="cursor-pointer font-medium">
          What do the data labels mean?
        </summary>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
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
            <strong>Replay.</strong> Replays are not published here, so none
            appear. Never mix a replay with a live result.
          </p>
        </div>
      </details>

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

      <AlertsStrip
        trialId={active?.trial_id}
        listError={trials.error}
        listIsStale={!!trials.data}
      />
      <OperationBanner operation={operation} />

      <section className="space-y-3" aria-label="Start a session">
        {sessions.length > 0 && (
          <Button
            variant={showStart ? "secondary" : "default"}
            aria-expanded={showStart}
            onClick={() => change("start", showStart ? "" : "1")}
          >
            {showStart ? "Hide the start steps" : "Start a new session"}
          </Button>
        )}
        {showStart && (
          <SetupPanel model={model} index={index} operation={operation} />
        )}
      </section>

      {active ? (
        <SessionPanel
          key={active.trial_id}
          trialId={active.trial_id}
          trials={sessions}
          operation={operation}
        />
      ) : (
        <Empty>
          {trials.isLoading
            ? "Loading saved sessions…"
            : "No saved sessions match. Use the steps above to start one."}
        </Empty>
      )}
    </div>
  );
}
