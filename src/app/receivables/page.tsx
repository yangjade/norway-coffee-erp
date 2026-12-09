"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import {
  arStatusLabelZh,
  buildArMonthlyReport,
  dueDateFromPaymentTerms,
  invoiceStatusLabelZh,
  overdueDays,
  receiptStatusLabelZh,
  W12_PAYMENT_TERMS,
} from "@/lib/finance-rules";
import {
  W12_DEMO_AR,
  W12_DEMO_INV,
  W12_READY_SHIP,
} from "@/lib/week12-finance-seed";
import { todayLocalDate } from "@/lib/quotation-rules";
import { Notice } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";
import type { ARPayStatus, InvoiceStatus, ReceiptStatus } from "@/lib/types";

type Tab =
  | "invoice"
  | "ar"
  | "receipt"
  | "overdue"
  | "month"
  | "shift"
  | "refund";

type RefundReq = {
  id: string;
  arId: string;
  amount: number;
  reason: string;
  status: "Pending" | "Approved" | "Rejected";
  at: string;
};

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
    shipments,
    customerName,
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
    arCredited,
    exportDemoJson,
    importDemoJson,
  } = useApp();
  const { pushToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const today = todayLocalDate();
  const [tab, setTab] = useState<Tab>("invoice");
  const [asOf, setAsOf] = useState(today);
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<string | null>(null);
  const [selectedAr, setSelectedAr] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payDate, setPayDate] = useState(today);
  const [evidence, setEvidence] = useState("");
  const [evidenceNote, setEvidenceNote] = useState("");
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("全部");
  const [confirm, setConfirm] = useState<{
    kind: "invoice" | "receipt";
    id: string;
    maker: boolean;
    checker: boolean;
    poster: boolean;
  } | null>(null);
  const [bankHint, setBankHint] = useState("");
  const [refunds, setRefunds] = useState<RefundReq[]>([]);
  const [refundAr, setRefundAr] = useState("");
  const [refundAmt, setRefundAmt] = useState("");
  const [refundReason, setRefundReason] = useState("");

  const isAdmin = currentUser?.Role === "Admin";
  const kpi = useMemo(
    () => financeKpi(asOf),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [financeKpi, asOf, invoices, arItems, receipts, allocations],
  );
  const monthly = useMemo(
    () => buildArMonthlyReport(arItems, receipts, allocations, asOf),
    [arItems, receipts, allocations, asOf],
  );
  const shift = useMemo(() => {
    const draftAmt = receipts
      .filter((r) => r.Status === "Draft")
      .reduce((s, r) => s + r.Amount, 0);
    const postedAmt = kpi.postedAllocationTotal;
    const bankRaw = Number.parseInt(bankHint, 10);
    const bank = Number.isFinite(bankRaw) && bankRaw >= 0 ? bankRaw : null;
    return {
      draftAmt,
      postedAmt,
      bank,
      unmatched: bank == null ? null : bank - postedAmt,
    };
  }, [receipts, kpi.postedAllocationTotal, bankHint]);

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
        if (
          statusF === "Open" ||
          statusF === "Partial" ||
          statusF === "Paid" ||
          statusF === "Void"
        ) {
          return a.Status === statusF;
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
  }, [arItems, statusF, needle, customerName]);

  const overdueRows = useMemo(() => {
    return [...arItems]
      .map((ar) => {
        const bal = arBalance(ar.AR_ID, asOf);
        const od = bal > 0 ? overdueDays(ar.Due_Date, asOf) : 0;
        return { ar, bal, od };
      })
      .filter((r) => r.od > 0)
      .sort((a, b) => b.od - a.od);
  }, [arItems, arBalance, asOf]);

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
      title: ok ? "完成" : "無法執行",
      message: msg,
    });
  }

  function seedDemo() {
    const r = loadWeek12Examples();
    note(r.ok, r.message ?? "已載入示範資料");
    setAsOf(today);
    setSelectedInvoice(W12_DEMO_INV);
    setSelectedAr(W12_DEMO_AR);
    setTab("invoice");
  }

  function draftInvoice(shipmentId: string) {
    const invDate = today;
    const r = createInvoiceFromShipment({
      shipmentId,
      invoiceDate: invDate,
      dueDate: dueDateFromPaymentTerms(invDate, W12_PAYMENT_TERMS),
    });
    note(Boolean(r.ok), r.message ?? "已建立請款草稿");
    if (r.invoice) {
      setSelectedInvoice(r.invoice.Invoice_ID);
      setTab("invoice");
    }
  }

  function makeReceipt() {
    if (!selectedAr) {
      note(false, "請先選擇應收帳款。");
      return;
    }
    const r = createReceiptForAr({
      arId: selectedAr,
      amount: payAmount,
      receiptDate: payDate || today,
      evidenceRef: evidence,
      evidenceNote: evidenceNote || "匯款核對",
    });
    note(Boolean(r.ok), r.message ?? "已建立收款草稿");
    if (r.ok) {
      setPayAmount("");
      setEvidence("");
      setTab("receipt");
    }
  }

  function openConfirm(kind: "invoice" | "receipt", id: string) {
    if (!isAdmin) {
      note(false, "需要管理者權限才能確認過帳。");
      return;
    }
    setConfirm({
      kind,
      id,
      maker: false,
      checker: false,
      poster: false,
    });
  }

  function runConfirm() {
    if (!confirm) return;
    if (!isAdmin) {
      note(false, "需要管理者權限才能確認過帳。");
      setConfirm(null);
      return;
    }
    if (!confirm.maker || !confirm.checker || !confirm.poster) {
      note(false, "請完成三人確認：製單／核對／過帳。");
      return;
    }
    if (confirm.kind === "invoice") {
      const r = postInvoiceDoc(confirm.id);
      note(Boolean(r.ok), r.message ?? "請款已過帳");
      if (r.arItem) {
        setSelectedAr(r.arItem.AR_ID);
        setTab("ar");
      }
    } else {
      const r = postReceiptDoc(confirm.id);
      note(Boolean(r.ok), r.message ?? "收款已過帳並銷帳");
      setTab("ar");
    }
    setConfirm(null);
  }

  function submitRefund() {
    const ar = arItems.find((a) => a.AR_ID === refundAr);
    const amt = Number.parseInt(refundAmt, 10);
    if (!ar) {
      note(false, "請選擇應收。");
      return;
    }
    if (!Number.isInteger(amt) || amt <= 0) {
      note(false, "退款金額須為正整數。");
      return;
    }
    if (amt > arBalance(ar.AR_ID)) {
      note(false, "退款金額不可超過未收餘額（本階段僅受理未收沖回申請）。");
      return;
    }
    if (!refundReason.trim()) {
      note(false, "請填寫退款原因。");
      return;
    }
    const req: RefundReq = {
      id: `RF-${String(refunds.length + 1).padStart(3, "0")}`,
      arId: ar.AR_ID,
      amount: amt,
      reason: refundReason.trim(),
      status: "Pending",
      at: new Date().toISOString(),
    };
    setRefunds((prev) => [req, ...prev]);
    setRefundAmt("");
    setRefundReason("");
    note(true, `已送出退款申請 ${req.id}，待管理者核可。`);
    setTab("refund");
  }

  function decideRefund(id: string, ok: boolean) {
    if (!isAdmin) {
      note(false, "僅管理者可核可／駁回退款。");
      return;
    }
    setRefunds((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, status: ok ? "Approved" : "Rejected" }
          : r,
      ),
    );
    note(
      true,
      ok
        ? `${id} 已核可（過帳引擎下一階段接上）`
        : `${id} 已駁回`,
    );
  }

  function onExport() {
    const json = exportDemoJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `norway-coffee-erp-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: "success", message: "已匯出本機備份 JSON" });
  }

  function onImportFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const r = importDemoJson(String(reader.result ?? ""));
      pushToast({
        tone: r.ok ? "success" : "error",
        message: r.message,
      });
    };
    reader.readAsText(file);
  }

  if (!hydrated) {
    return (
      <div className="space-y-4 animate-rise">
        <p className="text-sm text-[var(--muted)]">載入中…</p>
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
    <div className="space-y-5 animate-rise" data-finance="ar-mvp">
      <header className="flex flex-col gap-4 border-b border-[var(--border-soft)] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">財務</p>
          <h1 className="font-display mt-1 text-[1.75rem] tracking-[0.03em] text-[var(--brand-deep)] sm:text-[2rem]">
            應收與收款
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-[var(--muted)]">
            出貨後請款 → 應收 → 收款銷帳。資料存於本機瀏覽器，可匯出／匯入備份。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 text-sm text-[var(--muted)]">
            基準日
            <input
              type="date"
              className="field py-1.5 text-sm"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              const ready =
                billableShipments.find((s) => s.Shipment_ID === W12_READY_SHIP) ??
                billableShipments[0];
              if (!ready) {
                note(false, "目前沒有可請款的已過帳出貨。請先載入示範資料。");
                return;
              }
              draftInvoice(ready.Shipment_ID);
            }}
          >
            從出貨建立請款
          </button>
          <button type="button" className="btn-ghost" onClick={onExport}>
            匯出
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => fileRef.current?.click()}
          >
            匯入
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onImportFile(e.target.files?.[0] ?? null)}
          />
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "累計有效請款", value: formatTwd(kpi.postedInvoiceTotal) },
          {
            label: "累計有效銷帳",
            value: formatTwd(kpi.postedAllocationTotal),
          },
          { label: "期末未收", value: formatTwd(kpi.endingBalance) },
          {
            label: "逾期未收",
            value: formatTwd(kpi.overdueBalance),
            danger: kpi.overdueBalance > 0,
            onClick: () => setTab("overdue"),
          },
        ].map((k) => (
          <button
            key={k.label}
            type="button"
            className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left"
            onClick={k.onClick}
          >
            <p className="text-[11px] text-[var(--muted)]">{k.label}</p>
            <p
              className={`mt-1 font-display text-2xl ${
                k.danger ? "text-[var(--danger)]" : "text-[var(--brand-deep)]"
              }`}
            >
              {k.value}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--muted)]">
              截至 {asOf}
              {k.label === "逾期未收" && kpi.collectionRate != null
                ? ` · 收款率 ${kpi.collectionRate}%`
                : ""}
            </p>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="inline-flex min-w-[12rem] flex-1 items-center gap-2 text-[var(--muted)] sm:max-w-xs">
          搜尋
          <input
            className="field w-full py-1.5 text-sm"
            placeholder="編號／客戶／憑證"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <label className="inline-flex items-center gap-2 text-[var(--muted)]">
          狀態
          <select
            className="field py-1.5 text-sm"
            value={statusF}
            onChange={(e) => setStatusF(e.target.value)}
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
        <span className="text-xs text-[var(--muted)]">
          {currentUser.User_Name} · {currentUser.Role === "Admin" ? "管理者" : "員工"}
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
            ["invoice", "請款單"],
            ["ar", "應收帳款"],
            ["receipt", "收款銷帳"],
            ["overdue", "逾期"],
            ["month", "月報"],
            ["shift", "對班"],
            ["refund", "退款"],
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
            {id === "overdue" && overdueRows.length > 0
              ? ` (${overdueRows.length})`
              : ""}
            {id === "refund" &&
            refunds.some((r) => r.status === "Pending")
              ? ` (${refunds.filter((r) => r.status === "Pending").length})`
              : ""}
          </button>
        ))}
      </div>

      {tab === "invoice" && (
        <div className="grid gap-5 lg:grid-cols-[0.95fr_1.15fr]">
          <section className="surface-panel space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg text-[var(--brand-deep)]">
                  請款單
                </h2>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  從已過帳且尚未請款的出貨建立草稿；過帳後產生唯一應收。
                </p>
              </div>
              {invoices.length === 0 && (
                <button type="button" className="btn-ghost text-sm" onClick={seedDemo}>
                  載入示範資料
                </button>
              )}
            </div>

            <div>
              <h3 className="text-xs font-medium tracking-[0.06em] text-[var(--muted)]">
                可請款出貨
              </h3>
              <ul className="mt-2 space-y-2">
                {billableShipments.length === 0 && (
                  <li className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-3 py-4 text-sm text-[var(--muted)]">
                    沒有可請款出貨。
                    {invoices.length === 0 && (
                      <>
                        {" "}
                        <button
                          type="button"
                          className="underline"
                          onClick={seedDemo}
                        >
                          載入示範資料
                        </button>
                      </>
                    )}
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
                        {s.Order_ID} · {s.Shipment_Date}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn-primary text-sm"
                      onClick={() => draftInvoice(s.Shipment_ID)}
                    >
                      建立請款
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[var(--border-soft)] pt-3">
              <h3 className="text-xs font-medium tracking-[0.06em] text-[var(--muted)]">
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
                  <li className="text-sm text-[var(--muted)]">尚無請款單。</li>
                )}
                {invoices.length > 0 && filteredInvoices.length === 0 && (
                  <li className="text-sm text-[var(--muted)]">無符合條件的請款單。</li>
                )}
              </ul>
            </div>
          </section>

          <section className="surface-panel space-y-4 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              請款明細
            </h2>
            {!inv && (
              <p className="text-sm text-[var(--muted)]">請從左側選擇一筆請款單。</p>
            )}
            {inv && (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Pill tone={invTone(inv.Status)}>
                    {invoiceStatusLabelZh(inv.Status)}
                  </Pill>
                  <span className="text-xs text-[var(--muted)]">
                    {inv.Invoice_ID}
                  </span>
                </div>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm sm:grid-cols-3">
                  {[
                    ["客戶", customerName(inv.Customer_ID)],
                    ["出貨", inv.Shipment_ID],
                    ["訂單", inv.Order_ID],
                    ["請款日", inv.Invoice_Date],
                    ["到期日", inv.Due_Date],
                    ["付款條件", inv.Payment_Terms_Snapshot],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt className="text-[11px] text-[var(--muted)]">{k}</dt>
                      <dd className="font-medium text-[var(--brand-deep)]">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-soft)]">
                  <table className="w-full min-w-[440px] text-left text-sm">
                    <thead>
                      <tr className="bg-[var(--linen)]/60 text-[11px] text-[var(--muted)]">
                        <th className="px-3 py-2 font-medium">品項</th>
                        <th className="px-2 py-2 font-medium">量</th>
                        <th className="px-2 py-2 font-medium">單價</th>
                        <th className="px-3 py-2 font-medium">金額</th>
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
                          <td className="px-3 py-2">
                            {formatTwd(d.Line_Amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-sm">
                  未稅 {formatTwd(inv.Subtotal)} ＋ 稅 {formatTwd(inv.Tax_Amount)}{" "}
                  ＝{" "}
                  <span className="font-display text-lg text-[var(--brand-deep)]">
                    {formatTwd(inv.Total_Amount)}
                  </span>
                </p>
                <div className="flex flex-wrap gap-2 border-t border-[var(--border-soft)] pt-3">
                  {inv.Status === "Draft" && (
                    <>
                      <button
                        type="button"
                        className="btn-primary"
                        disabled={!isAdmin}
                        title={isAdmin ? "確認後過帳並建立應收" : "需管理者確認過帳"}
                        onClick={() => openConfirm("invoice", inv.Invoice_ID)}
                      >
                        確認過帳
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          const r = voidInvoiceDoc(inv.Invoice_ID);
                          note(Boolean(r.ok), r.message ?? "已作廢");
                        }}
                      >
                        作廢草稿
                      </button>
                    </>
                  )}
                  {inv.Status === "Posted" && (
                    <p className="text-xs text-[var(--muted)]">
                      已過帳鎖定，不可直接修改金額或來源。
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
          <h2 className="font-display text-lg text-[var(--brand-deep)]">
            應收帳款
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] text-[var(--muted)]">
                  <th className="py-2 pr-2 font-medium">AR</th>
                  <th className="py-2 pr-2 font-medium">請款</th>
                  <th className="py-2 pr-2 font-medium">客戶</th>
                  <th className="py-2 pr-2 font-medium">原額</th>
                  <th className="py-2 pr-2 font-medium">退貨調整</th>
                  <th className="py-2 pr-2 font-medium">已沖</th>
                  <th className="py-2 pr-2 font-medium">未收</th>
                  <th className="py-2 pr-2 font-medium">到期</th>
                  <th className="py-2 font-medium">狀態</th>
                </tr>
              </thead>
              <tbody>
                {filteredAr.map((ar) => {
                  const paid = arPaid(ar.AR_ID, asOf);
                  const bal = arBalance(ar.AR_ID, asOf);
                  return (
                    <tr
                      key={ar.AR_ID}
                      className="cursor-pointer border-b border-[var(--border-soft)] hover:bg-[var(--brand-soft)]/25"
                      onClick={() => {
                        setSelectedAr(ar.AR_ID);
                        setPayAmount(String(bal || ""));
                        setTab("receipt");
                      }}
                    >
                      <td className="py-2.5 pr-2 font-medium">{ar.AR_ID}</td>
                      <td className="py-2.5 pr-2">{ar.Invoice_ID}</td>
                      <td className="py-2.5 pr-2">
                        {customerName(ar.Customer_ID)}
                      </td>
                      <td className="py-2.5 pr-2">
                        {formatTwd(ar.Original_Amount)}
                      </td>
                      <td className="py-2.5 pr-2 text-[var(--muted)]">
                        {arCredited(ar.AR_ID) ? `−${formatTwd(arCredited(ar.AR_ID))}` : "—"}
                      </td>
                      <td className="py-2.5 pr-2">{formatTwd(paid)}</td>
                      <td className="py-2.5 pr-2 font-medium">
                        {formatTwd(bal)}
                      </td>
                      <td className="py-2.5 pr-2">{ar.Due_Date}</td>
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
                尚無應收。請先建立並過帳請款單。
              </p>
            )}
          </div>
        </section>
      )}

      {tab === "receipt" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              新增收款
            </h2>
            <p className="text-xs text-[var(--muted)]">
              支援部分收款；確認過帳後才銷帳。同一憑證編號不可重複。
            </p>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">應收</span>
              <select
                className="field mt-1 w-full"
                value={selectedAr ?? ""}
                onChange={(e) => {
                  const id = e.target.value || null;
                  setSelectedAr(id);
                  if (id) setPayAmount(String(arBalance(id) || ""));
                }}
              >
                <option value="">選擇…</option>
                {arItems
                  .filter((a) => a.Status !== "Void" && a.Status !== "Paid")
                  .map((a) => (
                    <option key={a.AR_ID} value={a.AR_ID}>
                      {a.AR_ID} · 未收 {formatTwd(arBalance(a.AR_ID))}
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
                  inputMode="numeric"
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
              <span className="text-[var(--muted)]">憑證編號（唯一）</span>
              <input
                className="field mt-1 w-full"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="例如 BANK-20261202-01"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">備註</span>
              <input
                className="field mt-1 w-full"
                value={evidenceNote}
                onChange={(e) => setEvidenceNote(e.target.value)}
              />
            </label>
            <button type="button" className="btn-primary" onClick={makeReceipt}>
              存成草稿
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
                            disabled={!isAdmin}
                            onClick={() => openConfirm("receipt", r.Receipt_ID)}
                          >
                            確認銷帳
                          </button>
                          <button
                            type="button"
                            className="btn-ghost text-sm"
                            onClick={() => {
                              const x = voidReceiptDoc(r.Receipt_ID);
                              note(Boolean(x.ok), x.message ?? "已作廢");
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
                  尚無收款紀錄。
                </li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === "overdue" && (
        <section className="surface-panel space-y-3 p-4 sm:p-5">
          <h2 className="font-display text-lg text-[var(--brand-deep)]">
            逾期清單
          </h2>
          <p className="text-xs text-[var(--muted)]">
            餘額 &gt; 0 且到期日早於基準日 {asOf}。收款率{" "}
            {kpi.collectionRate}% · 簡易 DSO {kpi.dso} 天。
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] text-[var(--muted)]">
                  <th className="py-2 pr-2 font-medium">AR</th>
                  <th className="py-2 pr-2 font-medium">客戶</th>
                  <th className="py-2 pr-2 font-medium">到期</th>
                  <th className="py-2 pr-2 font-medium">逾期天數</th>
                  <th className="py-2 font-medium">未收</th>
                </tr>
              </thead>
              <tbody>
                {overdueRows.map(({ ar, bal, od }) => (
                  <tr
                    key={ar.AR_ID}
                    className="border-b border-[var(--border-soft)]"
                  >
                    <td className="py-2.5 pr-2 font-medium">{ar.AR_ID}</td>
                    <td className="py-2.5 pr-2">
                      {customerName(ar.Customer_ID)}
                    </td>
                    <td className="py-2.5 pr-2">{ar.Due_Date}</td>
                    <td className="py-2.5 pr-2">
                      <Pill tone="warn">{od} 天</Pill>
                    </td>
                    <td className="py-2.5 font-medium text-[var(--danger)]">
                      {formatTwd(bal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {overdueRows.length === 0 && (
              <p className="py-6 text-sm text-[var(--muted)]">
                基準日 {asOf} 無逾期未收。
              </p>
            )}
          </div>
        </section>
      )}

      {tab === "month" && (
        <section className="surface-panel space-y-3 p-4 sm:p-5">
          <h2 className="font-display text-lg text-[var(--brand-deep)]">
            應收月報
          </h2>
          <p className="text-xs text-[var(--muted)]">
            依請款月份彙總 · 基準日 {asOf} · 收款率 {kpi.collectionRate}% · DSO{" "}
            {kpi.dso}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[11px] text-[var(--muted)]">
                  <th className="py-2 pr-2 font-medium">月份</th>
                  <th className="py-2 pr-2 font-medium">筆數</th>
                  <th className="py-2 pr-2 font-medium">請款額</th>
                  <th className="py-2 pr-2 font-medium">已收</th>
                  <th className="py-2 pr-2 font-medium">未收</th>
                  <th className="py-2 font-medium">逾期</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((row) => (
                  <tr
                    key={row.month}
                    className="border-b border-[var(--border-soft)]"
                  >
                    <td className="py-2.5 pr-2 font-medium">{row.month}</td>
                    <td className="py-2.5 pr-2">{row.invoiceCount}</td>
                    <td className="py-2.5 pr-2">{formatTwd(row.original)}</td>
                    <td className="py-2.5 pr-2">{formatTwd(row.paid)}</td>
                    <td className="py-2.5 pr-2">{formatTwd(row.balance)}</td>
                    <td
                      className={`py-2.5 ${
                        row.overdue > 0 ? "text-[var(--danger)]" : ""
                      }`}
                    >
                      {formatTwd(row.overdue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {monthly.length === 0 && (
              <p className="py-6 text-sm text-[var(--muted)]">尚無應收月報資料。</p>
            )}
          </div>
        </section>
      )}

      {tab === "shift" && (
        <section className="surface-panel space-y-4 p-4 sm:p-5">
          <div>
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              對班對帳
            </h2>
            <p className="mt-1 text-xs text-[var(--muted)]">
              比對本班收款草稿、已過帳銷帳與銀行入帳提示。銀行入帳 ≠ 已正確沖帳。
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] px-4 py-3">
              <p className="text-[11px] text-[var(--muted)]">收款草稿合計</p>
              <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">
                {formatTwd(shift.draftAmt)}
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] px-4 py-3">
              <p className="text-[11px] text-[var(--muted)]">已過帳銷帳</p>
              <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">
                {formatTwd(shift.postedAmt)}
              </p>
            </div>
            <div className="rounded-[var(--radius-sm)] border border-[var(--border)] px-4 py-3">
              <p className="text-[11px] text-[var(--muted)]">未配對差額</p>
              <p
                className={`mt-1 font-display text-xl ${
                  shift.unmatched != null && shift.unmatched !== 0
                    ? "text-[var(--danger)]"
                    : "text-[var(--brand-deep)]"
                }`}
              >
                {shift.unmatched == null ? "—" : formatTwd(shift.unmatched)}
              </p>
            </div>
          </div>
          <label className="block max-w-xs text-sm">
            <span className="text-[var(--muted)]">銀行入帳提示（人工輸入）</span>
            <input
              className="field mt-1 w-full"
              inputMode="numeric"
              placeholder="例如 3000"
              value={bankHint}
              onChange={(e) => setBankHint(e.target.value)}
            />
          </label>
          {shift.bank != null && shift.unmatched !== 0 && (
            <Notice kind="error">
              銀行提示 {formatTwd(shift.bank)} 與已銷帳{" "}
              {formatTwd(shift.postedAmt)} 不一致，請核對後再結班。
            </Notice>
          )}
          {shift.bank != null && shift.unmatched === 0 && (
            <Notice kind="info">銀行提示與已銷帳一致。</Notice>
          )}
        </section>
      )}

      {tab === "refund" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              退款申請
            </h2>
            <p className="text-xs text-[var(--muted)]">
              送出後需管理者核可。核可後之過帳／沖回引擎下一階段接上。
            </p>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">應收</span>
              <select
                className="field mt-1 w-full"
                value={refundAr}
                onChange={(e) => setRefundAr(e.target.value)}
              >
                <option value="">選擇…</option>
                {arItems
                  .filter((a) => a.Status !== "Void")
                  .map((a) => (
                    <option key={a.AR_ID} value={a.AR_ID}>
                      {a.AR_ID} · 未收 {formatTwd(arBalance(a.AR_ID))}
                    </option>
                  ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">金額</span>
              <input
                className="field mt-1 w-full"
                value={refundAmt}
                onChange={(e) => setRefundAmt(e.target.value)}
                inputMode="numeric"
              />
            </label>
            <label className="block text-sm">
              <span className="text-[var(--muted)]">原因</span>
              <input
                className="field mt-1 w-full"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </label>
            <button type="button" className="btn-primary" onClick={submitRefund}>
              送出申請
            </button>
          </section>
          <section className="surface-panel space-y-3 p-4 sm:p-5">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">
              待核可清單
            </h2>
            <ul className="space-y-2">
              {refunds.map((r) => (
                <li
                  key={r.id}
                  className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] px-3 py-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {r.id} · {r.arId} · {formatTwd(r.amount)}
                      </p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {r.reason} · {r.status}
                      </p>
                    </div>
                    {r.status === "Pending" && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="btn-primary text-sm"
                          disabled={!isAdmin}
                          onClick={() => decideRefund(r.id, true)}
                        >
                          核可
                        </button>
                        <button
                          type="button"
                          className="btn-ghost text-sm"
                          disabled={!isAdmin}
                          onClick={() => decideRefund(r.id, false)}
                        >
                          駁回
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
              {refunds.length === 0 && (
                <li className="text-sm text-[var(--muted)]">尚無退款申請。</li>
              )}
            </ul>
          </section>
        </div>
      )}

      <p className="text-center text-xs text-[var(--muted)]">
        <Link href="/shipping/" className="underline-offset-2 hover:underline">
          出貨
        </Link>
        {" · "}
        <Link href="/orders/" className="underline-offset-2 hover:underline">
          訂單
        </Link>
        {" · "}
        <Link href="/customers/" className="underline-offset-2 hover:underline">
          客戶
        </Link>
        {" · "}
        <Link href="/settings/" className="underline-offset-2 hover:underline">
          設定
        </Link>
      </p>

      {confirm && (
        <div className="dialog-backdrop no-print" role="presentation">
          <div
            className="dialog-panel max-w-md"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="post-confirm-title"
          >
            <h2
              id="post-confirm-title"
              className="font-display text-lg text-[var(--brand-deep)]"
            >
              {confirm.kind === "invoice" ? "三人確認 · 請款過帳" : "三人確認 · 收款銷帳"}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              單據 {confirm.id}。過帳前請勾選製單、核對、過帳三關。
            </p>
            <ul className="mt-4 space-y-2 text-sm">
              {(
                [
                  ["maker", "製單已完成（來源／金額／條件）"],
                  ["checker", "核對無誤（客戶／憑證／餘額）"],
                  ["poster", "過帳責任確認"],
                ] as const
              ).map(([key, label]) => (
                <li key={key}>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={confirm[key]}
                      onChange={(e) =>
                        setConfirm({ ...confirm, [key]: e.target.checked })
                      }
                    />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirm(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={
                  !confirm.maker || !confirm.checker || !confirm.poster
                }
                onClick={runConfirm}
              >
                確認過帳
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
