import { describe, expect, it } from "vitest";
import {
  OUTCOMES,
  allowedActions,
  comparableWith,
  formatMoney,
  SCALED_PENDING_CODE,
  isAvailable,
  openMarginSummary,
  partnerDecisionsText,
  variantLabel,
  preflightText,
  reasonNotice,
  setupBlockers,
} from "./presentation";
import { catalogue, openMargin, setups, trial } from "./fixtures";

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
  const [available, unregistered, scaled] = setups();
  it("treats only registered, startable setups as available", () => {
    expect(isAvailable(available)).toBe(true);
    expect(isAvailable(unregistered)).toBe(false);
    expect(isAvailable(scaled)).toBe(false);
  });
  it("explains each blocker", () => {
    expect(setupBlockers(unregistered).join(" ")).toContain(
      "Not available for this index yet",
    );
    expect(setupBlockers(scaled)).toEqual([
      "Not available yet: waiting for BSE access and data checks",
    ]);
  });
  it("still shows unknown pending decision codes verbatim", () => {
    expect(setupBlockers({ ...available, pending_decisions: ["D99"] })).toEqual(
      ["Waiting on your decision D99"],
    );
  });
});

describe("partner decisions", () => {
  it("reports all answered with the date", () => {
    expect(partnerDecisionsText(catalogue().pending_decisions)).toBe(
      "Your decisions: all answered (5 Dec 2026)",
    );
  });
  it("lists decisions that are still open", () => {
    const rows = catalogue().pending_decisions;
    rows[0] = { ...rows[0], status: "AWAITING_PARTNER" };
    expect(partnerDecisionsText(rows)).toContain(
      "Waiting on your decision: D01",
    );
    expect(partnerDecisionsText(undefined)).toBeNull();
  });
});

describe("reason notices", () => {
  it("marks logged-only flags as warnings and others as notes", () => {
    for (const code of [
      "WOULD_PAUSE_DAILY",
      "WOULD_PAUSE_MONTHLY",
      "WOULD_PAUSE_STREAK",
      "MAXLOSS_OVER",
    ])
      expect(reasonNotice(code)).toEqual({
        tone: "warn",
        note: "logged only — no trade was blocked",
      });
    expect(reasonNotice("STOP_SHADOW_BIDASK").tone).toBe("info");
    expect(reasonNotice("STOP_SHADOW_BIDASK").note).toContain("never an exit");
    expect(reasonNotice("STRIKE_SUB").tone).toBe("info");
    expect(reasonNotice("SOMETHING_NEW")).toEqual({ tone: "neutral" });
  });
  it("replaces the scaled-feed code with a plain message", () => {
    expect(preflightText(SCALED_PENDING_CODE, (c) => c)).toBe(
      "Not available yet: waiting for BSE access and data checks",
    );
    expect(preflightText("OTHER", (c) => `<${c}>`)).toBe("<OTHER>");
  });
});

describe("open margin", () => {
  it("labels ASSUMED as estimated", () => {
    expect(openMarginSummary(openMargin())).toEqual({
      total: "₹1,50,000.00",
      basis: "estimated",
      missing: 1,
      positions: 2,
    });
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
});

describe("comparison scope", () => {
  it("never mixes indices or synthetic and real-feed sessions", () => {
    const a = trial();
    expect(comparableWith(a, trial())).toBe(true);
    expect(
      comparableWith(a, trial({ fixture_only: true, provenance: "SYNTHETIC" })),
    ).toBe(false);
    expect(
      comparableWith(a, trial({ scope: { ...a.scope, index: "SENSEX" } })),
    ).toBe(false);
  });
});

describe("variantLabel", () => {
  it("does not repeat the model number", () => {
    expect(variantLabel("MODEL6", "6A")).toBe("Model 6A");
    expect(variantLabel("MODEL5", "5A-v0.2")).toBe("Model 5A-v0.2");
    expect(variantLabel("MODEL2", "wing_200")).toBe("Model 2 wing_200");
    expect(variantLabel("MONTHLY_HEDGE", "H1")).toBe("Monthly hedge H1");
  });
});
