import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  assessTrials,
  compareTrials,
  downloadAuditCsv,
  getExpiryReport,
  getMeasurement,
  getPeriodReport,
  type ComparisonReport,
  type OpenObject,
  type PeriodAmounts,
  type PeriodReport,
  type TrialSummary,
} from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, Empty, Pill, ProvenanceBadge } from "./parts";
import {
  formatMoney,
  humanize,
  indexLabel,
  modelLabel,
  moneyTone,
  comparableWith,
  sessionLabel,
  todayIst,
} from "./presentation";

const field = "rounded-md border bg-background p-2 text-sm";

function addDays(day: string, delta: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function RangeControls({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) {
  return (
    <>
      <label className="grid gap-1 text-sm">
        From (IST day)
        <input
          type="date"
          className={field}
          value={from}
          onChange={(e) => onFrom(e.target.value)}
        />
      </label>
      <label className="grid gap-1 text-sm">
        To (IST day)
        <input
          type="date"
          className={field}
          value={to}
          onChange={(e) => onTo(e.target.value)}
        />
      </label>
    </>
  );
}
const rangeError = (from: string, to: string) =>
  !from || !to
    ? "Choose both dates."
    : from > to
      ? "The start date is after the end date."
      : (Date.parse(to) - Date.parse(from)) / 86_400_000 > 365
        ? "Ranges are limited to 366 days."
        : "";

export function ReportsPanel({
  trial,
  trials,
}: {
  trial: TrialSummary | undefined;
  trials: TrialSummary[];
}) {
  return (
    <div className="space-y-4">
      <p className="rounded-lg border p-3 text-sm text-muted-foreground">
        Reports are descriptive totals for the selected sessions. They are not
        an acceptance verdict, and a pass here does not make a counted trial.
        Unrealized P&L and open equity are not available.
      </p>
      {trial ? (
        <PeriodCard trial={trial} />
      ) : (
        <Empty>Select a session to see its daily and period report.</Empty>
      )}
      <ComparisonCard trials={trials} />
      {trial && <MeasurementCard trial={trial} />}
      <AssessmentCard trials={trials} selected={trial} />
    </div>
  );
}

function Totals({ totals }: { totals: PeriodAmounts }) {
  return (
    <dl className="grid gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
      {(
        [
          ["Realized net", totals.realized_net, true],
          ["Gross", totals.realized_gross, true],
          ["Fees", totals.realized_fees, false],
          ["Cash flow", totals.cash_flow, true],
          ["Entry cash", totals.entry_cash_flow, true],
        ] as const
      ).map(([title, value, tone]) => (
        <div key={title}>
          <dt className="text-xs text-muted-foreground">{title}</dt>
          <dd className={`font-medium ${tone ? moneyTone(value) : ""}`}>
            {formatMoney(value)}
          </dd>
        </div>
      ))}
      <div>
        <dt className="text-xs text-muted-foreground">Closed</dt>
        <dd className="font-medium">
          {totals.quote_closed_count} at quotes ·{" "}
          {totals.official_settlement_count} settled
        </dd>
      </div>
    </dl>
  );
}

function Buckets({ report }: { report: PeriodReport }) {
  if (!report.buckets.length) return <Empty>No results in this period.</Empty>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-muted-foreground">
          <tr>
            <th className="py-1">
              {report.group_by === "DAY" ? "Day" : "ISO week from"}
            </th>
            <th>Net</th>
            <th>Fees</th>
            <th>Cash flow</th>
            <th>Closed</th>
          </tr>
        </thead>
        <tbody>
          {report.buckets.map((b) => (
            <tr key={b.bucket_start} className="border-t">
              <td className="py-1">{b.bucket_start}</td>
              <td className={moneyTone(b.realized_net)}>
                {formatMoney(b.realized_net)}
              </td>
              <td>{formatMoney(b.realized_fees)}</td>
              <td>{formatMoney(b.cash_flow)}</td>
              <td>
                {b.quote_closed_count} quote · {b.official_settlement_count}{" "}
                settled
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PeriodCard({ trial }: { trial: TrialSummary }) {
  const today = todayIst();
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [groupBy, setGroupBy] = useState<"DAY" | "ISO_WEEK">("DAY");
  const [mode, setMode] = useState<"range" | "expiry">("range");
  const invalid = rangeError(from, to);
  const report = useQuery({
    queryKey: ["expanded", "period", trial.trial_id, mode, from, to, groupBy],
    queryFn: () =>
      mode === "expiry"
        ? getExpiryReport(trial.trial_id)
        : getPeriodReport(trial.trial_id, from, to, groupBy),
    enabled: mode === "expiry" || !invalid,
    refetchInterval: 15000,
  });
  const [csvDay, setCsvDay] = useState(today);
  const csv = useMutation({
    mutationFn: () => downloadAuditCsv(trial.trial_id, csvDay),
    onSuccess: (file) => {
      const url = URL.createObjectURL(file.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.filename;
      link.click();
      URL.revokeObjectURL(url);
    },
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Daily and period report</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex gap-1" role="group" aria-label="Report span">
            <Button
              size="sm"
              variant={mode === "range" ? "default" : "outline"}
              onClick={() => setMode("range")}
            >
              Date range
            </Button>
            <Button
              size="sm"
              variant={mode === "expiry" ? "default" : "outline"}
              onClick={() => setMode("expiry")}
            >
              Expiry cycle
            </Button>
          </div>
          {mode === "range" && (
            <>
              <RangeControls
                from={from}
                to={to}
                onFrom={setFrom}
                onTo={setTo}
              />
              <label className="grid gap-1 text-sm">
                Group by
                <select
                  className={field}
                  value={groupBy}
                  onChange={(e) =>
                    setGroupBy(e.target.value as "DAY" | "ISO_WEEK")
                  }
                >
                  <option value="DAY">Day</option>
                  <option value="ISO_WEEK">ISO week</option>
                </select>
              </label>
            </>
          )}
        </div>
        {mode === "range" && invalid && <Alert tone="neutral">{invalid}</Alert>}
        {report.error && <Alert tone="bad">{report.error.message}</Alert>}
        {report.data && (
          <>
            <p className="text-xs text-muted-foreground">
              {report.data.from_day} to {report.data.to_day} ·{" "}
              {humanize(report.data.report_kind)} · Ledger{" "}
              {humanize(report.data.reconciliation)}
              {report.data.current_position_status
                ? ` · Current position ${humanize(report.data.current_position_status)}`
                : ""}
            </p>
            <Totals totals={report.data.totals} />
            <Buckets report={report.data} />
            {report.data.closed_trades.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="py-1">Closed</th>
                      <th>How</th>
                      <th>Net</th>
                      <th>Fees</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.data.closed_trades.map((t) => (
                      <tr key={t.position_id} className="border-t">
                        <td className="py-1">{t.realized_at}</td>
                        <td>
                          {t.method === "OFFICIAL_SETTLEMENT"
                            ? "Official settlement"
                            : "Quote exit"}
                        </td>
                        <td className={moneyTone(t.net)}>
                          {formatMoney(t.net)}
                        </td>
                        <td>{formatMoney(t.fees)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              Quote exits realize when the closing fill happens; official
              settlement realizes when it is applied, possibly after expiry.
              Fees are booked once.
            </p>
          </>
        )}
        <div className="flex flex-wrap items-end gap-2 border-t pt-3">
          <label className="grid gap-1 text-sm">
            Audit CSV day
            <input
              type="date"
              className={field}
              value={csvDay}
              onChange={(e) => setCsvDay(e.target.value)}
            />
          </label>
          <Button
            size="sm"
            variant="outline"
            disabled={!csvDay || csv.isPending}
            onClick={() => csv.mutate()}
          >
            {csv.isPending ? "Preparing…" : "Download audit CSV"}
          </Button>
          {csv.data && (
            <p className="text-xs text-muted-foreground">
              Saved {csv.data.filename} · {csv.data.rows ?? "?"} rows · SHA-256{" "}
              {csv.data.sha256 ?? "not provided"}
            </p>
          )}
          {csv.error && <Alert tone="bad">{csv.error.message}</Alert>}
        </div>
      </CardContent>
    </Card>
  );
}

function SessionPicker({
  trials,
  picked,
  onToggle,
  max,
}: {
  trials: TrialSummary[];
  picked: string[];
  onToggle: (id: string) => void;
  max: number;
}) {
  const anchor = trials.find((t) => t.trial_id === picked[0]);
  return (
    <ul className="max-h-56 space-y-1 overflow-y-auto text-sm">
      {trials.map((t) => {
        const checked = picked.includes(t.trial_id);
        const incompatible = !!anchor && !comparableWith(anchor, t);
        const full = !checked && picked.length >= max;
        return (
          <li key={t.trial_id}>
            <label
              className={`flex items-center gap-2 ${incompatible ? "opacity-50" : ""}`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={incompatible || full}
                onChange={() => onToggle(t.trial_id)}
              />
              <span>{sessionLabel(t)}</span>
            </label>
          </li>
        );
      })}
      {!trials.length && <Empty>No saved sessions.</Empty>}
    </ul>
  );
}

function ComparisonCard({ trials }: { trials: TrialSummary[] }) {
  const today = todayIst();
  const [picked, setPicked] = useState<string[]>([]);
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const [groupBy, setGroupBy] = useState<"DAY" | "ISO_WEEK">("DAY");
  const invalid = rangeError(from, to);
  const compare = useMutation({
    mutationFn: () =>
      compareTrials({
        trial_ids: picked,
        from_day: from,
        to_day: to,
        group_by: groupBy,
      }),
  });
  const toggle = (id: string) =>
    setPicked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Comparison: primary, shadow and hedge</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">
          Pick 2–8 sessions from one index and one data type (synthetic or
          real-feed). Primary totals exclude shadows.
        </p>
        <SessionPicker
          trials={trials}
          picked={picked}
          onToggle={toggle}
          max={8}
        />
        <div className="flex flex-wrap items-end gap-3">
          <RangeControls from={from} to={to} onFrom={setFrom} onTo={setTo} />
          <label className="grid gap-1">
            Group by
            <select
              className={field}
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as "DAY" | "ISO_WEEK")}
            >
              <option value="DAY">Day</option>
              <option value="ISO_WEEK">ISO week</option>
            </select>
          </label>
          <Button
            size="sm"
            disabled={picked.length < 2 || !!invalid || compare.isPending}
            onClick={() => compare.mutate()}
          >
            {compare.isPending ? "Comparing…" : "Compare"}
          </Button>
        </div>
        {invalid && <Alert tone="neutral">{invalid}</Alert>}
        {compare.error && <Alert tone="bad">{compare.error.message}</Alert>}
        {compare.data && <ComparisonResult report={compare.data} />}
      </CardContent>
    </Card>
  );
}

function ComparisonResult({ report }: { report: ComparisonReport }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ProvenanceBadge
          provenance={report.fixture_only ? "SYNTHETIC" : "REAL_FEED"}
        />
        <Pill>Not a counted trial</Pill>
        <Pill>
          Historical baseline:{" "}
          {report.historical_comparison_status ===
          "NOT_EVALUATED_NO_MATCHED_BASELINE"
            ? "not evaluated (no matched baseline)"
            : humanize(report.historical_comparison_status)}
        </Pill>
      </div>
      <div className="space-y-2">
        <p className="font-medium">Primary sessions (shadows excluded)</p>
        <Totals totals={report.primary_totals} />
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-lg border p-3">
          <p className="font-medium">Model 6 without hedge</p>
          {report.model6_without_hedge ? (
            <Totals totals={report.model6_without_hedge} />
          ) : (
            <p className="text-muted-foreground">
              Not available for this selection.
            </p>
          )}
        </div>
        <div className="rounded-lg border p-3">
          <p className="font-medium">
            Model 6 with hedge ({report.selected_primary_hedge_count} hedge
            {report.selected_primary_hedge_count === 1 ? "" : "s"})
          </p>
          {report.model6_with_hedge ? (
            <>
              <Totals totals={report.model6_with_hedge} />
              <p className="mt-1 text-xs text-muted-foreground">
                Hedge counted once across the period. Do not add this to the
                primary total.
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">
              No primary hedge was selected, so there is no with-hedge total.
            </p>
          )}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="py-1">Session</th>
              <th>Role</th>
              <th>Net</th>
              <th>Fees</th>
              <th>Position</th>
            </tr>
          </thead>
          <tbody>
            {report.items.map((item) => (
              <tr key={item.trial.trial_id} className="border-t">
                <td className="py-1">
                  {modelLabel(item.trial.scope.model)}{" "}
                  {item.trial.scope.configuration} · {item.trial.scope.expiry}
                </td>
                <td>{item.trial.scope.shadow ? "Shadow" : "Primary"}</td>
                <td className={moneyTone(item.totals.realized_net)}>
                  {formatMoney(item.totals.realized_net)}
                </td>
                <td>{formatMoney(item.totals.realized_fees)}</td>
                <td>{humanize(item.current_position_status ?? "none")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div>
        <p className="font-medium">Open exposure (primary, held now)</p>
        {report.primary_open_exposure.length ? (
          <ul className="text-xs">
            {report.primary_open_exposure.map((e) => (
              <li key={e.key}>
                {indexLabel(e.index)} {e.expiry} {e.strike} {e.option_type}: net{" "}
                {e.net_units} (buy {e.buy_units} / sell {e.sell_units})
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Nothing is held.</p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          Held contract quantities only, not market value, margin or maximum
          loss.
        </p>
      </div>
    </div>
  );
}

function KeyValues({ data }: { data: OpenObject }) {
  const scalars = Object.entries(data).filter(
    ([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v),
  );
  return (
    <>
      <dl className="grid gap-x-4 gap-y-1 text-xs sm:grid-cols-2">
        {scalars.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2 border-b py-0.5">
            <dt className="text-muted-foreground">{humanize(k)}</dt>
            <dd className="text-right">{v === null ? "—" : String(v)}</dd>
          </div>
        ))}
      </dl>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer">Full evidence</summary>
        <pre className="mt-1 max-h-80 overflow-auto whitespace-pre-wrap">
          {JSON.stringify(data, null, 2)}
        </pre>
      </details>
    </>
  );
}

function MeasurementCard({ trial }: { trial: TrialSummary }) {
  const today = todayIst();
  const [from, setFrom] = useState(addDays(today, -6));
  const [to, setTo] = useState(today);
  const invalid = rangeError(from, to);
  const [requested, setRequested] = useState(false);
  const report = useQuery({
    queryKey: ["expanded", "measurement", trial.trial_id, from, to],
    queryFn: () => getMeasurement(trial.trial_id, from, to),
    enabled: requested && !invalid,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Measurement report</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">
          Observed forward market-data updates for this session: days, minutes,
          gaps, spreads and depth. Missing intervals are not assumed covered.
          Observed days do not approve the quote-age policy.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <RangeControls
            from={from}
            to={to}
            onFrom={(v) => {
              setFrom(v);
              setRequested(false);
            }}
            onTo={(v) => {
              setTo(v);
              setRequested(false);
            }}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!!invalid}
            onClick={() => setRequested(true)}
          >
            Load measurement
          </Button>
        </div>
        {invalid && <Alert tone="neutral">{invalid}</Alert>}
        {report.error && <Alert tone="bad">{report.error.message}</Alert>}
        {report.isFetching && <Empty>Loading…</Empty>}
        {report.data && <KeyValues data={report.data.measurement} />}
      </CardContent>
    </Card>
  );
}

const CRITERION_TEXT: Record<string, string> = {
  PASS: "Pass",
  FAIL: "Fail",
  NOT_APPLICABLE: "Not applicable",
  NOT_EVALUATED: "Not evaluated",
};

function AssessmentCard({
  trials,
  selected,
}: {
  trials: TrialSummary[];
  selected: TrialSummary | undefined;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const ids = picked.length ? picked : selected ? [selected.trial_id] : [];
  const assess = useMutation({
    mutationFn: () => assessTrials({ trial_ids: ids, baselines: [] }),
  });
  const a = assess.data?.assessment as
    (OpenObject & { criteria?: Record<string, string> }) | undefined;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Assessment report</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">
          Checks sessions from one exact scope against the numerical criteria.
          With no historical baseline supplied, matching criteria report what is
          missing instead of passing. Baselines you declare are not
          independently verified.
        </p>
        <SessionPicker
          trials={trials}
          picked={picked}
          onToggle={(id) =>
            setPicked((c) =>
              c.includes(id) ? c.filter((x) => x !== id) : [...c, id],
            )
          }
          max={100}
        />
        <Button
          size="sm"
          disabled={!ids.length || assess.isPending}
          onClick={() => assess.mutate()}
        >
          {assess.isPending
            ? "Assessing…"
            : `Assess ${ids.length} session${ids.length === 1 ? "" : "s"}`}
        </Button>
        {assess.error && <Alert tone="bad">{assess.error.message}</Alert>}
        {a && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Pill tone={a.criteria_met ? "good" : "warn"}>
                Criteria {a.criteria_met ? "met" : "not met"}
              </Pill>
              <Pill>Counted trial: {String(a.counted_trial ?? false)}</Pill>
              <Pill tone="info">
                Live acceptance: {humanize(a.live_acceptance_status)}
              </Pill>
              <ProvenanceBadge
                provenance={a.fixture_only ? "SYNTHETIC" : "REAL_FEED"}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Criteria met, counted trial and live acceptance are separate. A
              numerical pass does not establish live acceptance or
              profitability.
            </p>
            {a.criteria && (
              <ul className="grid gap-1 text-xs sm:grid-cols-2">
                {Object.entries(a.criteria).map(([name, state]) => (
                  <li
                    key={name}
                    className="flex justify-between border-b py-0.5"
                  >
                    <span>{humanize(name)}</span>
                    <span>{CRITERION_TEXT[state] ?? humanize(state)}</span>
                  </li>
                ))}
              </ul>
            )}
            <KeyValues data={a} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
