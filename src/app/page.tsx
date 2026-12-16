"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ActivityTimeline, useRecentActivity } from "@/components/ActivityTimeline";
import { Notice } from "@/components/Notice";
import { PageToolbar } from "@/components/OverflowMenu";
import { StatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import { todayLocalDate } from "@/lib/quotation-rules";
import { roleLabel, roleWorkspaceTitle } from "@/lib/roles";
import { orderHref } from "@/lib/paths";

export default function HomePage() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#reports") return;
    const el = document.getElementById("reports");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const {
    kpi,
    orders,
    quotations,
    currentUser,
    customerName,
    persistLabel,
    returnBook,
    financeKpi,
  } = useApp();
  const today = todayLocalDate();
  const openReturns = returnBook.headers.filter(
    (h) =>
      !h.Closed &&
      h.Approval_Status !== "Rejected" &&
      h.Approval_Status !== "Cancelled",
  ).length;
  const isAdmin = currentUser.Role === "Admin";
  const activity = useRecentActivity(8);
  const fin = financeKpi(today);

  const pending = [...orders]
    .filter((o) => o.Order_Status === "Confirmed" && !o.Stock_Deducted)
    .sort((a, b) => b.Order_Date.localeCompare(a.Order_Date));

  const draftQuotes = quotations.filter((q) => q.Status === "Draft");

  const kpis = [
    {
      label: "今日有效訂單",
      value: String(kpi.todayValidOrderCount),
      unit: "筆",
    },
    {
      label: "今日有效金額",
      value: formatTwd(kpi.todayValidOrderAmount),
      unit: "元",
    },
    {
      label: "待出貨",
      value: String(kpi.pendingShipmentCount),
      unit: "筆",
    },
    {
      label: "退貨處理中",
      value: String(openReturns),
      unit: "筆",
    },
  ];

  return (
    <div className="space-y-8 sm:space-y-10" data-prod-feel="live-dashboard" data-simplify="home-v19">
      <section className="animate-rise">
        <div className="brand-rule mb-3.5" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">{roleWorkspaceTitle(currentUser.Role)}</p>
            <h1 className="font-display mt-2.5 text-[2.05rem] tracking-[0.04em] text-[var(--brand-deep)] sm:text-[2.5rem]">
              挪威的咖啡
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              {currentUser.User_Name} · {roleLabel(currentUser.Role)} · 今日 {today}
            </p>
          </div>
          <PageToolbar
            primary={
              <Link href="/orders/" className="btn-primary">
                前往訂單
              </Link>
            }
            secondary={[
              { id: "ship", label: "出貨", href: "/shipping/" },
              { id: "ar", label: "應收與收款", href: "/receivables/" },
              { id: "ret", label: "退貨與售後", href: "/returns/" },
              ...(isAdmin
                ? [{ id: "set", label: "設定", href: "/settings/" }]
                : []),
            ]}
          />
        </div>
      </section>

      <section
        className="animate-rise-2 kpi-band grid grid-cols-2 lg:grid-cols-4"
        aria-label="營運指標"
      >
        {kpis.map((k, i) => (
          <div
            key={k.label}
            data-lead={i === 0 ? "true" : undefined}
            className={`kpi-cell px-3 py-3.5 sm:px-5 sm:py-5 ${
              i < 2 ? "border-b border-[var(--border-soft)] lg:border-b-0" : ""
            } ${i % 2 === 0 ? "border-r border-[var(--border-soft)]" : ""} ${
              i < 3 ? "lg:border-r lg:border-[var(--border-soft)]" : "lg:border-r-0"
            }`}
          >
            <p className="kpi-label text-[11px] text-[var(--muted)]">
              {k.label}
            </p>
            <p className="font-display kpi-value mt-2.5 text-[1.45rem] text-[var(--brand-deep)] sm:text-[1.9rem]">
              {k.value}
              <span className="ml-1.5 text-xs font-normal tracking-normal text-[var(--muted)]">
                {k.unit}
              </span>
            </p>
          </div>
        ))}
      </section>

      <section className="animate-rise-3 flex flex-wrap gap-2" aria-label="快捷">
        <Link href="/shipping/" className="shortcut-chip">
          待出貨 <strong>{pending.length}</strong>
        </Link>
        <Link href="/receivables/?tab=overdue" className="shortcut-chip">
          逾期應收 <strong>{formatTwd(fin.overdueBalance)}</strong>
        </Link>
        <Link href="/returns/" className="shortcut-chip">
          退貨 <strong>{openReturns}</strong>
        </Link>
        <Link href="/quotations/?status=Draft" className="shortcut-chip">
          草稿報價 <strong>{draftQuotes.length}</strong>
        </Link>
      </section>

      <section className="animate-rise-4 grid gap-8 lg:grid-cols-[1.15fr_0.95fr] lg:gap-10">
        <div>
          <div className="mb-3 flex items-baseline justify-between gap-2 border-b border-[var(--border)] pb-2.5">
            <h2 className="font-display text-base tracking-wide text-[var(--brand-deep)]">
              待出貨清單
            </h2>
            <Link
              href="/shipping/"
              className="text-xs text-[var(--brand)] underline-offset-4 transition hover:underline"
            >
              前往出貨
            </Link>
          </div>
          {pending.length === 0 ? (
            <Notice kind="empty">目前沒有待出貨訂單</Notice>
          ) : (
            <ul>
              {pending.slice(0, 8).map((o) => (
                <li
                  key={o.Order_ID}
                  className="flex items-center justify-between gap-2 border-b border-[var(--border-soft)] py-3 text-sm last:border-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={orderHref(o.Order_ID)}
                      className="font-medium text-[var(--brand)] underline-offset-4 hover:underline"
                    >
                      {o.Order_ID}
                    </Link>
                    <p className="truncate text-xs leading-relaxed text-[var(--muted)]">
                      {o.Order_Date} · {customerName(o.Customer_ID)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge status={o.Order_Status} />
                    <p className="mt-1.5 text-xs tabular-nums text-[var(--muted)]">
                      NT$ {formatTwd(o.Total_Amount)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <ActivityTimeline items={activity} />
      </section>

      <section
        id="reports"
        className="animate-rise-4 scroll-mt-24 space-y-4 border-t border-[var(--border)] pt-8"
      >
        <div>
          <h2 className="font-display text-lg tracking-wide text-[var(--brand-deep)]">
            報表
          </h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            常用營運報表入口（資料來自本機）。
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              href: "/receivables/",
              title: "應收帳齡／月報",
              hint: `期末未收 ${formatTwd(fin.endingBalance)}`,
            },
            {
              href: "/inventory/",
              title: "庫存水位",
              hint: "現有／保留／可用",
            },
            {
              href: "/orders/history/",
              title: "歷史訂單",
              hint: "已結案查詢",
            },
          ].map((r) => (
            <Link
              key={r.href}
              href={r.href}
              className="rounded-[var(--radius)] border border-[var(--border-soft)] bg-[var(--surface)] px-4 py-4 transition hover:border-[var(--brand)]/30"
            >
              <p className="font-medium text-[var(--brand-deep)]">{r.title}</p>
              <p className="mt-1 text-xs text-[var(--muted)]">{r.hint}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="border-t border-[var(--border)] pt-6 text-sm leading-relaxed text-[var(--muted)]">
        <p className="text-xs sm:text-sm">
          {persistLabel} · 今日 {today} · 金額單位新臺幣 · 稅率 5%
        </p>
      </section>
    </div>
  );
}
