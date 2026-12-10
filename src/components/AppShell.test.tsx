import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import { AppShell } from "./AppShell";
import { ThemeProvider } from "./theme";

function renderShell() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ThemeProvider>
        <MemoryRouter initialEntries={["/paper/models"]}>
          <AppShell />
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

describe("AppShell", () => {
  it("shows paper trading as the only menu item", () => {
    renderShell();

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(nav).toBeVisible();
    const links = within(nav).getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("Paper trading");
    expect(links[0]).toHaveAttribute("href", "/paper/models");
    expect(within(nav).queryByRole("button")).toBeNull();
    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("button", { name: "Sign out" })).toBeVisible();
  });

  it("opens an accessible navigation drawer on smaller screens", () => {
    renderShell();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));

    const drawer = screen.getByRole("dialog");
    expect(
      within(drawer).getByRole("link", { name: "Paper trading" }),
    ).toHaveAttribute("href", "/paper/models");
    expect(
      within(drawer).queryByRole("link", { name: "Run History" }),
    ).toBeNull();
    expect(
      within(drawer).getByRole("button", { name: "Close navigation" }),
    ).toBeVisible();
  });
});
