import { useSearchParams } from "react-router-dom";
import type { OptionIndex, OptionModel } from "@/api/expandedPaper";

export const field = "rounded-md border bg-background p-2 text-sm";

/** Model and index filters kept in the address, shared by Start and Reports. */
export function useFilters() {
  const [params, setParams] = useSearchParams();
  const model = (params.get("model") ?? "") as OptionModel | "";
  const index = (params.get("index") ?? "") as OptionIndex | "";
  function change(name: string, value: string) {
    setParams(
      (p) => {
        if (value) p.set(name, value);
        else p.delete(name);
        return p;
      },
      { replace: true },
    );
  }
  return { model, index, params, change };
}

const SELECTED_KEY = "stockbot-expanded-paper-session";

export function remembered(): string {
  try {
    return localStorage.getItem(SELECTED_KEY) ?? "";
  } catch {
    return "";
  }
}

export function remember(trialId: string) {
  try {
    localStorage.setItem(SELECTED_KEY, trialId);
  } catch {
    /* optional convenience */
  }
}
