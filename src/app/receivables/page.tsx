"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import {
  arStatusLabelZh,
  invoiceStatusLabelZh,
  overdueDays,
  receiptStatusLabelZh,
  W12_BUSINESS_DATE,
  W12_DUE_DATE,
} from "@/lib/finance-rules";
import { W12_SHIPMENT_ID } from "@/lib/week12-finance-seed";
import { Notice } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";
import type { ARPayStatus, InvoiceStatus, ReceiptStatus } from "@/lib/types";

type Tab = "invoice" | "ar" | "receipt" | "audit";

function Pill({
  tone,
  children,
}: {
  tone: "draft" | "posted" | "void" | "open" | "partial" | "paid" | "warn";
  children: React.ReactNode;
}) {
  const cls: Record<typeof tone, string> = {
    draft: "bg-[var(--accent-soft)] text-[var(--wood)]",
    posted: "bg-[var(--brand-soft)] text-[var(--brand-deep)]",
    void: "bg-[var(--linen)] text-[var(--muted)]",
    open: "bg-[var(--mist-blue)]/50 text-[var(--mist-blue-deep)]",
    partial: "bg-[var(--warn-bg)] text-[var(--espresso)]",
    paid: "bg-[var(--brand-soft)] text-[var(--brand)]",
    warn: "bg-[var(--danger-bg)] text-[var(--danger)]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-[0.04em] ${cls[tone]}`}
    >
      {children}
    </span>
  );
}

function invTone(s: InvoiceStatus): "draft" | "posted" | "void" {
  if (s === "Posted") return "posted";
  if (s === "Void") return "void";
  return "draft";
}
function rcpTone(s: ReceiptStatus): "draft" | "posted" | "void" {
  return invTone(s);
}
function arTone(s: ARPayStatus): "open" | "partial" | "paid" | "void" {
  if (s === "Partial") return "partial";
  if (s === "Paid") return "paid";
  if (s === "Void") return "void";
  return "open";
}

