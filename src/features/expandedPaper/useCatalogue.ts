import { useQuery } from "@tanstack/react-query";
import { getCatalogue } from "@/api/expandedPaper";
import type { ReasonLookup } from "./presentation";

/** Backend-owned reason codes and pending partner decisions. */
export function useCatalogue() {
  const query = useQuery({
    queryKey: ["expanded", "catalogue"],
    queryFn: getCatalogue,
    staleTime: 10 * 60_000,
  });
  const reasons = new Map(query.data?.reasons.map((r) => [r.code, r]));
  const decisions = new Map(
    query.data?.pending_decisions.map((d) => [d.id, d]),
  );
  const reason: ReasonLookup = (code) => reasons.get(code)?.summary ?? code;
  const decisionTitle = (id: string) => {
    const d = decisions.get(id);
    return d ? `${d.id} (${d.title})` : id;
  };
  return { reason, decisionTitle, decisions, catalogue: query.data };
}
