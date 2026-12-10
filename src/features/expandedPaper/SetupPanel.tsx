import { useEffect, useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import {
  listPreparations,
  listSetups,
  preflight,
  type OptionIndex,
  type OptionModel,
  type PolicyCandidate,
  type PreflightResult,
  type Setup,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, Empty, Pill } from "./parts";
import { newStart } from "./operations";
import type { OperationState } from "./useOperation";
import { useCatalogue } from "./useCatalogue";
import {
  INDICES,
  formatTime,
  humanize,
  indexLabel,
  isAvailable,
  modelLabel,
  preflightText,
  variantLabel,
  setupBlockers,
  todayIst,
} from "./presentation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function SetupPanel({
  model,
  index,
  operation,
}: {
  model: OptionModel | "";
  index: OptionIndex | "";
  operation: OperationState;
}) {
  const indices = index ? [index] : INDICES.map((i) => i.value);
  const setupQueries = useQueries({
    queries: indices.map((i) => ({
      queryKey: ["expanded", "setups", i],
      queryFn: () => listSetups(i),
      staleTime: 30000,
    })),
  });
  const setups = setupQueries
    .flatMap((q) => q.data ?? [])
    .filter((s) => !model || s.model === model);
  const blocked = setups.filter((s) => !isAvailable(s));
  const loadError = setupQueries.find((q) => q.error)?.error;
  const loading = setupQueries.some((q) => q.isLoading);
  const [chosen, setChosen] = useState<{
    key: string;
    configuration: string;
  } | null>(null);
  const setup = setups.find((s) => `${s.model}:${s.index}` === chosen?.key);
  const config = setup?.configurations.find(
    (c) => c.configuration === chosen?.configuration,
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>1. Pick a model</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadError && <Alert tone="bad">{loadError.message}</Alert>}
          {loading && <Empty>Loading setups…</Empty>}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {setups.filter(isAvailable).map((s) => (
              <SetupCard
                key={`${s.model}:${s.index}`}
                setup={s}
                selected={chosen?.key === `${s.model}:${s.index}`}
                configuration={
                  chosen?.key === `${s.model}:${s.index}`
                    ? chosen.configuration
                    : ""
                }
                onSelect={(configuration) =>
                  setChosen({ key: `${s.model}:${s.index}`, configuration })
                }
              />
            ))}
          </div>
          {blocked.length > 0 && (
            <details className="rounded-lg border p-2 text-sm">
              <summary className="cursor-pointer">
                {[...new Set(blocked.map((s) => indexLabel(s.index)))].join(
                  " and ",
                )}
                : not available yet ({blocked.length} setup
                {blocked.length === 1 ? "" : "s"}) — show
              </summary>
              <div className="mt-2 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {blocked.map((s) => (
                  <SetupCard
                    key={`${s.model}:${s.index}`}
                    setup={s}
                    selected={chosen?.key === `${s.model}:${s.index}`}
                    configuration={
                      chosen?.key === `${s.model}:${s.index}`
                        ? chosen.configuration
                        : ""
                    }
                    onSelect={(configuration) =>
                      setChosen({ key: `${s.model}:${s.index}`, configuration })
                    }
                  />
                ))}
              </div>
            </details>
          )}
          {!loading && !setups.length && !loadError && (
            <Empty>No setups match these filters.</Empty>
          )}
          <p className="text-xs text-muted-foreground">
            Blocked models cannot be started yet. Use the Model and Index lists
            above to narrow this list.
          </p>
        </CardContent>
      </Card>
      {setup && config && isAvailable(setup) && (
        <StartForm
          key={`${setup.model}:${setup.index}:${config.configuration}`}
          setup={setup}
          configuration={config.configuration}
          shadow={config.shadow_required}
          operation={operation}
        />
      )}
    </div>
  );
}

