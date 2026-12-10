import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ExecutionStatus } from "@/api/expandedPaper";
import { ExpandedPaper } from "./ExpandedPaper";
import {
  TRIAL_ID,
  candlePage,
  catalogue,
  preflightResult,
  comparison,
  financial,
  openMargin,
  periodReport,
  setups,
  statusPanel,
  trial,
} from "./fixtures";

type Call = { url: string; init?: RequestInit };
let calls: Call[];
let execution: ExecutionStatus;
let statusFails: boolean;
let trials = [trial()];
let prepared = false;
let preflightSelection = true;
let candleResponse = candlePage();
let preflightBlocking: string[] = [];
let reportOpenMargin: ReturnType<typeof openMargin> | null = null;
let decisionReasons: string[] = [];
let eventTypes: string[] = [];
const preparation = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  index: "NIFTY",
  session_date: "2026-12-05",
  data_prepared: true,
  blockers: [],
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function backend(url: string) {
  let path = url.replace(/^.*\/api\/v1\/option-trials/, "");
  // Other listed trials share the main trial's answers, with their own status.
  const other = trials.find(
    (t) => t.trial_id !== TRIAL_ID && path.startsWith(`/${t.trial_id}/`),
  );
  if (other && path.startsWith(`/${other.trial_id}/status`))
    return json(statusPanel(execution, {}, other));
  if (other) path = path.replace(other.trial_id, TRIAL_ID);
  if (path.startsWith("/setups"))
    return json({
      items: path.includes("index=NIFTY") ? setups() : [],
    });
  if (path.startsWith("/catalogue")) return json(catalogue());
  if (path.startsWith("/preparations"))
    return json({
      items: prepared ? [preparation] : [],
      day: "x",
      as_of: "x",
    });
  if (path.startsWith("/preflight"))
    return json(
      preflightResult(
        preflightBlocking.length
          ? { eligible: false, blocking: preflightBlocking }
          : {},
        !!preflightSelection,
      ),
    );
  if (path.startsWith("/versions")) return json({ id: "v1" }, 201);
  if (path.startsWith(`/${TRIAL_ID}/candles`)) return json(candleResponse);
  if (path.startsWith(`/${TRIAL_ID}/status`))
    return statusFails
      ? json({ error: { message: "Backend unavailable" } }, 500)
      : json(statusPanel(execution, {}, { fixture_only: false }));
  if (path.startsWith(`/${TRIAL_ID}/report/period`))
    return json(periodReport());
  if (path.startsWith(`/${TRIAL_ID}/report`))
    return json({ ...financial(), open_margin: reportOpenMargin });
  if (path.startsWith(`/${TRIAL_ID}/decisions`))
    return json({
      items: decisionReasons.length
        ? [
            {
              ...statusPanel("SKIPPED", {}, {}).latest_decision!,
              reasons: decisionReasons,
            },
          ]
        : [],
      next_cursor: null,
    });
  if (path.startsWith(`/${TRIAL_ID}/events`))
    return json({
      items: eventTypes.map((type, i) => ({
        created_at: "2026-12-05T04:00:00Z",
        payload: {},
        sequence: i + 1,
        type,
        version: "1",
      })),
      next_after_sequence: null,
    });
  if (path.startsWith(`/${TRIAL_ID}/commands/`))
    return json({
      action: "FLATTEN",
      command_id: "c1",
      status: "APPLIED",
      trial_id: TRIAL_ID,
      result: { outcome: "QUEUED" },
    });
  if (path.startsWith(`/${TRIAL_ID}/commands`))
    return json(
      {
        action: "FLATTEN",
        command_id: "c1",
        status: "PENDING",
        trial_id: TRIAL_ID,
      },
      202,
    );
  if (path.startsWith("/reports/compare")) return json(comparison());
  if (path.startsWith("/reports/assessment"))
    return json({
      assessment: {
        criteria: {
          minimum_completed_trades: "FAIL",
          historical_alignment: "NOT_EVALUATED",
        },
        criteria_met: false,
        counted_trial: false,
        live_acceptance_status:
          "MEASUREMENT_AND_COUNTED_POLICY_ACCEPTANCE_REQUIRED",
        fixture_only: false,
      },
      trials: [],
    });
  if (path === "" || path.startsWith("?"))
    return json({ items: trials, next_after_id: null });
  return json({ error: { message: `Unexpected ${path}` } }, 404);
}

