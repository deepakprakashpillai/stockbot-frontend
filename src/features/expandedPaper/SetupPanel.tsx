import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import {
  listPreparations,
  listSetups,
  preflight,
  type OptionIndex,
  type OptionModel,
  type PreflightResult,
  type Setup,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, Empty, Pill } from "./parts";
import { newStart } from "./operations";
import type { OperationState } from "./useOperation";
import {
  INDICES,
  formatTime,
  humanize,
  indexLabel,
  isAvailable,
  modelLabel,
  reasonText,
  setupBlockers,
  todayIst,
} from "./presentation";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POLICY_KEY = "stockbot-expanded-paper-policy-ids";
type Policies = {
  feature: string;
  calendar: string;
  manifest: string;
  paper: string;
};
function loadPolicies(): Policies {
  try {
    const value = JSON.parse(localStorage.getItem(POLICY_KEY) ?? "{}");
    return {
      feature: value.feature ?? "",
      calendar: value.calendar ?? "",
      manifest: value.manifest ?? "",
      paper: value.paper ?? "",
    };
  } catch {
    return { feature: "", calendar: "", manifest: "", paper: "" };
  }
}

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
          <p className="text-xs text-muted-foreground">
            Blocked setups stay blocked until the backend registers them and the
            partner decisions (D01–D06) are settled. Nothing here makes a
            blocked setup startable.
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
  const blockers = setupBlockers(setup);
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
  const [expiry, setExpiry] = useState("");
  const [capital, setCapital] = useState("500000");
  const [policies, setPolicies] = useState<Policies>(loadPolicies);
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
    onSuccess: setResult,
  });
  const policiesValid = Object.values(policies).every((v) => UUID.test(v));
  const capitalValid = /^\d+(\.\d{1,2})?$/.test(capital) && Number(capital) > 0;
  // The contract fixes can_create/can_start to false: a preflight only lists
  // blockers and never authorizes a start. The backend re-checks at each step.
  const ready =
    !!result &&
    result.blockers.length === 0 &&
    result.preparation_current &&
    !result.unresolved_trial_id &&
    !result.existing_cycle_trial_id;
  const stale = useMemo(
    () => result && result.scope.expiry !== expiry,
    [result, expiry],
  );

  function update(next: Partial<Policies>) {
    const merged = { ...policies, ...next };
    setPolicies(merged);
    try {
      localStorage.setItem(POLICY_KEY, JSON.stringify(merged));
    } catch {
      /* optional convenience */
    }
  }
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
        featurePolicyId: policies.feature,
        calendarPolicyId: policies.calendar,
        manifestId: policies.manifest,
        paperPolicyId: policies.paper,
      }),
    );
  }
  const field = "rounded-md border bg-background p-2 text-sm";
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
              {reasonText(b)}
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
          <p className="font-medium">2. Approved policy identifiers</p>
          <p className="text-xs text-muted-foreground">
            Ask the backend operator for the approved IDs. The app cannot look
            them up or create approvals. They are not secrets.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ["feature", "Feature policy ID"],
                ["calendar", "Calendar policy ID"],
                ["manifest", "Instrument manifest ID"],
                ["paper", "Paper policy ID"],
              ] as const
            ).map(([name, title]) => (
              <label key={name} className="grid gap-1">
                {title}
                <input
                  className={`${field} font-mono text-xs`}
                  value={policies[name]}
                  aria-invalid={!!policies[name] && !UUID.test(policies[name])}
                  onChange={(e) => update({ [name]: e.target.value.trim() })}
                />
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className="font-medium">3. Check readiness</p>
          <Button
            size="sm"
            variant="outline"
            disabled={!preparation || !expiry || check.isPending}
            onClick={() => check.mutate()}
          >
            {check.isPending ? "Checking…" : "Check readiness"}
          </Button>
          {check.error && <Alert tone="bad">{check.error.message}</Alert>}
          {result && !stale && (
            <div className="rounded-lg border p-3">
              <p className="font-medium">
                {ready ? "No blockers found" : "Blocked"}
              </p>
              {result.blockers.map((b) => (
                <p key={b} className="mt-1">
                  {reasonText(b)}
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
              <p className="mt-1 text-xs text-muted-foreground">
                Next entry: {formatTime(result.next_entry_at)}. This check does
                not reserve, authorize or start anything; the backend checks
                again at every step.
              </p>
              {result.scheduled_actions.length > 0 && (
                <ul className="mt-1 text-xs text-muted-foreground">
                  {result.scheduled_actions.map((a, i) => (
                    <li key={i}>
                      {formatTime(a.at)} · {humanize(a.kind)}
                      {a.skip_reason ? ` · ${reasonText(a.skip_reason)}` : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
        <div className="space-y-2">
          <p className="font-medium">4. Start</p>
          <Button
            disabled={
              !ready ||
              !!stale ||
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
