import { useState } from "react";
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
  partnerDecisionsText,
  preflightText,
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
  const { catalogue } = useCatalogue();
  const decisionsText = partnerDecisionsText(catalogue?.pending_decisions);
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
          <CardTitle>Setup availability</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadError && <Alert tone="bad">{loadError.message}</Alert>}
          {loading && <Empty>Loading setups…</Empty>}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {setups.map((s) => (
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
          {!loading && !setups.length && !loadError && (
            <Empty>No setups match these filters.</Empty>
          )}
          {decisionsText && (
            <p className="text-sm font-medium">{decisionsText}</p>
          )}
          <p className="text-xs text-muted-foreground">
            Blocked setups stay blocked until the backend registers them.
            Nothing here makes a blocked setup startable.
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
              size="sm"
              variant={
                configuration === c.configuration ? "default" : "outline"
              }
              aria-pressed={configuration === c.configuration}
              onClick={() => onSelect(c.configuration)}
            >
              {c.configuration}
              {c.shadow_required ? " · shadow only" : ""}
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
        <p className="mt-2 text-xs text-muted-foreground">
          Code {setup.code_version}
          {setup.policy_version ? ` · policy ${setup.policy_version}` : ""}
        </p>
      )}
    </div>
  );
}

const KINDS = [
  ["feature", "Feature policy", "feature_policy_id"],
  ["calendar", "Calendar policy", "calendar_policy_id"],
  ["instrument_manifest", "Instrument manifest", "instrument_manifest_id"],
  ["paper", "Paper policy", "paper_policy_id"],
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
          Start {modelLabel(setup.model)} {configuration} ·{" "}
          {indexLabel(setup.index)}
          {shadow ? " (shadow)" : ""}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div>
          <p className="font-medium">1. Market inputs</p>
          <p className="text-muted-foreground">
            {preparations.error
              ? preparations.error.message
              : preparations.isLoading
                ? "Checking…"
                : preparation
                  ? `Prepared for ${preparation.session_date}${preparation.data_prepared ? "." : " — some inputs are missing."}`
                  : "No market inputs are prepared for today. An operator must prepare them on the backend first."}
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
          <p className="font-medium">2. Check readiness</p>
          <Button
            size="sm"
            variant="outline"
            disabled={!preparation || !expiry || check.isPending}
            onClick={() => check.mutate()}
          >
            {check.isPending ? "Checking…" : "Check readiness"}
          </Button>
          {check.error && <Alert tone="bad">{check.error.message}</Alert>}
          {result && (
            <div className="rounded-lg border p-3">
              <p className="font-medium">
                {ready ? "Eligible to start" : "Blocked"}
              </p>
              {result.readiness.blocking.map((b) => (
                <p key={b} className="mt-1">
                  {preflightText(b, reason)}
                </p>
              ))}
              {result.unresolved_trial_id && (
                <p className="mt-1 text-xs">
                  An unresolved session blocks this scope.
                </p>
              )}
              {result.existing_cycle_trial_id && (
                <p className="mt-1 text-xs">
                  A session already exists for this cycle.
                </p>
              )}
              {result.readiness.deferred_to_start.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Checked only at start:{" "}
                  {result.readiness.deferred_to_start
                    .map((c) => preflightText(c, reason))
                    .join(" ")}
                </p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Next entry: {formatTime(result.next_entry_at)}. Eligible does
                not authorize a start; the backend checks again at every step.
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
            <p className="font-medium">3. Approved policies</p>
            <p className="text-xs text-muted-foreground">
              {candidates.selection
                ? "One approved policy exists for each kind, so they are filled in."
                : "Choose the approved policy for each kind."}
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
          <p className="font-medium">4. Start</p>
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
            Start paper session
          </Button>
          <p className="text-xs text-muted-foreground">
            Creates a saved session and queues the start. Pretend money only; no
            real orders. Closing this page does not stop it.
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
        {title} (none approved — paste an ID)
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
