import {
  ExpandedApiError,
  createDraft,
  createVersion,
  getCommand,
  newKey,
  sendCommand,
  type CommandReceipt,
  type OptionIndex,
  type OptionModel,
} from "@/api/expandedPaper";
import type { LifecycleAction } from "./presentation";

/**
 * Start and operator actions are multi-step and can be interrupted by a
 * reload or a dropped connection. Each step keeps its own idempotency key and
 * the whole record is saved, so a reopened browser replays the same request
 * instead of creating a second one. No credentials are stored here.
 */
export type StartInputs = {
  model: OptionModel;
  index: OptionIndex;
  configuration: string;
  shadow: boolean;
  expiry: string;
  preparationId: string;
  startingCapital: string;
  featurePolicyId: string;
  calendarPolicyId: string;
  manifestId: string;
  paperPolicyId: string;
};
export type StartOperation = {
  kind: "start";
  id: string;
  inputs: StartInputs;
  keys: { version: string; draft: string; command: string };
  versionId?: string;
  trialId?: string;
  revision?: number;
  commandId?: string;
  receipt?: CommandReceipt;
};
export type CommandOperation = {
  kind: "command";
  id: string;
  trialId: string;
  body: { action: LifecycleAction; expected_revision: number; reason: string };
  key: string;
  commandId?: string;
  receipt?: CommandReceipt;
};
export type Operation = StartOperation | CommandOperation;

export const TERMINAL = new Set(["APPLIED", "REJECTED"]);
export const isSettled = (op: Operation) =>
  !!op.receipt && TERMINAL.has(op.receipt.status);

export function newStart(inputs: StartInputs): StartOperation {
  return {
    kind: "start",
    id: newKey(),
    inputs,
    keys: { version: newKey(), draft: newKey(), command: newKey() },
  };
}
export function newCommand(
  trialId: string,
  action: LifecycleAction,
  revision: number,
  reason: string,
): CommandOperation {
  return {
    kind: "command",
    id: newKey(),
    trialId,
    body: { action, expected_revision: revision, reason },
    key: newKey(),
  };
}

export type Api = {
  createVersion: typeof createVersion;
  createDraft: typeof createDraft;
  sendCommand: typeof sendCommand;
  getCommand: typeof getCommand;
};
export const liveApi: Api = {
  createVersion,
  createDraft,
  sendCommand,
  getCommand,
};

/** Runs the next missing step. Returns the same record when nothing remains. */
export async function advance(op: Operation, api: Api = liveApi) {
  if (op.receipt && TERMINAL.has(op.receipt.status)) return op;
  if (op.kind === "command") return advanceCommand(op, api);
  const { inputs } = op;
  if (!op.versionId) {
    const version = await api.createVersion(
      {
        name: `${inputs.model} ${inputs.index} ${inputs.configuration}`,
        parameters: {
          model: inputs.model,
          index: inputs.index,
          configuration: inputs.configuration,
          shadow: inputs.shadow,
        },
      },
      op.keys.version,
    );
    return { ...op, versionId: version.id };
  }
  if (!op.trialId) {
    const draft = await api.createDraft(
      {
        algorithm_version_id: op.versionId,
        preparation_id: inputs.preparationId,
        expiry: inputs.expiry,
        feature_policy_id: inputs.featurePolicyId,
        calendar_policy_id: inputs.calendarPolicyId,
        instrument_manifest_id: inputs.manifestId,
        paper_policy_id: inputs.paperPolicyId,
        starting_capital: inputs.startingCapital,
      },
      op.keys.draft,
    );
    return { ...op, trialId: draft.trial_id, revision: draft.revision };
  }
  if (!op.commandId) {
    const receipt = await api.sendCommand(
      op.trialId,
      {
        action: "START",
        expected_revision: op.revision ?? 1,
        reason: "Begin paper capture",
      },
      op.keys.command,
    );
    return { ...op, commandId: receipt.command_id, receipt };
  }
  return pollReceipt(op, op.trialId, op.commandId, api);
}

async function advanceCommand(op: CommandOperation, api: Api) {
  if (!op.commandId) {
    const receipt = await api.sendCommand(op.trialId, op.body, op.key);
    return { ...op, commandId: receipt.command_id, receipt };
  }
  return pollReceipt(op, op.trialId, op.commandId, api);
}

async function pollReceipt<T extends Operation>(
  op: T,
  trialId: string,
  commandId: string,
  api: Api,
): Promise<T> {
  const receipt = await api.getCommand(trialId, commandId);
  return { ...op, receipt };
}

/** Drives an operation until it is applied/rejected, a step fails, or it is cancelled. */
export async function drive(
  start: Operation,
  options: {
    api?: Api;
    save: (op: Operation) => void;
    signal?: { cancelled: boolean };
    delayMs?: number;
    maxPolls?: number;
  },
): Promise<Operation> {
  let op = start;
  let polls = 0;
  while (!isSettled(op)) {
    if (options.signal?.cancelled) return op;
    op = await advance(op, options.api);
    options.save(op);
    if (op.receipt && !TERMINAL.has(op.receipt.status)) {
      if (++polls > (options.maxPolls ?? 120)) return op;
      await new Promise((resolve) =>
        setTimeout(resolve, options.delayMs ?? 1000),
      );
    }
  }
  return op;
}

/**
 * A 409 means saved state changed, so the user must refresh and decide again.
 * A network failure (status 0) or server error is uncertain: keep the record
 * and replay it with the same key instead of creating a new one.
 */
export function isUncertain(error: unknown): boolean {
  return (
    error instanceof ExpandedApiError &&
    (error.status === 0 || error.status >= 500)
  );
}

const KEY = "stockbot-expanded-paper-operation";
export function loadOperation(): Operation | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return value && (value.kind === "start" || value.kind === "command")
      ? (value as Operation)
      : null;
  } catch {
    return null;
  }
}
export function saveOperation(op: Operation | null) {
  try {
    if (op && !isSettled(op)) localStorage.setItem(KEY, JSON.stringify(op));
    else localStorage.removeItem(KEY);
  } catch {
    /* Storage can be blocked; the screen still works for this visit. */
  }
}
