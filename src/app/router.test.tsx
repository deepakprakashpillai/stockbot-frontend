import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { ThemeProvider } from "../components/theme";
import { AppRouter } from "./router";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(path: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify({ items: [], next_after_id: null }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ThemeProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRouter />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

it.each([
  "/",
  "/paper",
  "/paper/models",
  "/nonsense",
  "/studio",
  "/research",
  "/backtests/abc123",
  "/library?tab=datasets",
  "/dev/system",
])("%s lands on paper trading", async (path) => {
  open(path);
  expect(
    await screen.findByRole("heading", { name: "Paper trading" }),
  ).toBeTruthy();
});
