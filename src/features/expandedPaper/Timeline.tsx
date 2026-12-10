import { useState } from "react";
import type { AuditEvent, DecisionRow } from "@/api/expandedPaper";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Pill, ReasonList } from "./parts";
import {
  formatTime,
  humanize,
  isAlertReason,
  type ReasonLookup,
} from "./presentation";

type Filter = "all" | "decisions" | "alerts" | "events";
const CHIPS: [Filter, string][] = [
  ["all", "All"],
  ["decisions", "Decisions"],
  ["alerts", "Alerts"],
  ["events", "System events"],
];

type Item =
  | { kind: "decision"; at: string; key: string; row: DecisionRow }
  | { kind: "event"; at: string; key: string; row: AuditEvent };

const isAlertEvent = (e: AuditEvent) => isAlertReason(e.type);
const isAlertItem = (i: Item) =>
  i.kind === "event" ? isAlertEvent(i.row) : i.row.reasons.some(isAlertReason);

/** Decisions and audit events in one list, newest first. */
export function Timeline({
  decisions,
  events,
  loading,
  reason,
}: {
  decisions: DecisionRow[] | undefined;
  events: AuditEvent[] | undefined;
  loading: boolean;
  reason: ReasonLookup;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const items: Item[] = [
    ...(decisions ?? []).map((row) => ({
      kind: "decision" as const,
      at: row.available_at,
      key: `d-${row.id}`,
      row,
    })),
    ...(events ?? []).map((row) => ({
      kind: "event" as const,
      at: row.created_at,
      key: `e-${row.sequence}`,
      row,
    })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const shown = items.filter(
    (i) =>
      filter === "all" ||
      (filter === "decisions" && i.kind === "decision") ||
      (filter === "alerts" && isAlertItem(i)) ||
      (filter === "events" && i.kind === "event"),
  );
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter">
          {CHIPS.map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={filter === value ? "default" : "outline"}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="max-h-[420px] space-y-3 overflow-y-auto">
          {loading ? (
            <Empty>Loading…</Empty>
          ) : !shown.length ? (
            <Empty>Nothing to show here yet.</Empty>
          ) : (
            shown.map((item) =>
              item.kind === "decision" ? (
                <div
                  key={item.key}
                  className="border-l-2 border-primary/40 pl-3"
                >
                  <p className="text-sm font-medium" title={item.row.type}>
                    <Pill className="mr-2">Decision</Pill>
                    {humanize(item.row.type)}
                  </p>
                  <div className="text-xs text-muted-foreground">
                    <ReasonList codes={item.row.reasons} reason={reason} />
                  </div>
                  <p
                    className="text-xs text-muted-foreground"
                    title={`Record #${item.row.source_sequence}.${item.row.ordinal}`}
                  >
                    {formatTime(item.at)}
                  </p>
                </div>
              ) : (
                <div
                  key={item.key}
                  className="border-l-2 border-muted-foreground/30 pl-3 text-xs"
                >
                  <p className="text-sm font-medium" title={item.row.type}>
                    <Pill
                      tone={isAlertEvent(item.row) ? "info" : "neutral"}
                      className="mr-2"
                    >
                      {isAlertEvent(item.row) ? "Alert" : "Event"}
                    </Pill>
                    {humanize(item.row.type)}
                  </p>
                  {isAlertEvent(item.row) && (
                    <p className="mt-1">{reason(item.row.type)}</p>
                  )}
                  <p className="text-muted-foreground">{formatTime(item.at)}</p>
                </div>
              ),
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}
