import { describe, expect, it } from "vitest";
import {
  OUTCOMES,
  allowedActions,
  comparableWith,
  formatMoney,
  isAvailable,
  reasonText,
  setupBlockers,
} from "./presentation";
import { setups, trial } from "./fixtures";

describe("formatMoney", () => {
  it("formats decimal strings without binary floats", () => {
    expect(formatMoney("1250.5")).toBe("₹1,250.50");
    expect(formatMoney("12345678.123")).toBe("₹1,23,45,678.123");
    expect(formatMoney("-30")).toBe("−₹30.00");
    expect(formatMoney("0.10")).toBe("₹0.10");
    expect(formatMoney("9007199254740993.01")).toBe(
      "₹9,00,71,99,25,47,40,993.01",
    );
    expect(formatMoney(null)).toBe("Unavailable");
  });
});

describe("setup availability", () => {
  const [available, unregistered, pendingDecision] = setups();
  it("treats only registered setups with no open decisions as available", () => {
    expect(isAvailable(available)).toBe(true);
    expect(isAvailable(unregistered)).toBe(false);
    expect(isAvailable(pendingDecision)).toBe(false);
  });
  it("explains each blocker", () => {
    expect(setupBlockers(unregistered).join(" ")).toContain("D01, D04");
    expect(setupBlockers(pendingDecision)).toEqual([
      "Waiting on partner decision D03",
    ]);
  });
});

describe("outcomes and controls", () => {
  it("describes every execution status", () => {
    for (const status of [
      "WAITING",
      "SKIPPED",
      "OPEN",
      "EXIT_PENDING",
      "AWAITING_SETTLEMENT",
      "UNRESOLVED",
      "ENTRY_PENDING",
      "CLOSED",
    ] as const)
      expect(OUTCOMES[status].label).toBeTruthy();
  });
  it("offers only actions valid for the lifecycle state", () => {
    expect(allowedActions("CREATED")).toEqual(["START"]);
    expect(allowedActions("RUNNING")).toContain("PAUSE");
    expect(allowedActions("PAUSED")).toContain("RESUME");
    expect(allowedActions("PAUSED")).toContain("FLATTEN");
    expect(allowedActions("STOPPED")).toEqual([]);
  });
  it("turns reason codes into readable text with a safe fallback", () => {
    expect(reasonText("SKIP_FLAT")).toMatch(/flat/);
    expect(reasonText("SOME_NEW_CODE")).toBe("Some new code");
  });
});

describe("comparison scope", () => {
  it("never mixes indices or synthetic and real-feed sessions", () => {
    const a = trial();
    expect(comparableWith(a, trial())).toBe(true);
    expect(comparableWith(a, trial({ fixture_only: true }))).toBe(false);
    expect(
      comparableWith(a, trial({ scope: { ...a.scope, index: "SENSEX" } })),
    ).toBe(false);
  });
});
