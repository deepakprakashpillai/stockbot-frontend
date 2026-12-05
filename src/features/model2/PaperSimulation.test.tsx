import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { PaperSimulation } from "./PaperSimulation";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("checks readiness, creates a session and polls the accepted start command", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      let data: unknown = {};
      if (url.includes("paper-setups"))
        data = {
          items: [
            {
              entry_session: "2026-11-23",
              expiry: "2026-11-24",
              trial_create: { name: "Model 2 paper", mode: "PAPER" },
            },
          ],
        };
      else if (url.includes("preflight"))
        data = { ready: true, blockers: [], warnings: ["NOT_A_COUNTED_TRIAL"] };
      else if (url.endsWith("/commands"))
        data = { id: "command-1", status: "ACCEPTED" };
      else if (url.includes("live-trial-commands"))
        data = { id: "command-1", command: "START", status: "APPLIED" };
      else if (url.endsWith("/live-trials") && init?.method === "POST")
        data = { id: "trial-1", revision: 0 };
      else if (url.includes("/positions") || url.includes("/intents"))
        data = { items: [], next_cursor: null };
      else if (url.includes("/report")) data = { paper: null };
      else if (url.includes("/live-trials/trial-1"))
        data = {
          id: "trial-1",
          state: "CREATED",
          effective_state: "CREATED",
          revision: 0,
          definition: { algorithm: { model2_provisional: true } },
          feed: { status: "MARKET_CLOSED" },
          gaps: [],
        };
      else if (url.includes("/live-trials"))
        data = { items: [], next_cursor: null };
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  );
  vi.stubGlobal("fetch", fetchMock);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <PaperSimulation />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("Session setup & saved sessions"));
  fireEvent.click(
    await screen.findByRole("button", { name: "Check readiness" }),
  );
  await screen.findByText("Ready to create");
  fireEvent.click(screen.getByRole("button", { name: "Create session" }));
  fireEvent.click(await screen.findByRole("button", { name: "Start session" }));
  await screen.findByText("START applied.");
  const create = calls.find(
    (c) => c.url.endsWith("/live-trials") && c.init?.method === "POST",
  );
  const command = calls.find((c) => c.url.endsWith("/commands"));
  expect(create?.init?.credentials).toBe("include");
  expect(
    (create?.init?.headers as Record<string, string>)["Idempotency-Key"],
  ).toBeTruthy();
  expect(
    (command?.init?.headers as Record<string, string>)["Idempotency-Key"],
  ).toBeTruthy();
  expect(JSON.parse(String(command?.init?.body))).toEqual({
    command: "START",
    expected_revision: 0,
    acknowledged_gap_ids: [],
  });
  await waitFor(() =>
    expect(
      calls.some((c) => c.url.includes("live-trial-commands/command-1")),
    ).toBe(true),
  );
});

it("restores a paused session, shows its gap and resumes with its revision and gap ID", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init });
      const detail = {
        id: "saved",
        state: "PAUSED",
        effective_state: "PAUSED",
        reason: "FEED_INTERRUPTED",
        revision: 7,
        definition: { algorithm: { model2_provisional: true } },
        feed: { status: "RECEIVING", last_update_at: "2026-11-23T09:00:00Z" },
        latest_decision: { type: "PAPER_OPENED", reasons: [], outputs: {} },
        gaps: [
          {
            id: "gap-1",
            cause: "NETWORK",
            started_at: "2026-11-23T08:00:00Z",
            ended_at: null,
            acknowledged: false,
          },
        ],
      };
      let data: unknown = {};
      if (url.includes("paper-setups")) data = { items: [] };
      else if (url.includes("live-trial-commands"))
        data = {
          command: "RESUME",
          status: "REJECTED",
          result: { reason: "AWAITING_FRESH_PROVIDER_UPDATE" },
        };
      else if (url.endsWith("/commands"))
        data = { id: "command-2", status: "ACCEPTED" };
      else if (url.includes("/positions"))
        data = {
          items: [
            {
              id: "position-1",
              status: "UNRESOLVED",
              realized_net: null,
              realized_gross: null,
            },
          ],
          next_cursor: null,
        };
      else if (url.includes("/intents"))
        data = { items: [], next_cursor: null };
      else if (url.includes("/report"))
        data = {
          paper: {
            realized_net: "250.00",
            costs: "0",
            reconciled: true,
            starting_capital: "500000",
            cash: "500250",
            equity: null,
          },
        };
      else if (url.includes("/live-trials/saved")) data = detail;
      else if (url.includes("/live-trials"))
        data = { items: [{ id: "saved" }], next_cursor: null };
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PaperSimulation />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(await screen.findByText(/UNRESOLVED.*Settlement/)).toBeTruthy();
  expect(screen.getByText(/Gap ID: gap-1/)).toBeTruthy();
  expect(screen.getByText("₹250.00")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Resume and acknowledge gaps" }),
  );
  expect(
    await screen.findByText(/Command rejected: AWAITING FRESH PROVIDER UPDATE/),
  ).toBeTruthy();
  const command = calls.find((c) => c.url.endsWith("/commands"));
  expect(JSON.parse(String(command?.init?.body))).toEqual({
    command: "RESUME",
    expected_revision: 7,
    acknowledged_gap_ids: ["gap-1"],
  });
  expect(localStorage.getItem("stockbot-paper-pending")).toBeNull();
});
