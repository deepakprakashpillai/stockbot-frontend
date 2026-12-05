import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  drive,
  isSettled,
  isUncertain,
  loadOperation,
  saveOperation,
  type Operation,
} from "./operations";

export type OperationState = {
  op: Operation | null;
  running: boolean;
  error: string;
  /** True when the failure was uncertain, so the same request can be replayed. */
  canReplay: boolean;
  run: (op: Operation) => void;
  replay: () => void;
  dismiss: () => void;
};

/** Owns the one in-flight start/operator request and restores it after a reload. */
export function useOperation(): OperationState {
  const queryClient = useQueryClient();
  const [op, setOp] = useState<Operation | null>(() => loadOperation());
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [canReplay, setCanReplay] = useState(false);
  const signal = useRef({ cancelled: false });
  const active = useRef(false);

  const execute = useCallback(
    async (start: Operation) => {
      if (active.current) return;
      active.current = true;
      setRunning(true);
      setError("");
      setCanReplay(false);
      saveOperation(start);
      setOp(start);
      try {
        const done = await drive(start, {
          signal: signal.current,
          save: (next) => {
            saveOperation(next);
            setOp(next);
          },
        });
        setOp(done);
      } catch (failure) {
        setError(
          failure instanceof Error ? failure.message : "The request failed.",
        );
        // Uncertain outcomes keep the saved record so the same key is replayed.
        setCanReplay(isUncertain(failure));
        if (!isUncertain(failure)) saveOperation(null);
      } finally {
        active.current = false;
        setRunning(false);
        await queryClient.invalidateQueries({ queryKey: ["expanded"] });
      }
    },
    [queryClient],
  );

  useEffect(() => {
    signal.current.cancelled = false;
    const saved = loadOperation();
    if (saved && !isSettled(saved)) void execute(saved);
    const current = signal.current;
    return () => {
      current.cancelled = true;
    };
  }, [execute]);

  return {
    op,
    running,
    error,
    canReplay,
    run: (next) => void execute(next),
    replay: () => op && void execute(op),
    dismiss: () => {
      saveOperation(null);
      setOp(null);
      setError("");
      setCanReplay(false);
    },
  };
}
