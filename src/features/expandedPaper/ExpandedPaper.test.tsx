import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ExecutionStatus } from "@/api/expandedPaper";
import { ExpandedPaper } from "./ExpandedPaper";
import {
  TRIAL_ID,
  comparison,
  financial,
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

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function backend(url: string) {
  const path = url.replace(/^.*\/api\/v1\/option-trials/, "");
  if (path.startsWith("/setups"))
    return json({
      items: path.includes("index=NIFTY") ? setups() : [],
    });
  if (path.startsWith("/preparations"))
    return json({ items: [], day: "x", as_of: "x" });
  if (path.startsWith(`/${TRIAL_ID}/status`))
    return statusFails
      ? json({ error: { message: "Backend unavailable" } }, 500)
      : json(statusPanel(execution, {}, { fixture_only: false }));
  if (path.startsWith(`/${TRIAL_ID}/report/period`))
    return json(periodReport());
  if (path.startsWith(`/${TRIAL_ID}/report`)) return json(financial());
  if (path.startsWith(`/${TRIAL_ID}/decisions`))
    return json({ items: [], next_cursor: null });
  if (path.startsWith(`/${TRIAL_ID}/events`))
    return json({ items: [], next_after_sequence: null });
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

function renderPage(path = "/paper/models") {
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={[path]}>
        <ExpandedPaper />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  calls = [];
  execution = "WAITING";
  statusFails = false;
  trials = [trial()];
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
    expect(await screen.findByText(/market was flat/)).toBeTruthy();
  if (state === "OPEN")
    expect((await screen.findAllByText(/102.50/)).length).toBeGreaterThan(0);
});

it("restores the saved session after the browser is reopened", async () => {
  const other = trial({
    trial_id: "77777777-7777-4777-8777-777777777777",
    fixture_only: true,
    scope: { ...trial().scope, model: "MODEL5", configuration: "5A" },
  });
  trials = [other, trial()];
  localStorage.setItem("stockbot-expanded-paper-session", TRIAL_ID);
  renderPage();
  await screen.findByRole("heading", { name: /Model 6 6A/ });
  const options = screen.getAllByRole("option").map((o) => o.textContent);
  expect(options.some((o) => o?.includes("SYNTHETIC"))).toBe(true);
  expect(screen.getAllByText("Real-feed paper").length).toBeGreaterThan(0);
});

it("keeps the last good data and labels it stale when a refresh fails", async () => {
  renderPage();
  await screen.findByText("Waiting", { selector: "span" });
  statusFails = true;
  fireEvent.click(screen.getByRole("tab", { name: "Session" }));
  await waitFor(
    () => expect(screen.queryByText(/may be stale/)).not.toBeNull(),
    { timeout: 6000 },
  );
  expect(screen.getByText("Waiting", { selector: "span" })).toBeTruthy();
}, 10000);

it("shows blocked setups as blocked and never offers to start them", async () => {
  renderPage("/paper/models?tab=setup");
  const model4 = await screen.findByTestId("setup-MODEL4-NIFTY");
  expect(model4.textContent).toContain("Blocked");
  expect(model4.textContent).toContain("D01, D04");
  expect(model4.querySelector("button")).toBeNull();
  const model5 = screen.getByTestId("setup-MODEL5-NIFTY");
  expect(model5.textContent).toContain("Blocked");
  expect(model5.textContent).toContain("D03");
  expect(screen.getByTestId("setup-MODEL6-NIFTY").textContent).toContain(
    "Available",
  );
});

it("explains when no market inputs are prepared and blocks starting", async () => {
  renderPage("/paper/models?tab=setup");
  fireEvent.click(await screen.findByRole("button", { name: "6A" }));
  await screen.findByText(/No market inputs are prepared for today/);
  expect(
    screen
      .getByRole("button", { name: "Start paper session" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(
    screen
      .getByRole("button", { name: "Check readiness" })
      .hasAttribute("disabled"),
  ).toBe(true);
});

it("confirms flatten, sends the revision with an idempotency key and reports the result", async () => {
  execution = "OPEN";
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Flatten" }));
  expect(screen.getByRole("alertdialog").textContent).toContain(
    "completes separately",
  );
  expect(calls.some((c) => c.url.endsWith("/commands"))).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: /Confirm flatten/ }));
  await screen.findByText(/Flatten applied/, undefined, { timeout: 4000 });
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
  renderPage("/paper/models?tab=reports");
  await screen.findByText("2026-12-04");
  const boxes = await screen.findAllByRole("checkbox");
  fireEvent.click(boxes[0]);
  fireEvent.click(boxes[1]);
  fireEvent.click(screen.getByRole("button", { name: "Compare" }));
  await screen.findByText(/Model 6 with hedge \(1 hedge\)/);
  expect(
    screen.getByText(/not evaluated \(no matched baseline\)/),
  ).toBeTruthy();
  expect(screen.getByText("Shadow")).toBeTruthy();
  const post = calls.find((c) => c.url.endsWith("/reports/compare"))!;
  expect(JSON.parse(String(post.init?.body)).trial_ids).toHaveLength(2);

  fireEvent.click(screen.getAllByRole("button", { name: /Assess/ })[0]);
  await screen.findByText("Criteria not met");
  expect(screen.getByText("Counted trial: false")).toBeTruthy();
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