function SetupCard({
  setup,
  selected,
  configuration,
  onSelect,
}: {
  setup: Setup;
  selected: boolean;
  configuration: string;
  onSelect: (configuration: string) => void;
}) {
  const { decisionTitle } = useCatalogue();
  const blockers = setupBlockers(setup, decisionTitle);
  const available = blockers.length === 0;
  return (
    <div
      className={`rounded-lg border p-3 text-sm ${selected ? "border-primary" : ""}`}
      data-testid={`setup-${setup.model}-${setup.index}`}
    >
      <div className="flex items-center justify-between gap-2">
        <strong>
          {modelLabel(setup.model)} · {indexLabel(setup.index)}
        </strong>
        <Pill tone={available ? "good" : "bad"}>
          {available ? "Available" : "Blocked"}
        </Pill>
      </div>
      {available ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {setup.configurations.map((c) => (
            <Button
              key={c.configuration}
              className="h-auto max-w-full whitespace-normal break-words py-1 text-left"
              size="sm"
              variant={
                configuration === c.configuration ? "default" : "outline"
              }
              aria-pressed={configuration === c.configuration}
              onClick={() => onSelect(c.configuration)}
            >
              {c.configuration}
              {c.shadow_required ? " · comparison run only" : ""}
            </Button>
          ))}
        </div>
      ) : (
        <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      )}
      {setup.code_version && (
        <details className="mt-2 text-xs text-muted-foreground">
          <summary className="cursor-pointer">Details</summary>
          Version {setup.code_version}
          {setup.policy_version ? ` · rules ${setup.policy_version}` : ""}
        </details>
      )}
    </div>
  );
}

const KINDS = [
  ["feature", "Signal rules", "feature_policy_id"],
  ["calendar", "Trading calendar", "calendar_policy_id"],
  ["instrument_manifest", "Instrument list", "instrument_manifest_id"],
  ["paper", "Paper-trading rules", "paper_policy_id"],
] as const;
type Kind = (typeof KINDS)[number][0];

