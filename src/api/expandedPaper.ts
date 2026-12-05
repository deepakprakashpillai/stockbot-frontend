import type { components } from "./generated/expanded-paper";
import { authenticatedFetch } from "./client";
import { getRuntimeConfig } from "../lib/config";

type S = components["schemas"];

export type OptionModel = S["OptionModel"];
export type OptionIndex = S["OptionIndex"];
export type TrialSummary = S["OptionTrialSummary"];
export type TrialPage = S["OptionTrialPage"];
export type Setup = S["OptionSetup"];
export type PreflightBody = S["OptionPreflightBody"];
export type PreflightResult = S["OptionPreflightResult"];
export type StatusPanel = S["OptionStatusPanel"];
export type TrialDetail = S["OptionTrialDetail"];
export type FeedStatus = S["OptionFeedStatus"];
export type LatestDecision = S["OptionLatestDecision"];
export type ScheduleStatus = S["OptionScheduleStatus"];
export type FinancialReport = S["OptionFinancialReport"];
export type PeriodReport = S["OptionPeriodReport"];
export type PeriodAmounts = S["OptionPeriodAmounts"];
export type ComparisonReport = S["OptionComparisonReport"];
export type MeasurementReport = S["OptionMeasurementReport"];
export type AssessmentReport = S["OptionAssessmentReport"];
export type CommandReceipt = S["OptionCommandReceipt"];
export type CommandBody = S["OptionCommandBody"];
export type DraftBody = S["OptionDraftCreate"];
export type DraftReceipt = S["OptionDraftReceipt"];
export type VersionView = S["OptionVersionView"];
export type ExecutionStatus = S["OptionTrialDetail"]["execution_status"];
export type GroupBy = S["OptionComparisonBody"]["group_by"];

export type OpenObject = Record<string, unknown>;
export type DecisionRow = S["OptionDecision"];
export type PreparationRow = S["OptionPreparationSummary"];
export type AuditEvent = S["OptionAuditEvent"];
export type FillRecord = S["OptionFillRecord"];
export type Catalogue = S["OptionCatalogue"];
export type CandlePage = S["OptionCandlePage"];
export type Candle = S["OptionCandle"];
export type PolicyCandidate = S["OptionPolicyCandidate"];

export class ExpandedApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "ExpandedApiError";
  }
}

const base = () => `${getRuntimeConfig().apiBaseUrl}/api/v1/option-trials`;

function failure(status: number, data: unknown): ExpandedApiError {
  const body = (data ?? {}) as {
    error?: { message?: string; code?: string };
    detail?: unknown;
  };
  const message =
    body.error?.message ??
    (typeof body.detail === "string" ? body.detail : undefined) ??
    ({
      401: "Sign in again to continue.",
      403: "The request origin or access was rejected.",
      404: "That session or item was not found.",
      409: "The saved state changed or a rule blocked the request.",
      422: "The request was not valid.",
      429: "Too many requests. Wait a moment and try again.",
    }[status] as string | undefined) ??
    `Request failed (${status}).`;
  return new ExpandedApiError(message, status, body.error?.code);
}

type Options = {
  method?: "GET" | "POST";
  body?: unknown;
  idempotencyKey?: string;
  query?: Record<string, string | number | undefined | null>;
};

