"use client";

import type { ReactNode } from "react";
import type { ReturnHeader, ReturnStage } from "@/lib/return-rules";
import { formatTwd } from "@/lib/format";

export type PillTone =
  | "draft"
  | "wait"
  | "move"
  | "ok"
  | "done"
  | "warn"
  | "void";

const TONES: Record<PillTone, string> = {
  draft: "bg-[var(--accent-soft)] text-[var(--wood)]",
  wait: "bg-[var(--warn-bg)] text-[var(--espresso)]",
  move: "bg-[var(--mist-blue)]/60 text-[var(--mist-blue-deep)]",
  ok: "bg-[var(--brand-soft)] text-[var(--brand-deep)]",
  done: "bg-[var(--brand)] text-white",
  warn: "bg-[var(--danger-bg)] text-[var(--danger)]",
  void: "bg-[var(--linen)] text-[var(--muted)]",
};

export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-[0.04em] ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function stageTone(stage: ReturnStage): PillTone {
  switch (stage) {
    case "草稿":
      return "draft";
    case "待審核":
    case "待退款":
    case "待處置":
      return "wait";
    case "待退回":
    case "運送中":
    case "待檢驗":
    case "待入庫":
    case "待財務調整":
      return "move";
    case "檢驗差異":
      return "warn";
    case "可結案":
      return "ok";
    case "已結案":
      return "done";
    default:
      return "void";
  }
}

const STEPS = ["申請", "核准", "逆物流", "檢驗", "庫存處置", "財務調整", "退款", "結案"] as const;

/** 各階段完成度；退款在未產生應退時視為完成 */
export function stepState(
  h: ReturnHeader,
  pendingRefund: number,
): ("done" | "now" | "todo" | "stop")[] {
  if (h.Approval_Status === "Rejected" || h.Approval_Status === "Cancelled") {
    return STEPS.map((_, i) => (i === 0 ? "done" : i === 1 ? "stop" : "todo"));
  }
  const done = [
    h.Approval_Status !== "Draft",
    h.Approval_Status === "Approved",
    h.Logistics_Status === "Received",
    h.Inspection_Status === "Confirmed",
    h.Inspection_Status === "Confirmed" &&
      h.Stock_Status !== "NotPosted" &&
      h.Disposition_Status !== "Pending",
    h.Finance_Status === "Posted",
    h.Finance_Status === "Posted" && pendingRefund === 0,
    h.Closed,
  ];
  const firstOpen = done.findIndex((d) => !d);
  return done.map((d, i) => (d ? "done" : i === firstOpen ? "now" : "todo"));
}

export function StageStepper({
  states,
}: {
  states: ("done" | "now" | "todo" | "stop")[];
}) {
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-[11px]" aria-label="退貨流程進度">
      {STEPS.map((label, i) => {
        const s = states[i];
        const dot =
          s === "done"
            ? "bg-[var(--brand)] text-white"
            : s === "now"
              ? "bg-[var(--surface)] text-[var(--brand-deep)] ring-2 ring-[var(--brand)]/50"
              : s === "stop"
                ? "bg-[var(--danger-bg)] text-[var(--danger)]"
                : "bg-[var(--linen)] text-[var(--muted)]";
        return (
          <li key={label} className="flex items-center gap-1">
            <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-semibold ${dot}`}>
              {s === "done" ? "✓" : s === "stop" ? "×" : i + 1}
            </span>
            <span
              className={
                s === "now"
                  ? "font-medium text-[var(--brand-deep)]"
                  : s === "done"
                    ? "text-[var(--brand)]"
                    : "text-[var(--muted)]"
              }
            >
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className="mx-1 hidden h-px w-4 bg-[var(--border)] sm:inline-block" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

export function MoneyRow({
  label,
  value,
  strong,
  tone,
  hint,
}: {
  label: string;
  value: number;
  strong?: boolean;
  tone?: "danger" | "brand";
  hint?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5">
      <dt className="text-sm text-[var(--muted)]">
        {label}
        {hint && <span className="ml-1 text-[11px]">{hint}</span>}
      </dt>
      <dd
        className={`tabular-nums ${strong ? "font-display text-lg" : "text-sm font-medium"} ${
          tone === "danger"
            ? "text-[var(--danger)]"
            : tone === "brand"
              ? "text-[var(--brand)]"
              : "text-[var(--brand-deep)]"
        }`}
      >
        {formatTwd(value)}
      </dd>
    </div>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-3">
      <h3 className="font-display text-base text-[var(--brand-deep)]">{children}</h3>
      {hint && <p className="mt-0.5 text-xs text-[var(--muted)]">{hint}</p>}
    </div>
  );
}