export default function ReceivablesPage() {
  const {
    hydrated,
    currentUser,
    invoices,
    invoiceDetails,
    arItems,
    receipts,
    allocations,
    financeAudits,
    shipments,
    customerName,
    inventorySnap,
    loadWeek12Examples,
    createInvoiceFromShipment,
    postInvoiceDoc,
    voidInvoiceDoc,
    createReceiptForAr,
    postReceiptDoc,
    voidReceiptDoc,
    financeKpi,
    arBalance,
    arPaid,
    switchUser,
  } = useApp();
  const { pushToast } = useToast();
  const [tab, setTab] = useState<Tab>("invoice");
  const [asOf, setAsOf] = useState(W12_BUSINESS_DATE);
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [selectedAr, setSelectedAr] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("3000");
  const [payDate, setPayDate] = useState("2026-12-02");
  const [evidence, setEvidence] = useState("DEMO-PAY-001");
  const [evidenceNote, setEvidenceNote] = useState(
    "模擬匯款核對：部分收款 3,000",
  );
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState<string>("全部");
  const [overdueOnly, setOverdueOnly] = useState(false);

  const kpi = useMemo(
    () => financeKpi(asOf),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refresh when finance docs change
    [financeKpi, asOf, invoices, arItems, receipts, allocations],
  );
  const snapP002 = inventorySnap("P002");
  const snapP011 = inventorySnap("P011");
  const isAdmin = currentUser?.Role === "Admin";

  const billableShipments = useMemo(
    () =>
      shipments.filter((s) => {
        if (s.Shipment_Status !== "Posted") return false;
        return !invoices.some(
          (i) => i.Shipment_ID === s.Shipment_ID && i.Status === "Posted",
        );
      }),
    [shipments, invoices],
  );

  const counts = useMemo(
    () => ({
      invDraft: invoices.filter((i) => i.Status === "Draft").length,
      invPosted: invoices.filter((i) => i.Status === "Posted").length,
      arOpen: arItems.filter((a) => a.Status === "Open" || a.Status === "Partial")
        .length,
      rcpDraft: receipts.filter((r) => r.Status === "Draft").length,
    }),
    [invoices, arItems, receipts],
  );

  const needle = q.trim().toLowerCase();

  const filteredInvoices = useMemo(() => {
    return [...invoices]
      .filter((i) => (statusF === "全部" ? true : i.Status === statusF))
      .filter((i) => {
        if (!needle) return true;
        return (
          i.Invoice_ID.toLowerCase().includes(needle) ||
          i.Shipment_ID.toLowerCase().includes(needle) ||
          i.Order_ID.toLowerCase().includes(needle) ||
          customerName(i.Customer_ID).toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => b.Invoice_ID.localeCompare(a.Invoice_ID));
  }, [invoices, statusF, needle, customerName]);

  const filteredAr = useMemo(() => {
    return [...arItems]
      .filter((a) => {
        if (statusF === "全部") return true;
        if (statusF === "Open" || statusF === "Partial" || statusF === "Paid" || statusF === "Void") {
          return a.Status === statusF;
        }
        return true;
      })
      .filter((a) => {
        const bal = arBalance(a.AR_ID, asOf);
        if (overdueOnly) {
          return bal > 0 && overdueDays(a.Due_Date, asOf) > 0;
        }
        return true;
      })
      .filter((a) => {
        if (!needle) return true;
        return (
          a.AR_ID.toLowerCase().includes(needle) ||
          a.Invoice_ID.toLowerCase().includes(needle) ||
          customerName(a.Customer_ID).toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => a.Due_Date.localeCompare(b.Due_Date));
  }, [arItems, statusF, overdueOnly, needle, customerName, arBalance, asOf]);

  const filteredReceipts = useMemo(() => {
    return [...receipts]
      .filter((r) => (statusF === "全部" ? true : r.Status === statusF))
      .filter((r) => {
        if (!needle) return true;
        return (
          r.Receipt_ID.toLowerCase().includes(needle) ||
          r.Evidence_Ref.toLowerCase().includes(needle) ||
          customerName(r.Customer_ID).toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => b.Receipt_ID.localeCompare(a.Receipt_ID));
  }, [receipts, statusF, needle, customerName]);

  function note(ok: boolean, msg: string) {
    setFlash(ok ? msg : null);
    setError(ok ? null : msg);
    pushToast({
      tone: ok ? "success" : "error",
      title: ok ? "完成" : "拒絕",
      message: msg,
    });
  }

  function loadExamples() {
    const r = loadWeek12Examples();
    note(r.ok, r.message ?? "已載入");
    setTab("invoice");
    setSelectedInvoice(null);
    setSelectedAr(null);
  }

  function draftInvoice(shipmentId: string) {
    switchUser("U002");
    const r = createInvoiceFromShipment({
      shipmentId,
      invoiceDate: "2026-12-02",
      dueDate: W12_DUE_DATE,
    });
    note(Boolean(r.ok), r.message ?? "建立草稿");
    if (r.invoice) {
      setSelectedInvoice(r.invoice.Invoice_ID);
      setTab("invoice");
    }
  }

  function postInv(id: string) {
    switchUser("U001");
    const r = postInvoiceDoc(id);
    note(Boolean(r.ok), r.message ?? "過帳");
    if (r.arItem) {
      setSelectedAr(r.arItem.AR_ID);
      setTab("ar");
    }
  }

  function makeReceipt() {
    if (!selectedAr) {
      note(false, "請先選擇應收。");
      return;
    }
    switchUser("U002");
    const r = createReceiptForAr({
      arId: selectedAr,
      amount: payAmount,
      receiptDate: payDate,
      evidenceRef: evidence,
      evidenceNote,
    });
    note(Boolean(r.ok), r.message ?? "收款草稿");
    if (r.ok) setTab("receipt");
  }

  function postRcp(id: string) {
    switchUser("U001");
    const r = postReceiptDoc(id);
    note(Boolean(r.ok), r.message ?? "收款過帳");
    setTab("ar");
  }

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-rise" data-week12="finance-loading">
        <p className="text-sm text-[var(--muted)]">正在載入本機資料…</p>
      </div>
    );
  }

  const inv = selectedInvoice
    ? invoices.find((i) => i.Invoice_ID === selectedInvoice)
    : undefined;
  const invLines = inv
    ? invoiceDetails
        .filter((d) => d.Invoice_ID === inv.Invoice_ID)
        .sort((a, b) => a.Line_No - b.Line_No)
    : [];

  return (
    <div
      className="space-y-6 animate-rise"
      data-week12="finance"
      data-week12-marker="week12-invoice-ar-20261202"
    >
      <header className="relative overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-5 py-6 sm:px-7">
        <div
          className="pointer-events-none absolute inset-0 opacity-90"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse 70% 90% at 0% 0%, rgba(217,226,232,0.55), transparent 55%), radial-gradient(ellipse 50% 60% at 100% 0%, rgba(201,184,163,0.32), transparent 52%), linear-gradient(165deg, rgba(250,248,244,0.4), transparent 60%)",
          }}
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow mb-2">挪威的咖啡 · Finance · W12</p>
            <h1 className="font-display text-[1.9rem] tracking-[0.04em] text-[var(--brand-deep)] sm:text-[2.2rem]">
              模擬發票／應收／收款
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--muted)]">
              訂單 → 出貨 → 請款 → 應收 → 收款 → 銷帳。已出貨≠已收款；Evidence_Ref
              唯一；Staff 製單／Admin 核對過帳。
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
              <Pill tone="draft">草稿 {counts.invDraft}</Pill>
              <Pill tone="posted">已過帳請款 {counts.invPosted}</Pill>
              <Pill tone="open">待收 AR {counts.arOpen}</Pill>
              <Pill tone="partial">收款草稿 {counts.rcpDraft}</Pill>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-primary px-5 py-2.5"
              data-week12="load-examples"
              onClick={loadExamples}
            >
              載入第12週範例
            </button>
            <Link href="/acceptance/#w12" className="btn-ghost">
              T01–T12
            </Link>
            <Link href="/shipping/" className="btn-ghost">
              出貨
            </Link>
          </div>
        </div>
      </header>

      {/* O2C strip */}
      <nav
        className="flex flex-wrap items-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--paper)]/80 px-3 py-2.5 text-[11px] text-[var(--muted)]"
        aria-label="O2C 六種紀錄"
      >
        {[
          "訂單",
          "出貨",
          "模擬請款",
          "應收",
          "收款",
          "銷帳",
        ].map((label, i) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            {i > 0 && (
              <span className="text-[var(--border)]" aria-hidden>
                →
              </span>
            )}
            <span
              className={`rounded-full px-2 py-0.5 ${
                i >= 2
                  ? "bg-[var(--brand-soft)] font-medium text-[var(--brand-deep)]"
                  : "bg-[var(--linen)]"
              }`}
            >
              {label}
            </span>
          </span>
        ))}
        <span className="ml-auto hidden sm:inline">
          DEMO ≠ 統一發票 · 非銀行實入帳
        </span>
      </nav>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <p className="text-[11px] tracking-[0.08em] text-[var(--muted)]">
            累計有效請款
          </p>
          <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">
            {formatTwd(kpi.postedInvoiceTotal)}
          </p>
        </div>
        <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <p className="text-[11px] tracking-[0.08em] text-[var(--muted)]">
            累計有效銷帳
          </p>
          <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">
            {formatTwd(kpi.postedAllocationTotal)}
          </p>
        </div>
        <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <p className="text-[11px] tracking-[0.08em] text-[var(--muted)]">
            期末未收
          </p>
          <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">
            {formatTwd(kpi.endingBalance)}
          </p>
        </div>
        <button
          type="button"
          className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left transition hover:border-[var(--brand)]/35"
          onClick={() => {
            setOverdueOnly(true);
            setTab("ar");
          }}
          data-week12="kpi-overdue"
          title="查看逾期未收明細"
        >
          <p className="text-[11px] tracking-[0.08em] text-[var(--muted)]">
            逾期未收（點擊查看）
          </p>
          <p
            className={`mt-1 font-display text-xl ${
              kpi.overdueBalance > 0
                ? "text-[var(--danger)]"
                : "text-[var(--brand-deep)]"
            }`}
          >
            {formatTwd(kpi.overdueBalance)}
          </p>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex items-center gap-2 text-[var(--muted)]">
          基準日 As_Of
          <input
            type="date"
            className="field py-1.5 text-sm"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            data-week12="as-of"
          />
        </label>
        <label className="inline-flex min-w-[10rem] flex-1 items-center gap-2 text-[var(--muted)] sm:max-w-xs">
          搜尋
          <input
            className="field w-full py-1.5 text-sm"
            placeholder="編號／客戶／Evidence_Ref"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            data-week12="search"
          />
        </label>
        <label className="inline-flex items-center gap-2 text-[var(--muted)]">
          狀態
          <select
            className="field py-1.5 text-sm"
            value={statusF}
            onChange={(e) => setStatusF(e.target.value)}
            data-week12="status-filter"
          >
            <option value="全部">全部</option>
            <option value="Draft">草稿</option>
            <option value="Posted">已過帳</option>
            <option value="Void">已作廢</option>
            <option value="Open">未收</option>
            <option value="Partial">部分收款</option>
            <option value="Paid">已結清</option>
          </select>
        </label>
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              if (e.target.checked) setTab("ar");
            }}
            data-week12="overdue-only"
          />
          僅逾期未收
        </label>
        <span className="rounded-full border border-[var(--border-soft)] bg-[var(--paper)] px-3 py-1 text-xs">
          {currentUser.User_Name} · {currentUser.Role}
          {isAdmin ? "（核對者）" : "（製單者）"}
        </span>
        <span className="text-xs text-[var(--muted)]">
          庫存 P002{" "}
          {snapP002
            ? `${snapP002.On_Hand}/${snapP002.Reserved}/${snapP002.Available}`
            : "—"}{" "}
          · P011{" "}
          {snapP011
            ? `${snapP011.On_Hand}/${snapP011.Reserved}/${snapP011.Available}`
            : "—"}
        </span>
      </div>

      {flash && <Notice kind="info">{flash}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <div
        className="flex flex-wrap gap-1 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--linen)]/40 p-1"
        role="tablist"
      >
        {(
          [
            ["invoice", "模擬發票／請款"],
            ["ar", "應收對帳"],
            ["receipt", "收款與銷帳"],
            ["audit", "Finance_Audit"],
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
            data-week12={`tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "invoice" && (
        <div className="grid gap-5 lg:grid-cols-[0.95fr_1.15fr]">
          <section className="surface-panel space-y-4 p-4 sm:p-5">
            <div>
              <h2 className="font-display text-lg text-[var(--brand-deep)]">
                可請款出貨
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                僅已過帳且未請款完整出貨。建議先載入範例取得 {W12_SHIPMENT_ID}。
              </p>
            </div>
            <ul className="space-y-2">
              {billableShipments.length === 0 && (
                <li className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-3 py-4 text-sm text-[var(--muted)]">
                  目前沒有可請款出貨。請按「載入第12週範例」。
                </li>
              )}
              {billableShipments.map((s) => (
                <li
                  key={s.Shipment_ID}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--paper)]/70 px-3 py-2.5"
                >
                  <div>
                    <p className="font-medium text-[var(--brand-deep)]">
                      {s.Shipment_ID}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {s.Order_ID} · {s.Shipment_Date} · 物流 {s.Delivery_Status}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-primary text-sm"
                    data-week12="draft-invoice"
                    onClick={() => draftInvoice(s.Shipment_ID)}
                  >
                    Staff 建請款草稿
                  </button>
                </li>
              ))}
            </ul>

            <div className="border-t border-[var(--border-soft)] pt-3">
              <h3 className="text-sm font-medium text-[var(--brand-deep)]">
                請款清單
              </h3>
              <ul className="mt-2 space-y-1.5">
                {filteredInvoices.map((i) => (
                  <li key={i.Invoice_ID}>
                    <button
                      type="button"
                      className={`flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] border px-3 py-2 text-left transition ${
                        selectedInvoice === i.Invoice_ID
                          ? "border-[var(--brand)]/40 bg-[var(--brand-soft)]/50"
                          : "border-[var(--border-soft)] hover:border-[var(--brand)]/25"
                      }`}
                      onClick={() => setSelectedInvoice(i.Invoice_ID)}
                    >
                      <span>
                        <span className="font-medium">{i.Invoice_ID}</span>
                        <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                          {i.Shipment_ID} · {formatTwd(i.Total_Amount)}
                        </span>
                      </span>
                      <Pill tone={invTone(i.Status)}>
                        {invoiceStatusLabelZh(i.Status)}
                      </Pill>
                    </button>
                  </li>
                ))}
                {invoices.length === 0 && (
                  <li className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-3 py-3 text-sm text-[var(--muted)]">
                    尚無請款。請先「載入第12週範例」，再對已過帳出貨建 DEMO 草稿。
                  </li>
                )}
                {invoices.length > 0 && filteredInvoices.length === 0 && (
                  <li className="text-sm text-[var(--muted)]">
                    無符合搜尋／狀態的請款單。
                  </li>
                )}
              </ul>
            </div>
          </section>

          <section className="surface-panel space-y-4 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              請款詳情 · 成交快照
            </h2>
            {!inv && (
              <p className="text-sm text-[var(--muted)]">
                選左側請款單檢視快照與過帳。
              </p>
            )}
            {inv && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={invTone(inv.Status)}>
                    {invoiceStatusLabelZh(inv.Status)}
                  </Pill>
                  <span className="text-xs text-[var(--muted)]">
                    DEMO 模擬憑證 · 不可對外當統一發票
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-3">
                  {[
                    ["客戶", customerName(inv.Customer_ID)],
                    ["來源出貨", inv.Shipment_ID],
                    ["來源訂單", inv.Order_ID],
                    ["請款日", inv.Invoice_Date],
                    ["到期日", inv.Due_Date],
                    ["付款條件", inv.Payment_Terms_Snapshot],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[11px] text-[var(--muted)]">{k}</dt>
                      <dd className="font-medium text-[var(--brand-deep)]">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-soft)]">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <thead>
                      <tr className="bg-[var(--linen)]/60 text-[11px] tracking-[0.04em] text-[var(--muted)]">
                        <th className="px-3 py-2 font-medium">商品快照</th>
                        <th className="px-2 py-2 font-medium">量</th>
                        <th className="px-2 py-2 font-medium">單價</th>
                        <th className="px-2 py-2 font-medium">折%</th>
                        <th className="px-3 py-2 font-medium">未稅</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invLines.map((d) => (
                        <tr
                          key={d.Line_No}
                          className="border-t border-[var(--border-soft)]"
                        >
                          <td className="px-3 py-2">
                            {d.Product_Name_Snapshot}
                            <span className="block text-[11px] text-[var(--muted)]">
                              {d.Product_ID}
                            </span>
                          </td>
                          <td className="px-2 py-2">{d.Qty}</td>
                          <td className="px-2 py-2">{d.Unit_Price}</td>
                          <td className="px-2 py-2">{d.Discount_Rate}</td>
                          <td className="px-3 py-2">
                            {formatTwd(d.Line_Amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm text-[var(--brand-deep)]">
                  未稅 {formatTwd(inv.Subtotal)} ＋ 稅{" "}
                  {formatTwd(inv.Tax_Amount)} ＝{" "}
                  <span className="font-display text-lg">
                    {formatTwd(inv.Total_Amount)}
                  </span>
                </p>
                <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-soft)] pt-3">
                  {inv.Status === "Draft" && (
                    <>
                      <button
                        type="button"
                        className="btn-primary"
                        data-week12="post-invoice"
                        disabled={!isAdmin}
                        title={
                          isAdmin
                            ? "核對來源與金額後過帳並建立唯一 AR"
                            : "僅 Admin 可過帳"
                        }
                        onClick={() => postInv(inv.Invoice_ID)}
                      >
                        Admin 請款過帳 → 建 AR
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          const r = voidInvoiceDoc(inv.Invoice_ID);
                          note(Boolean(r.ok), r.message ?? "作廢");
                        }}
                      >
                        作廢草稿
                      </button>
                      {!isAdmin && (
                        <span className="text-xs text-[var(--muted)]">
                          目前為 Staff：製單完成，請切 Admin 核對過帳
                        </span>
                      )}
                    </>
                  )}
                  {inv.Status === "Posted" && (
                    <p className="text-xs text-[var(--muted)]">
                      已過帳鎖定：不可改金額／來源／日期（本週 Admin 亦拒絕）。
                    </p>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {tab === "ar" && (
        <section className="surface-panel space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="font-display text-lg text-[var(--brand-deep)]">
                應收對帳
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Paid／Balance 由有效銷帳計算；逾期＝餘額&gt;0 且 Due_Date &lt;
                As_Of（到期當日不算）。
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] tracking-[0.04em] text-[var(--muted)]">
                  <th className="py-2 pr-2 font-medium">AR</th>
                  <th className="py-2 pr-2 font-medium">請款</th>
                  <th className="py-2 pr-2 font-medium">客戶</th>
                  <th className="py-2 pr-2 font-medium">原額</th>
                  <th className="py-2 pr-2 font-medium">已沖</th>
                  <th className="py-2 pr-2 font-medium">未收</th>
                  <th className="py-2 pr-2 font-medium">到期</th>
                  <th className="py-2 pr-2 font-medium">逾期</th>
                  <th className="py-2 font-medium">狀態</th>
                </tr>
              </thead>
              <tbody>
                {filteredAr.map((ar) => {
                  const paid = arPaid(ar.AR_ID, asOf);
                  const bal = arBalance(ar.AR_ID, asOf);
                  const od = bal > 0 ? overdueDays(ar.Due_Date, asOf) : 0;
                  return (
                    <tr
                      key={ar.AR_ID}
                      className={`cursor-pointer border-b border-[var(--border-soft)] transition hover:bg-[var(--brand-soft)]/25 ${
                        selectedAr === ar.AR_ID
                          ? "bg-[var(--brand-soft)]/40"
                          : ""
                      }`}
                      onClick={() => {
                        setSelectedAr(ar.AR_ID);
                        setTab("receipt");
                      }}
                      data-week12={`ar-row-${ar.AR_ID}`}
                    >
                      <td className="py-2.5 pr-2 font-medium">{ar.AR_ID}</td>
                      <td className="py-2.5 pr-2">{ar.Invoice_ID}</td>
                      <td className="py-2.5 pr-2">
                        {customerName(ar.Customer_ID)}
                      </td>
                      <td className="py-2.5 pr-2">
                        {formatTwd(ar.Original_Amount)}
                      </td>
                      <td className="py-2.5 pr-2">{formatTwd(paid)}</td>
                      <td className="py-2.5 pr-2 font-medium">
                        {formatTwd(bal)}
                      </td>
                      <td className="py-2.5 pr-2">{ar.Due_Date}</td>
                      <td className="py-2.5 pr-2">
                        {od ? (
                          <Pill tone="warn">{od} 天</Pill>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5">
                        <Pill tone={arTone(ar.Status)}>
                          {arStatusLabelZh(ar.Status)}
                        </Pill>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {arItems.length === 0 && (
              <p className="py-6 text-sm text-[var(--muted)]">
                尚無應收。課堂流程：載入範例 → Staff 建 DEMO 請款草稿 → Admin
                過帳建 AR。
              </p>
            )}
            {arItems.length > 0 && filteredAr.length === 0 && (
              <p className="py-4 text-sm text-[var(--muted)]">
                無符合條件的應收
                {overdueOnly ? "（目前基準日無逾期未收）" : ""}。
              </p>
            )}
          </div>
        </section>
      )}

      {tab === "receipt" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              建立收款草稿
            </h2>
            <Notice kind="info">
              這不是銀行實際入帳。每張收款沖一張同客戶 TWD
              應收；Evidence_Ref 重複整單拒絕；可分次收款。
            </Notice>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">應收 AR</span>
              <select
                className="field mt-1 w-full"
                value={selectedAr ?? ""}
                onChange={(e) => setSelectedAr(e.target.value || null)}
                data-week12="receipt-ar"
              >
                <option value="">選擇…</option>
                {arItems
                  .filter((a) => a.Status !== "Void" && a.Status !== "Paid")
                  .map((a) => (
                    <option key={a.AR_ID} value={a.AR_ID}>
                      {a.AR_ID} · 未收 {arBalance(a.AR_ID)}
                    </option>
                  ))}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="text-[var(--muted)]">金額</span>
                <input
                  className="field mt-1 w-full"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  data-week12="receipt-amount"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--muted)]">收款日</span>
                <input
                  type="date"
                  className="field mt-1 w-full"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                />
              </label>
            </div>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">Evidence_Ref（唯一）</span>
              <input
                className="field mt-1 w-full"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                data-week12="evidence-ref"
                placeholder="DEMO-PAY-001"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">核對說明</span>
              <input
                className="field mt-1 w-full"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="btn-primary"
              data-week12="draft-receipt"
              onClick={makeReceipt}
            >
              Staff 存收款草稿
            </button>
          </section>

          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              收款清單
            </h2>
            <ul className="space-y-2">
              {filteredReceipts.map((r) => {
                const alloc = allocations.find(
                  (a) => a.Receipt_ID === r.Receipt_ID,
                );
                return (
                  <li
                    key={r.Receipt_ID}
                    className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--paper)]/60 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{r.Receipt_ID}</span>
                          <Pill tone={rcpTone(r.Status)}>
                            {receiptStatusLabelZh(r.Status)}
                          </Pill>
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted)]">
                          {r.Receipt_Date} · {formatTwd(r.Amount)} ·{" "}
                          <span className="font-mono">{r.Evidence_Ref}</span>
                          {alloc ? ` → ${alloc.AR_ID}` : ""}
                        </p>
                      </div>
                      {r.Status === "Draft" && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="btn-primary text-sm"
                            data-week12="post-receipt"
                            disabled={!isAdmin}
                            onClick={() => postRcp(r.Receipt_ID)}
                          >
                            Admin 過帳銷帳
                          </button>
                          <button
                            type="button"
                            className="btn-ghost text-sm"
                            onClick={() => {
                              const x = voidReceiptDoc(r.Receipt_ID);
                              note(Boolean(x.ok), x.message ?? "作廢");
                            }}
                          >
                            作廢
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
              {receipts.length === 0 && (
                <li className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-3 py-3 text-sm text-[var(--muted)]">
                  尚無收款。對未結清 AR 填金額＋唯一 Evidence_Ref，Staff
                  存草稿後由 Admin 過帳銷帳。
                </li>
              )}
              {receipts.length > 0 && filteredReceipts.length === 0 && (
                <li className="text-sm text-[var(--muted)]">
                  無符合搜尋／狀態的收款單。
                </li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === "audit" && (
        <section className="surface-panel p-4 sm:p-5">
          <h2 className="font-display text-lg text-[var(--brand-deep)]">
            Finance_Audit
          </h2>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Before／After · Reason · Actor · Role — 製單與核對歷程完整保留。
          </p>
          <ul className="mt-3 max-h-[440px] space-y-2 overflow-auto">
            {[...financeAudits]
              .sort((a, b) => b.At.localeCompare(a.At))
              .map((a) => (
                <li
                  key={a.Audit_ID}
                  className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] px-3 py-2 text-sm"
                >
                  <p className="font-medium text-[var(--brand-deep)]">
                    {a.Audit_ID} · {a.Doc_Type}/{a.Doc_ID} · {a.Action}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {a.Actor_Name}（{a.Role}）· {a.At}
                    {a.Reason ? ` · ${a.Reason}` : ""}
                  </p>
                </li>
              ))}
            {financeAudits.length === 0 && (
              <li className="text-sm text-[var(--muted)]">尚無稽核紀錄。</li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