async function send(path: string, options: Options = {}): Promise<Response> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(options.query ?? {}))
    if (value !== undefined && value !== null && value !== "")
      params.set(key, String(value));
  const query = params.size ? `?${params}` : "";
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.idempotencyKey)
    headers["Idempotency-Key"] = options.idempotencyKey;
  let response: Response;
  try {
    response = await authenticatedFetch(`${base()}${path}${query}`, {
      method: options.method ?? (options.body === undefined ? "GET" : "POST"),
      headers,
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ExpandedApiError("The backend could not be reached.", 0);
  }
  return response;
}

async function call<T>(path: string, options: Options = {}): Promise<T> {
  const response = await send(path, options);
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw failure(response.status, data);
  return data as T;
}

export const newKey = () => crypto.randomUUID();

export type TrialFilters = {
  model?: OptionModel | "";
  index?: OptionIndex | "";
  shadow?: boolean | "";
  expiry?: string;
};

export async function listTrials(filters: TrialFilters = {}) {
  const items: TrialSummary[] = [];
  let after: string | null = null;
  do {
    const page: TrialPage = await call<TrialPage>("", {
      query: {
        model: filters.model,
        index: filters.index,
        shadow:
          filters.shadow === undefined || filters.shadow === ""
            ? undefined
            : String(filters.shadow),
        expiry: filters.expiry,
        after_id: after,
        limit: 200,
      },
    });
    items.push(...page.items);
    after = page.next_after_id;
  } while (after);
  return items;
}

export const listSetups = (index: OptionIndex) =>
  call<S["OptionSetupPage"]>("/setups", { query: { index } }).then(
    (page) => page.items,
  );

export const listPreparations = (day?: string) =>
  call<S["OptionPreparationPage"]>("/preparations", { query: { day } });

export const getCatalogue = () => call<Catalogue>("/catalogue");
export const getCandles = (
  trialId: string,
  fromDay: string,
  toDay: string,
  series: "SPOT" | "VIX" = "SPOT",
) =>
  call<CandlePage>(`/${trialId}/candles`, {
    query: { from_day: fromDay, to_day: toDay, series },
  });

export const preflight = (body: PreflightBody) =>
  call<PreflightResult>("/preflight", { body });
export const createVersion = (body: S["OptionVersionCreate"], key: string) =>
  call<VersionView>("/versions", { body, idempotencyKey: key });
export const createDraft = (body: DraftBody, key: string) =>
  call<DraftReceipt>("", { body, idempotencyKey: key });
export const sendCommand = (trialId: string, body: CommandBody, key: string) =>
  call<CommandReceipt>(`/${trialId}/commands`, { body, idempotencyKey: key });
export const getCommand = (trialId: string, commandId: string) =>
  call<CommandReceipt>(`/${trialId}/commands/${commandId}`);
export const getStatus = (trialId: string) =>
  call<StatusPanel>(`/${trialId}/status`);
export const getFeed = (trialId: string) =>
  call<FeedStatus>(`/${trialId}/feed`);
export const getReport = (trialId: string) =>
  call<FinancialReport>(`/${trialId}/report`);
export const getPeriodReport = (
  trialId: string,
  fromDay: string,
  toDay: string,
  groupBy: "DAY" | "ISO_WEEK",
) =>
  call<PeriodReport>(`/${trialId}/report/period`, {
    query: { from_day: fromDay, to_day: toDay, group_by: groupBy },
  });
export const getExpiryReport = (trialId: string) =>
  call<PeriodReport>(`/${trialId}/report/expiry`);
export const getMeasurement = (
  trialId: string,
  fromDay: string,
  toDay: string,
) =>
  call<MeasurementReport>(`/${trialId}/report/measurement`, {
    query: { from_day: fromDay, to_day: toDay },
  });
export const compareTrials = (body: S["OptionComparisonBody"]) =>
  call<ComparisonReport>("/reports/compare", { body });
export const assessTrials = (body: S["OptionAssessmentBody"]) =>
  call<AssessmentReport>("/reports/assessment", { body });

export async function listDecisions(trialId: string, keep = 100) {
  const rows: DecisionRow[] = [];
  let cursor: Record<string, number> | null = null;
  do {
    const page: S["OptionDecisionPage"] = await call<S["OptionDecisionPage"]>(
      `/${trialId}/decisions`,
      {
        query: {
          limit: 200,
          after_sequence: cursor?.after_sequence,
          after_ordinal: cursor?.after_ordinal,
        },
      },
    );
    rows.push(...page.items);
    cursor = page.next_cursor;
  } while (cursor);
  return rows.slice(-keep).reverse();
}

export async function listEvents(trialId: string, keep = 100) {
  const rows: AuditEvent[] = [];
  let after: number | null = null;
  do {
    const page: S["OptionAuditPage"] = await call<S["OptionAuditPage"]>(
      `/${trialId}/events`,
      { query: { limit: 200, after_sequence: after } },
    );
    rows.push(...page.items);
    after = page.next_after_sequence;
  } while (after !== null);
  return rows.slice(-keep).reverse();
}

export type CsvDownload = {
  blob: Blob;
  filename: string;
  rows: string | null;
  sha256: string | null;
};

/** Failures come back as JSON, so status and content type are checked first. */
export async function downloadAuditCsv(
  trialId: string,
  day: string,
): Promise<CsvDownload> {
  const response = await send(`/${trialId}/audit.csv`, { query: { day } });
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || type.includes("application/json")) {
    const data: unknown = await response.json().catch(() => undefined);
    throw failure(response.status, data);
  }
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename =
    /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition)?.[1] ??
    `audit-${day}.csv`;
  return {
    blob: await response.blob(),
    filename: decodeURIComponent(filename),
    rows: response.headers.get("X-Export-Rows"),
    sha256: response.headers.get("X-Content-SHA256"),
  };
}
