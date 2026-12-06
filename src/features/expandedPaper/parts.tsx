import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  PROVENANCE_TEXT,
  reasonNotice,
  type ReasonLookup,
  TONE_CLASS,
  type Provenance,
  type Tone,
} from "./presentation";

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

export function ProvenanceBadge({ provenance }: { provenance: Provenance }) {
  const info = PROVENANCE_TEXT[provenance];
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

/** Reason codes in plain words; logged-only flags and notes stand out. */
export function ReasonList({
  codes,
  reason,
}: {
  codes: string[] | undefined;
  reason: ReasonLookup;
}) {
  if (!codes?.length) return <span className="block">No reason recorded.</span>;
  return (
    <span className="block space-y-1">
      {codes.map((code) => {
        const { tone, note } = reasonNotice(code);
        if (tone === "neutral")
          return (
            <span key={code} className="block" title={code}>
              {reason(code)}
            </span>
          );
        return (
          <span
            key={code}
            data-testid={`reason-${code}`}
            title={code}
            className={cn("block rounded border px-2 py-1", TONE_CLASS[tone])}
          >
            {reason(code)}
            {note ? ` (${note})` : ""}
          </span>
        );
      })}
    </span>
  );
}
