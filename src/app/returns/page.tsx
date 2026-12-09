"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import { returnStage, returnTotals, type ReturnStage } from "@/lib/return-rules";
import { Notice } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";
import { ReturnApplyForm } from "@/components/returns/ReturnApplyForm";
import { ReturnDetail } from "@/components/returns/ReturnDetail";
import { ReturnPolicyPanel, ReturnScenarioBoard } from "@/components/returns/ReturnScenarioBoard";
import { Pill, stageTone } from "@/components/returns/ReturnUi";

type Tab = "list" | "apply" | "scenario" | "policy";

const STAGE_FILTERS: { id: string; label: string; match: (s: ReturnStage) => boolean }[] = [
  { id: "all", label: "全部", match: () => true },
  { id: "review", label: "待審核", match: (s) => s === "待審核" || s === "草稿" },
  { id: "logistics", label: "退回物流", match: (s) => s === "待退回" || s === "運送中" },
  { id: "inspect", label: "檢驗入庫", match: (s) => s === "待檢驗" || s === "檢驗差異" || s === "待入庫" },
  { id: "finance", label: "財務退款", match: (s) => s === "待財務調整" || s === "待退款" },
  { id: "hold", label: "待處置／可結案", match: (s) => s === "待處置" || s === "可結案" },
  { id: "closed", label: "已結案", match: (s) => s === "已結案" },
  { id: "void", label: "駁回／取消", match: (s) => s === "已駁回" || s === "已取消" },
];

