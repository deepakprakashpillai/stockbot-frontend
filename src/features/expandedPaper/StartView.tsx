import { ModelIndexFilters } from "./Filters";
import { useFilters } from "./selection";
import { SetupPanel } from "./SetupPanel";
import type { OperationState } from "./useOperation";

/** The existing setup and start steps. */
export function StartView({ operation }: { operation: OperationState }) {
  const { model, index, change } = useFilters();
  return (
    <section className="space-y-4" aria-label="Start a trial">
      <div className="flex flex-wrap items-end gap-3">
        <ModelIndexFilters model={model} index={index} change={change} />
      </div>
      <SetupPanel model={model} index={index} operation={operation} />
    </section>
  );
}
