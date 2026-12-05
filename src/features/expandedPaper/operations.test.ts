import { afterEach, describe, expect, it, vi } from "vitest";
import { ExpandedApiError } from "@/api/expandedPaper";
import {
  advance,
  drive,
  isUncertain,
  loadOperation,
  newCommand,
  newStart,
  saveOperation,
  type Api,
  type StartInputs,
} from "./operations";

const inputs: StartInputs = {
  model: "MODEL6",
  index: "NIFTY",
  configuration: "6A",
  shadow: false,
  expiry: "2026-12-10",
  preparationId: "p",
  startingCapital: "500000",
  featurePolicyId: "f",
  calendarPolicyId: "c",
  manifestId: "m",
  paperPolicyId: "pp",
};
const receipt = (status: string) => ({
  action: "START",
  command_id: "cmd",
  status,
  trial_id: "trial",
});
function fakeApi(statuses: string[]): Api {
  let polled = 0;
  return {
    createVersion: vi.fn(async () => ({ id: "version" }) as never),
    createDraft: vi.fn(
      async () => ({ trial_id: "trial", revision: 1 }) as never,
    ),
    sendCommand: vi.fn(async () => receipt("PENDING") as never),
    getCommand: vi.fn(
      async () =>
        receipt(statuses[Math.min(polled++, statuses.length - 1)]) as never,
    ),
  };
}
afterEach(() => localStorage.clear());

describe("start flow", () => {
  it("runs version, draft, start and waits for APPLIED with fixed keys", async () => {
    const api = fakeApi(["PENDING", "APPLIED"]);
    const op = newStart(inputs);
    const saved: string[] = [];
    const done = await drive(op, {
      api,
      delayMs: 0,
      save: (o) => saved.push(JSON.stringify(o)),
    });
    expect(done.receipt?.status).toBe("APPLIED");
    expect(api.createVersion).toHaveBeenCalledWith(
      expect.anything(),
      op.keys.version,
    );
    expect(api.createDraft).toHaveBeenCalledWith(
      expect.objectContaining({
        algorithm_version_id: "version",
        starting_capital: "500000",
      }),
      op.keys.draft,
    );
    expect(api.sendCommand).toHaveBeenCalledWith(
      "trial",
      { action: "START", expected_revision: 1, reason: "Begin paper capture" },
      op.keys.command,
    );
  });

  it("resumes after a reload without repeating finished steps", async () => {
    const api = fakeApi(["APPLIED"]);
    const partial = await advance(await advance(newStart(inputs), api), api);
    saveOperation(partial);
    const restored = loadOperation()!;
    const resumed = await advance(restored, api);
    expect(api.createVersion).toHaveBeenCalledTimes(1);
    expect(api.createDraft).toHaveBeenCalledTimes(1);
    expect(resumed.kind === "start" && resumed.commandId).toBe("cmd");
  });

  it("replays the same key after an uncertain failure", async () => {
    const api = fakeApi(["APPLIED"]);
    (api.createVersion as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new ExpandedApiError("The backend could not be reached.", 0),
    );
    const op = newStart(inputs);
    await expect(advance(op, api)).rejects.toSatisfy(isUncertain);
    await advance(op, api);
    const keys = (api.createVersion as ReturnType<typeof vi.fn>).mock.calls.map(
      (c) => c[1],
    );
    expect(keys).toEqual([op.keys.version, op.keys.version]);
  });
});

describe("operator command", () => {
  it("sends the current revision once and reads the receipt", async () => {
    const api = fakeApi(["REJECTED"]);
    const op = newCommand("trial", "FLATTEN", 4, "Operator flatten");
    const done = await drive(op, { api, delayMs: 0, save: () => {} });
    expect(api.sendCommand).toHaveBeenCalledTimes(1);
    expect(api.sendCommand).toHaveBeenCalledWith(
      "trial",
      { action: "FLATTEN", expected_revision: 4, reason: "Operator flatten" },
      op.key,
    );
    expect(done.receipt?.status).toBe("REJECTED");
  });

  it("treats conflicts as certain failures, not retryable ones", () => {
    expect(isUncertain(new ExpandedApiError("conflict", 409))).toBe(false);
    expect(isUncertain(new ExpandedApiError("down", 503))).toBe(true);
  });

  it("forgets settled operations", () => {
    const op = {
      ...newCommand("t", "PAUSE", 1, "x"),
      receipt: receipt("APPLIED"),
    };
    saveOperation(newCommand("t", "PAUSE", 1, "x"));
    expect(loadOperation()).not.toBeNull();
    saveOperation(op as never);
    expect(loadOperation()).toBeNull();
  });
});