function StartForm({
  setup,
  configuration,
  shadow,
  operation,
}: {
  setup: Setup;
  configuration: string;
  shadow: boolean;
  operation: OperationState;
}) {
  const { reason } = useCatalogue();
  const [expiry, setExpiry] = useState("");
  const [capital, setCapital] = useState("500000");
  const [picked, setPicked] = useState<Partial<Record<Kind, string>>>({});
  const [result, setResult] = useState<PreflightResult | null>(null);
  const day = todayIst();
  const preparations = useQuery({
    queryKey: ["expanded", "preparations", day],
    queryFn: () => listPreparations(day),
    refetchInterval: 30000,
  });
  const preparation = preparations.data?.items.find(
    (p) => p.index === setup.index,
  );
  const check = useMutation({
    mutationFn: () =>
      preflight({
        preparation_id: preparation!.id,
        model: setup.model,
        configuration,
        expiry,
        shadow,
      }),
    onSuccess: (r) => {
      setResult(r);
      setPicked({});
    },
  });
  // The check is a cheap read-only call, so run it as soon as the choice is
  // complete. The backend checks everything again when the session starts.
  const canCheck = !!preparation && /^\d{4}-\d{2}-\d{2}$/.test(expiry);
  const preparationId = preparation?.id;
  useEffect(() => {
    if (canCheck) check.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canCheck, preparationId, expiry]);
  const candidates = result?.policy_candidates;
  // Chosen identity: the operator's choice, else the backend's unambiguous
  // selection. Manual paste is only a fallback when a kind has no candidates.
  const chosen = (kind: Kind, field: string) =>
    picked[kind] ?? candidates?.selection?.[field] ?? "";
  const ids = KINDS.map(([kind, , field]) => chosen(kind, field));
  const policiesValid = !!candidates && ids.every((v) => UUID.test(v));
  const capitalValid = /^\d+(\.\d{1,2})?$/.test(capital) && Number(capital) > 0;
  // A clean check is not a start authorization; the backend revalidates.
  const ready =
    !!result &&
    result.readiness.eligible &&
    !result.unresolved_trial_id &&
    !result.existing_cycle_trial_id;
  const field = "rounded-md border bg-background p-2 text-sm";

  function start() {
    operation.run(
      newStart({
        model: setup.model,
        index: setup.index,
        configuration,
        shadow,
        expiry,
        preparationId: preparation!.id,
        startingCapital: capital,
        featurePolicyId: ids[0],
        calendarPolicyId: ids[1],
        manifestId: ids[2],
        paperPolicyId: ids[3],
      }),
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          2. Expiry and check: {variantLabel(setup.model, configuration)} ·{" "}
          {indexLabel(setup.index)}
          {shadow ? " (comparison run)" : ""}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div>
          <p className="font-medium">Today&apos;s market data</p>
          <p className="text-muted-foreground">
            {preparations.error
              ? preparations.error.message
              : preparations.isLoading
                ? "Checking…"
                : preparation
                  ? `Prepared for ${preparation.session_date}${preparation.data_prepared ? "." : " — some data is missing."}`
                  : "No market data is prepared for today. An operator must prepare it first."}
          </p>
          {preparation?.blockers.map((b) => (
            <p key={b} className="text-xs">
              {preflightText(b, reason)}
            </p>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1">
            Expiry date
            <input
              type="date"
              className={field}
              value={expiry}
              onChange={(e) => {
                setExpiry(e.target.value);
                setResult(null);
              }}
            />
          </label>
          <label className="grid gap-1">
            Starting capital (₹, pretend)
            <input
              inputMode="decimal"
              className={field}
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
            />
          </label>
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium">
              {check.isPending
                ? "Checking…"
                : result
                  ? ready
                    ? "Ready to start"
                    : "Not ready"
                  : "Pick an expiry date and the check runs by itself."}
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={!preparation || !expiry || check.isPending}
              onClick={() => check.mutate()}
            >
              Check again
            </Button>
          </div>
          {check.error && <Alert tone="bad">{check.error.message}</Alert>}
          {result && (
            <div className="rounded-lg border p-3">
              {result.readiness.blocking.map((b) => (
                <p key={b} className="mt-1">
                  {preflightText(b, reason)}
                </p>
              ))}
              {result.unresolved_trial_id && (
                <p className="mt-1 text-xs">
                  An unresolved trial blocks this model and index.
                </p>
              )}
              {result.existing_cycle_trial_id && (
                <p className="mt-1 text-xs">
                  A trial already exists for this expiry.
                </p>
              )}
              {result.readiness.deferred_to_start.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Will be checked when you start:{" "}
                  {result.readiness.deferred_to_start
                    .map((c) => preflightText(c, reason))
                    .join(" ")}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Next entry: {formatTime(result.next_entry_at)}. Ready means the
                checks passed just now; they run again when you start.
              </p>
              {result.scheduled_actions.length > 0 && (
                <ul className="mt-1 text-xs text-muted-foreground">
                  {result.scheduled_actions.map((a, i) => (
                    <li key={i}>
                      {formatTime(a.at)} · {humanize(a.kind)}
                      {a.skip_reason ? ` · ${reason(a.skip_reason)}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        {result && candidates && (
          <div className="space-y-2">
            <p className="font-medium">3. Approved rules and start</p>
            <p className="text-xs text-muted-foreground">
              {candidates.selection
                ? "Only one approved choice exists for each item, so they are filled in."
                : "Choose the approved rules for each item."}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map(([kind, title, fieldName]) => (
                <PolicyChoice
                  key={kind}
                  title={title}
                  options={candidates[kind]}
                  value={chosen(kind, fieldName)}
                  onChange={(v) => setPicked((c) => ({ ...c, [kind]: v }))}
                />
              ))}
            </div>
          </div>
        )}
        <div className="space-y-2">
          {!(result && candidates) && <p className="font-medium">3. Start</p>}
          <Button
            disabled={
              !ready ||
              !policiesValid ||
              !capitalValid ||
              operation.running ||
              operation.canReplay
            }
            onClick={start}
          >
            Start trial
          </Button>
          <p className="text-xs text-muted-foreground">
            Creates a saved trial and starts it. Pretend money only; no real
            orders. Closing this page does not stop it.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

function PolicyChoice({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: PolicyCandidate[];
  value: string;
  onChange: (value: string) => void;
}) {
  const field = "rounded-md border bg-background p-2 text-sm";
  if (!options.length)
    // Fallback only: the backend found no approved candidate for this kind.
    return (
      <label className="grid gap-1">
        {title} (none approved — enter its ID)
        <input
          className={`${field} font-mono text-xs`}
          value={value}
          aria-invalid={!!value && !UUID.test(value)}
          onChange={(e) => onChange(e.target.value.trim())}
        />
      </label>
    );
  return (
    <label className="grid gap-1">
      {title}
      <select
        className={field}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Choose…</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.version} · approved {o.approval_at.slice(0, 10)} by{" "}
            {o.approval_identity}
          </option>
        ))}
      </select>
    </label>
  );
}