export default function ReturnsPage() {
  const app = useApp();
  const { hydrated, returnBook, currentUser, customerName, users, switchUser } = app;
  const { pushToast } = useToast();
  const [tab, setTab] = useState<Tab>("list");
  const [selected, setSelected] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [stageF, setStageF] = useState("all");
  const [customerF, setCustomerF] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [flash, setFlash] = useState<{ ok: boolean; message: string } | null>(null);

  const finWorld = useMemo(
    () => ({ book: returnBook, arItems: app.arItems, receipts: app.receipts, allocations: app.allocations }),
    [returnBook, app.arItems, app.receipts, app.allocations],
  );

  const rows = useMemo(
    () =>
      [...returnBook.headers]
        .map((h) => ({
          h,
          stage: returnStage(h, finWorld),
          totals: returnTotals(returnBook, h.Return_ID),
        }))
        .sort((a, b) => b.h.Created_At.localeCompare(a.h.Created_At)),
    [returnBook, finWorld],
  );

  const needle = q.trim().toLowerCase();
  const filtered = rows.filter(({ h, stage }) => {
    const sf = STAGE_FILTERS.find((f) => f.id === stageF) ?? STAGE_FILTERS[0];
    if (!sf.match(stage)) return false;
    if (customerF !== "all" && h.Customer_ID !== customerF) return false;
    if (fromDate && h.Apply_Date < fromDate) return false;
    if (!needle) return true;
    return [h.Return_ID, h.Shipment_ID, h.Order_ID, h.Invoice_ID, customerName(h.Customer_ID)]
      .join(" ")
      .toLowerCase()
      .includes(needle);
  });

  const kpi = useMemo(() => {
    const count = (fn: (s: ReturnStage) => boolean) => rows.filter((r) => fn(r.stage)).length;
    const arIds = Array.from(new Set(rows.filter((r) => !r.h.Closed).map((r) => r.h.AR_ID)));
    return {
      review: count((s) => s === "待審核"),
      moving: count((s) => s === "待退回" || s === "運送中"),
      inspect: count((s) => s === "待檢驗" || s === "檢驗差異" || s === "待入庫"),
      hold: returnBook.headers.filter((h) => h.Disposition_Status === "Pending").length,
      refund: arIds.reduce((s, id) => s + app.returnFinance(id).pendingRefund, 0),
    };
  }, [rows, returnBook, app]);

  const customers = Array.from(new Set(returnBook.headers.map((h) => h.Customer_ID)));

  function onResult(ok: boolean, message: string) {
    setFlash({ ok, message });
    pushToast({ tone: ok ? "success" : "error", title: ok ? "完成" : "無法執行", message });
  }

  function seed() {
    const r = app.loadWeek13Examples();
    onResult(r.ok, r.message);
    setSelected("RMA-20261208-003");
    setTab("list");
    setStageF("all");
  }

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-rise">
        <div className="h-24 animate-pulse rounded-[var(--radius)] bg-[var(--linen)]/70" />
        <div className="h-64 animate-pulse rounded-[var(--radius)] bg-[var(--linen)]/50" />
      </div>
    );
  }

  const current = selected && returnBook.headers.some((h) => h.Return_ID === selected) ? selected : null;
  const staffUser = users.find((u) => u.Role === "Staff" && u.Is_Active);
  const adminUser = users.find((u) => u.Role === "Admin" && u.Is_Active);

  return (
    <div className="space-y-5 animate-rise" data-returns="week13-returns-20261209">
      <header className="flex flex-col gap-4 border-b border-[var(--border-soft)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">履約與財務</p>
          <h1 className="font-display mt-1 text-[1.75rem] tracking-[0.03em] text-[var(--brand-deep)] sm:text-[2rem]">
            退貨與售後
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--muted)]">
            從原出貨與請款提出退貨，經核准、退回物流、收貨檢驗、入庫與隔離，再過帳應收調整與退款。核准不等於到貨，到貨不等於可再賣。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5 text-xs" role="group" aria-label="切換身分">
            {[adminUser, staffUser].filter(Boolean).map((u) => (
              <button
                key={u!.User_ID}
                type="button"
                className={`rounded-full px-3 py-1.5 transition ${
                  currentUser.User_ID === u!.User_ID
                    ? "bg-[var(--brand)] text-white"
                    : "text-[var(--muted)] hover:text-[var(--brand-deep)]"
                }`}
                onClick={() => {
                  const r = switchUser(u!.User_ID);
                  if (!r.ok) onResult(false, r.message ?? "無法切換");
                }}
              >
                {u!.Role === "Admin" ? "管理者" : "員工"} · {u!.User_Name}
              </button>
            ))}
          </div>
          <button type="button" className="btn-ghost" onClick={seed}>
            載入第13週範例
          </button>
          <button type="button" className="btn-primary" onClick={() => setTab("apply")}>
            新增退貨申請
          </button>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {[
          { label: "待審核", value: String(kpi.review), f: "review" },
          { label: "退回物流中", value: String(kpi.moving), f: "logistics" },
          { label: "待檢驗／入庫", value: String(kpi.inspect), f: "inspect" },
          { label: "隔離待處置", value: String(kpi.hold), f: "hold" },
          { label: "待退款", value: formatTwd(kpi.refund), f: "finance", danger: kpi.refund > 0 },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left transition hover:border-[var(--brand)]/30"
            onClick={() => {
              setStageF(k.f);
              setTab("list");
            }}
          >
            <p className="text-[11px] text-[var(--muted)]">{k.label}</p>
            <p className={`mt-1 font-display text-2xl tabular-nums ${k.danger ? "text-[var(--danger)]" : "text-[var(--brand-deep)]"}`}>
              {k.value}
            </p>
          </button>
        ))}
      </div>

      {flash && <Notice kind={flash.ok ? "info" : "error"}>{flash.message}</Notice>}

      <div className="flex flex-wrap gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--linen)]/40 p-1" role="tablist">
        {(
          [
            ["list", `退貨單（${returnBook.headers.length}）`],
            ["apply", "新增申請"],
            ["scenario", "收款情境對帳"],
            ["policy", "權限與規則"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`rounded-[10px] px-3.5 py-2 text-sm transition ${
              tab === id
                ? "bg-[var(--surface)] font-medium text-[var(--brand-deep)] shadow-[var(--shadow-hairline)]"
                : "text-[var(--muted)] hover:text-[var(--brand-deep)]"
            }`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "list" && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)]">
          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                className="field w-full py-1.5 text-sm sm:col-span-2"
                placeholder="搜尋退貨單、出貨、請款、客戶"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <select className="field py-1.5 text-sm" value={stageF} onChange={(e) => setStageF(e.target.value)} aria-label="狀態">
                {STAGE_FILTERS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
              <select className="field py-1.5 text-sm" value={customerF} onChange={(e) => setCustomerF(e.target.value)} aria-label="客戶">
                <option value="all">全部客戶</option>
                {customers.map((c) => (
                  <option key={c} value={c}>
                    {customerName(c)}
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-xs text-[var(--muted)] sm:col-span-2">
                申請日起
                <input type="date" className="field flex-1 py-1 text-sm" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </label>
            </div>

            {returnBook.headers.length === 0 ? (
              <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-4 py-8 text-center">
                <p className="text-sm text-[var(--brand-deep)]">尚無退貨單</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  載入範例會建立 A／B／C 三張獨立請款，以及待審核、運送中、草稿與已結案的退貨單。
                </p>
                <div className="mt-3 flex justify-center gap-2">
                  <button type="button" className="btn-primary text-sm" onClick={seed}>
                    載入第13週範例
                  </button>
                  <button type="button" className="btn-ghost text-sm" onClick={() => setTab("apply")}>
                    新增申請
                  </button>
                </div>
              </div>
            ) : filtered.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--muted)]">沒有符合條件的退貨單。</p>
            ) : (
              <ul className="space-y-1.5">
                {filtered.map(({ h, stage, totals }) => (
                  <li key={h.Return_ID}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelected(h.Return_ID);
                        if (window.innerWidth < 1024) {
                          requestAnimationFrame(() =>
                            document.querySelector("[data-return-id]")?.scrollIntoView({ behavior: "smooth", block: "start" }),
                          );
                        }
                      }}
                      className={`w-full rounded-[var(--radius-sm)] border px-3 py-2.5 text-left transition ${
                        current === h.Return_ID
                          ? "border-[var(--brand)]/45 bg-[var(--brand-soft)]/55"
                          : "border-[var(--border-soft)] hover:border-[var(--brand)]/25"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--brand-deep)]">{h.Return_ID}</span>
                        <Pill tone={stageTone(stage)}>{stage}</Pill>
                      </span>
                      <span className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[var(--muted)]">
                        <span className="truncate">
                          {customerName(h.Customer_ID)} · {h.Shipment_ID} · {h.Apply_Date}
                        </span>
                        <span className="shrink-0 tabular-nums">{formatTwd(totals.total)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {current ? (
            <ReturnDetail returnId={current} onResult={onResult} />
          ) : (
            <section className="surface-panel flex min-h-[18rem] flex-col items-center justify-center gap-2 p-6 text-center">
              <p className="font-display text-lg text-[var(--brand-deep)]">選擇一張退貨單</p>
              <p className="max-w-sm text-sm text-[var(--muted)]">
                右側會顯示流程進度、原單據來源、檢驗並列、財務卡片與操作時間軸。
              </p>
            </section>
          )}
        </div>
      )}

      {tab === "apply" && (
        <ReturnApplyForm
          onResult={onResult}
          onSeed={seed}
          onCreated={(id) => {
            setSelected(id);
            setTab("list");
            setStageF("all");
          }}
        />
      )}

      {tab === "scenario" && <ReturnScenarioBoard onSeed={seed} />}
      {tab === "policy" && <ReturnPolicyPanel />}
    </div>
  );
}