function renderPage(path = "/paper") {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/paper/*" element={<ExpandedPaper />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  calls = [];
  execution = "WAITING";
  statusFails = false;
  trials = [trial()];
  prepared = false;
  preflightSelection = true;
  candleResponse = candlePage();
  preflightBlocking = [];
  reportOpenMargin = null;
  decisionReasons = [];
  eventTypes = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(input), init });
      return backend(String(input));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

it.each([
  ["WAITING", "Waiting"],
  ["SKIPPED", "Skipped"],
  ["OPEN", "Open"],
  ["EXIT_PENDING", "Exit pending"],
  ["AWAITING_SETTLEMENT", "Awaiting settlement"],
  ["UNRESOLVED", "Unresolved"],
] as const)("shows the %s outcome distinctly", async (state, label) => {
  execution = state;
  renderPage();
  expect(
    (await screen.findAllByText(label, { selector: "span" })).length,
  ).toBeGreaterThan(0);
  if (state === "SKIPPED")
    expect(await screen.findAllByText(/market was flat/)).toBeTruthy();
  if (state === "OPEN")
    expect((await screen.findAllByText(/102.50/)).length).toBeGreaterThan(0);
});

it("restores the saved trial in Reports after the browser is reopened", async () => {
  const other = trial({
    trial_id: "77777777-7777-4777-8777-777777777777",
    fixture_only: true,
    provenance: "SYNTHETIC",
    scope: { ...trial().scope, model: "MODEL5", configuration: "5A" },
  });
  trials = [other, trial()];
  localStorage.setItem("stockbot-expanded-paper-session", TRIAL_ID);
  renderPage("/paper/reports");
  await screen.findByRole("heading", { name: /Model 6A/ });
  const options = screen.getAllByRole("option").map((o) => o.textContent);
  expect(options.some((o) => o?.includes("Test data"))).toBe(true);
  expect(options.some((o) => o?.includes("SYNTHETIC"))).toBe(false);
  expect(screen.getAllByText("Live prices").length).toBeGreaterThan(0);
});

it("keeps the last good data and labels it stale when a refresh fails", async () => {
  renderPage();
  await screen.findAllByText("Waiting", { selector: "span" });
  statusFails = true;
  await waitFor(
    () => expect(screen.queryByText(/may be stale/)).not.toBeNull(),
    { timeout: 6000 },
  );
  expect(
    screen.getAllByText("Waiting", { selector: "span" }).length,
  ).toBeGreaterThan(0);
}, 10000);

it("shows blocked setups as blocked and never offers to start them", async () => {
  renderPage("/paper/start");
  const model4 = await screen.findByTestId("setup-MODEL4-NIFTY");
  expect(model4.textContent).toContain("Blocked");
  expect(model4.closest("details")).not.toBeNull();
  expect(
    screen.getByTestId("setup-MODEL6-NIFTY").closest("details"),
  ).toBeNull();
  expect(model4.querySelector("button")).toBeNull();
  const scaled = screen.getByTestId("setup-MODEL2-SENSEX");
  expect(scaled.textContent).toContain("Blocked");
  expect(scaled.textContent).toContain(
    "Not available yet: waiting for BSE access and data checks",
  );
  expect(scaled.textContent).not.toMatch(/partner/i);
  expect(screen.getByTestId("setup-MODEL6-NIFTY").textContent).toContain(
    "Available",
  );
});

it("shows that all partner decisions are answered", async () => {
  renderPage();
  await screen.findByText("Your decisions: all answered (5 Dec 2026)");
  expect(screen.queryByText(/awaiting/i)).toBeNull();
});

it("presents the scaled-feed preflight code as not available yet", async () => {
  prepared = true;
  preflightBlocking = ["SCALED_REAL_FEED_ADMISSION_PENDING_ACCESS_AND_DATA"];
  renderPage("/paper/start");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/Prepared for/);
  fireEvent.change(screen.getByLabelText("Expiry date"), {
    target: { value: "2026-12-10" },
  });
  await screen.findByText(
    "Not available yet: waiting for BSE access and data checks",
  );
  expect(screen.queryByText(/SCALED_REAL_FEED/)).toBeNull();
});

it("shows logged-only flags as warnings and shadow stops as notes", async () => {
  decisionReasons = [
    "WOULD_PAUSE_DAILY",
    "MAXLOSS_OVER",
    "STOP_SHADOW_BIDASK",
    "STRIKE_SUB",
    "BRAND_NEW_CODE",
  ];
  eventTypes = ["LOSS_STREAK_RESUMED"];
  renderPage();
  const daily = (await screen.findAllByTestId("reason-WOULD_PAUSE_DAILY"))[0];
  expect(daily.textContent).toContain("Daily loss limit would have paused");
  expect(daily.textContent).toContain("logged only — no trade was blocked");
  expect(daily.className).toContain("amber");
  expect(screen.getAllByTestId("reason-MAXLOSS_OVER")[0].textContent).toContain(
    "logged only — no trade was blocked",
  );
  const shadow = screen.getAllByTestId("reason-STOP_SHADOW_BIDASK")[0];
  expect(shadow.textContent).toContain("never an exit");
  expect(shadow.className).toContain("sky");
  expect(screen.getAllByTestId("reason-STRIKE_SUB")[0].className).toContain(
    "sky",
  );
  expect((await screen.findAllByText("BRAND_NEW_CODE")).length).toBeGreaterThan(
    0,
  );
  await screen.findByText("Trading resumed after a loss-streak pause.");
});

it("shows open margin for all models, with estimated basis and missing count", async () => {
  reportOpenMargin = openMargin();
  renderPage();
  const panel = await screen.findByTestId("open-margin");
  await waitFor(() => expect(panel.textContent).toContain("₹1,50,000.00"));
  expect(panel.textContent).toContain("Margin in use (all models)");
  expect(panel.textContent).toContain("How it is measured: estimated");
  expect(panel.textContent).toContain("1 without a margin figure");
  expect(panel.textContent).not.toContain("ASSUMED");
});

it("handles a report without open margin", async () => {
  renderPage();
  const panel = await screen.findByTestId("open-margin");
  expect(panel.textContent).toContain("Not available yet.");
});

it("explains when no market inputs are prepared and blocks starting", async () => {
  renderPage("/paper/start");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/No market data is prepared for today/);
  expect(
    screen
      .getByRole("button", { name: "Start trial" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Check again" })
      .hasAttribute("disabled"),
  ).toBe(true);
});

it("confirms flatten, sends the revision with an idempotency key and reports the result", async () => {
  execution = "OPEN";
  renderPage();
  fireEvent.click(
    await screen.findByRole("button", { name: "Close position" }),
  );
  expect(screen.getByRole("alertdialog").textContent).toContain(
    "completes separately",
  );
  expect(calls.some((c) => c.url.endsWith("/commands"))).toBe(false);
  fireEvent.click(
    screen.getByRole("button", { name: /Confirm: close position/ }),
  );
  await screen.findByText(/Close position applied/, undefined, {
    timeout: 4000,
  });
  const post = calls.find(
    (c) => c.url.endsWith("/commands") && c.init?.method === "POST",
  )!;
  expect(JSON.parse(String(post.init?.body))).toEqual({
    action: "FLATTEN",
    expected_revision: 3,
    reason: "Operator flatten",
  });
  expect(
    (post.init?.headers as Record<string, string>)["Idempotency-Key"],
  ).toBeTruthy();
  expect(localStorage.getItem("stockbot-expanded-paper-operation")).toBeNull();
}, 10000);

it("shows period, comparison and assessment reports with their caveats", async () => {
  trials = [
    trial(),
    trial({
      trial_id: "99999999-9999-4999-8999-999999999999",
      scope: { ...trial().scope, shadow: true, configuration: "6B" },
    }),
  ];
  renderPage("/paper/reports");
  await screen.findByText("2026-12-04");
  fireEvent.click(screen.getByText(/^Advanced:/));
  const boxes = await screen.findAllByRole("checkbox");
  fireEvent.click(boxes[0]);
  fireEvent.click(boxes[1]);
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  await screen.findByText(/Model 6 with hedge \(1 hedge\)/);
  expect(
    screen.getByText(/not evaluated \(no matched baseline\)/),
  ).toBeTruthy();
  expect(screen.getAllByText("Comparison run").length).toBeGreaterThan(0);
  expect(screen.getByText("Open position")).toBeTruthy();
  const post = calls.find((c) => c.url.endsWith("/reports/compare"))!;
  expect(JSON.parse(String(post.init?.body)).trial_ids).toHaveLength(2);

  fireEvent.click(screen.getAllByRole("button", { name: /Assess/ })[0]);
  await screen.findByText("Criteria not met");
  expect(screen.getByText("Counted trial: No")).toBeTruthy();
  expect(screen.getByText("Not evaluated")).toBeTruthy();
  const assess = calls.find((c) => c.url.endsWith("/reports/assessment"))!;
  expect(JSON.parse(String(assess.init?.body)).baselines).toEqual([]);
});

it("resumes an interrupted operator request after a reload using its saved key", async () => {
  execution = "OPEN";
  localStorage.setItem(
    "stockbot-expanded-paper-operation",
    JSON.stringify({
      kind: "command",
      id: "op",
      trialId: TRIAL_ID,
      body: { action: "PAUSE", expected_revision: 3, reason: "Operator pause" },
      key: "saved-key-1",
    }),
  );
  renderPage();
  await screen.findByText(/Pause applied/, undefined, { timeout: 4000 });
  const post = calls.find(
    (c) => c.url.endsWith("/commands") && c.init?.method === "POST",
  )!;
  expect(
    (post.init?.headers as Record<string, string>)["Idempotency-Key"],
  ).toBe("saved-key-1");
}, 10000);

it("pre-fills approved policies from the backend selection and starts only when eligible", async () => {
  prepared = true;
  renderPage("/paper/models?tab=setup");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/Prepared for 2026-12-05/);
  fireEvent.change(screen.getByLabelText("Expiry date"), {
    target: { value: "2026-12-10" },
  });
  const start = screen.getByRole("button", { name: "Start trial" });
  expect(start.hasAttribute("disabled")).toBe(true);
  await screen.findByText("Ready to start");
  expect(screen.getByText(/Will be checked when you start/)).toBeTruthy();
  expect(screen.getByText(/filled in/)).toBeTruthy();
  const selects = [
    "Signal rules",
    "Trading calendar",
    "Instrument list",
    "Paper-trading rules",
  ].map((name) => screen.getByLabelText(name)) as HTMLSelectElement[];
  expect(selects.map((s) => s.value)).toEqual([
    "a1111111-1111-4111-8111-111111111111",
    "a2222222-2222-4222-8222-222222222222",
    "a3333333-3333-4333-8333-333333333333",
    "a4444444-4444-4444-8444-444444444444",
  ]);
  await waitFor(() => expect(start.hasAttribute("disabled")).toBe(false));
});

it("asks the operator to choose when the backend gives no single selection", async () => {
  prepared = true;
  preflightSelection = false;
  renderPage("/paper/start");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/Prepared for/);
  fireEvent.change(screen.getByLabelText("Expiry date"), {
    target: { value: "2026-12-10" },
  });
  await screen.findByText(/Choose the approved rules/);
  expect(
    screen
      .getByRole("button", { name: "Start trial" })
      .hasAttribute("disabled"),
  ).toBe(true);
});

it("draws backend candles and reports skipped incomplete bars", async () => {
  renderPage();
  await screen.findByText(/2 incomplete bars skipped/);
  expect(screen.getByRole("img", { name: /candlestick/ })).toBeTruthy();
  const call = calls.find((c) => c.url.includes("/candles"))!;
  expect(call.url).toContain("series=SPOT");
});

it("explains a session with no market preparation instead of charting", async () => {
  candleResponse = candlePage({ instrument_key: null, items: [] });
  renderPage();
  await screen.findByText(/no market preparation/);
});

it("checks readiness by itself once the expiry is chosen", async () => {
  prepared = true;
  renderPage("/paper/models?start=1");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/Prepared for 2026-12-05/);
  expect(calls.some((c) => c.url.includes("/preflight"))).toBe(false);
  fireEvent.change(screen.getByLabelText("Expiry date"), {
    target: { value: "2026-12-10" },
  });
  await screen.findByText("Ready to start");
  expect(calls.filter((c) => c.url.includes("/preflight"))).toHaveLength(1);
});

it("keeps the start steps on their own tab and opens them from Today", async () => {
  renderPage();
  await screen.findByRole("heading", { name: /Model 6A/ });
  expect(screen.queryByText("1. Pick a model")).toBeNull();
  const nav = screen.getByRole("navigation", {
    name: "Paper trading sections",
  });
  fireEvent.click(within(nav).getByRole("link", { name: "Start a trial" }));
  await screen.findByText("1. Pick a model");
});

it.each([
  ["/paper/models", "Trials today"],
  ["/paper/models?start=1", "1. Pick a model"],
  ["/paper/nonsense", "Trials today"],
])("sends the old link %s to the right tab", async (path, text) => {
  renderPage(path);
  await screen.findByText(text);
});

it("shows one card per trial today with plain figures and nothing to attend to", async () => {
  trials = [
    trial(),
    trial({
      trial_id: "99999999-9999-4999-8999-999999999999",
      scope: { ...trial().scope, shadow: true, configuration: "6B" },
    }),
  ];
  renderPage();
  const card = await screen.findByRole("article", { name: /Model 6A/ });
  await waitFor(() => expect(card.textContent).toContain("₹1,250.50"));
  expect(card.textContent).toContain("Today's profit or loss");
  expect(card.textContent).toContain("Open position");
  expect(card.textContent).toContain("Running");
  const shadow = screen.getByRole("article", { name: /Model 6B/ });
  expect(shadow.textContent).toContain("Comparison run");
  expect(
    screen.getByRole("button", { name: "Hide controls and details" }),
  ).toBeTruthy();
  await screen.findByText("Nothing needs your attention right now.");
});

it("puts a result that needs review in the attention area", async () => {
  execution = "UNRESOLVED";
  renderPage();
  const strip = await screen.findByTestId("alerts-strip");
  await waitFor(() =>
    expect(strip.textContent).toContain("needs a person to review it"),
  );
});

it("keeps raw codes and hashes behind the troubleshooting details", async () => {
  renderPage();
  const details = (await screen.findByText("Details for troubleshooting"))
    .parentElement as HTMLDetailsElement;
  expect(details.open).toBe(false);
  expect(details.textContent).toContain("Definition hash");
  expect(details.textContent).toContain("Ledger check");
});

it("shows decisions and events in one timeline with filter chips", async () => {
  decisionReasons = ["MAXLOSS_OVER"];
  eventTypes = ["LOSS_STREAK_RESUMED", "SESSION_CREATED"];
  renderPage();
  await screen.findByText("Activity");
  await screen.findAllByText("Session created");
  expect(screen.getAllByText("Decision").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "Decisions" }));
  expect(screen.queryByText("Session created")).toBeNull();
  expect(screen.getAllByText("Decision").length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole("button", { name: "System events" }));
  expect(screen.getByText("Session created")).toBeTruthy();
  expect(screen.queryByText("Decision")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Alerts" }));
  expect(screen.queryByText("Session created")).toBeNull();
});

it("offers the download in Reports and warns in one attention area", async () => {
  eventTypes = ["LOSS_STREAK_RESUMED"];
  const view = renderPage("/paper/reports");
  expect(
    await screen.findByRole("button", { name: "Download log (CSV)" }),
  ).toBeTruthy();
  view.unmount();
  renderPage();
  const strip = await screen.findByTestId("alerts-strip");
  await waitFor(() =>
    expect(strip.textContent).toContain(
      "Trading resumed after a loss-streak pause.",
    ),
  );
  expect(strip.textContent).toContain("Your decisions: all answered");
});

it("keeps a stopped trial that still holds a position on Today", async () => {
  const stopped = trial({
    trial_id: "55555555-5555-4555-8555-555555555555",
    state: "STOPPED",
    scope: { ...trial().scope, expiry: "2026-01-01", configuration: "6B" },
  });
  trials = [stopped];
  execution = "OPEN";
  renderPage();
  const card = await screen.findByRole("article", { name: /Model 6B/ });
  await waitFor(() =>
    expect(card.textContent).toContain("Stopped – position still open"),
  );
  const strip = screen.getByTestId("alerts-strip");
  await waitFor(() =>
    expect(strip.textContent).toContain(
      "Stopped – position still open. The trial has ended",
    ),
  );
});

it("leaves a stopped past trial with nothing held off Today", async () => {
  trials = [
    trial({
      trial_id: "55555555-5555-4555-8555-555555555555",
      state: "STOPPED",
      scope: { ...trial().scope, expiry: "2026-01-01" },
    }),
  ];
  execution = "CLOSED";
  renderPage();
  await screen.findByText(/Nothing is running today/);
});

it("names the variant without repeating the model number", async () => {
  renderPage();
  await screen.findByRole("heading", {
    name: "Model 6A · Nifty · expiry 10 Dec",
  });
});
