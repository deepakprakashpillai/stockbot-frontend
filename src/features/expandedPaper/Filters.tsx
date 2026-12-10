import { INDICES, MODELS } from "./presentation";
import { field } from "./selection";

export function ModelIndexFilters({
  model,
  index,
  change,
}: {
  model: string;
  index: string;
  change: (name: string, value: string) => void;
}) {
  return (
    <>
      <label className="grid gap-1 text-sm">
        Model
        <select
          className={field}
          value={model}
          onChange={(e) => change("model", e.target.value)}
        >
          <option value="">All models</option>
          {MODELS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        Index
        <select
          className={field}
          value={index}
          onChange={(e) => change("index", e.target.value)}
        >
          <option value="">All indices</option>
          {INDICES.map((i) => (
            <option key={i.value} value={i.value}>
              {i.label}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
