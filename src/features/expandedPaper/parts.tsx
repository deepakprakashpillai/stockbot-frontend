import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  PROVENANCE_TEXT,
  TONE_CLASS,
  provenanceOf,
  type Tone,
} from "./presentation";
import type { TrialSummary } from "@/api/expandedPaper";

export function Pill({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        TONE_CLASS[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProvenanceBadge({
  trial,
}: {
  trial: Pick<TrialSummary, "fixture_only">;
}) {
  const info = PROVENANCE_TEXT[provenanceOf(trial)];
  return (
    <span
      title={info.detail}
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
        info.className,
      )}
    >
      {info.label}
    </span>
  );
}

export function Metric({
  title,
  value,
  detail,
  valueClass,
}: {
  title: string;
  value: ReactNode;
  detail?: ReactNode;
  valueClass?: string;
}) {
  return (
    <div className="rounded-lg border bg-card px-4 py-3">
      <p className="text-xs text-muted-foreground">{title}</p>
      <p className={cn("mt-1 text-lg font-semibold", valueClass)}>{value}</p>
      {detail ? (
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      ) : null}
    </div>
  );
}

export function Alert({
  tone = "warn",
  children,
}: {
  tone?: Tone;
  children: ReactNode;
}) {
  return (
    <p
      role={tone === "bad" ? "alert" : "status"}
      className={cn("rounded-lg border p-3 text-sm", TONE_CLASS[tone])}
    >
      {children}
    </p>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <p className="py-6 text-center text-sm text-muted-foreground">{children}</p>
  );
}
