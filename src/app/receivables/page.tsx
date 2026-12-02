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
import { Notice, PageHeader } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";

type Tab = "invoice" | "ar" | "receipt" | "audit";

export default function ReceivablesPage() {
  const app = useApp();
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
  } = app;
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
  const [evidenceNote, setEvidenceNote] = useState("模擬匯款核對：部分收款 3000");

  const kpi = useMemo(() => financeKpi(asOf), [financeKpi, asOf]);
  const snapP002 = inventorySnap("P002");
  const snapP011 = inventorySnap("P011");
  const isAdmin = currentUser?.Role === "Admin";

  const billableShipments = useMemo(
    () =>
      shipments.filter((s) => {
        if (s.Shipment_Status !== "Posted") return false;
        const posted = invoices.some(
          (i) => i.Shipment_ID === s.Shipment_ID && i.Status === "Posted",
        );
        return !posted;
      }),
    [shipments, invoices],
  );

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
        <PageHeader title="發票／應收／收款" description="第 12 週" />
        <Notice kind="info">正在載入本機資料…</Notice>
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
    <div className="space-y-6 animate-rise" data-week12="finance" data-week12-marker="week12-invoice-ar-20261202">
      <header className="relative overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] px-5 py-6 sm:px-7">
        <div
          className="pointer-events-none absolute inset-0"
          aria-hidden
          style={{
            background:
              "radial-gradient(ellipse 65% 80% at 0% 0%, rgba(217,226,232,0.55), transparent 55%), radial-gradient(ellipse 45% 55% at 100% 10%, rgba(201,184,163,0.3), transparent 50%)",
          }}
        />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow mb-2">挪威的咖啡 · 第 12 週</p>
            <h1 className="font-display text-[1.85rem] tracking-[0.04em] text-[var(--brand-deep)] sm:text-[2.15rem]">
              模擬發票／應收／收款
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)]">
              已出貨 ≠ 已收款 · 銀行入帳 ≠ 正確沖抵 · DEMO 憑證 ≠ 統一發票 ·
              Staff 草稿／Admin 過帳
            </p>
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

      <Notice kind="info">
        O2C 六種紀錄：訂單 → 出貨 → 模擬請款 → 應收 → 收款 → 銷帳。請款／收款全程不改庫存。
        目前庫存 P002 {snapP002 ? `${snapP002.On_Hand}/${snapP002.Reserved}/${snapP002.Available}` : "—"}
        、P011 {snapP011 ? `${snapP011.On_Hand}/${snapP011.Reserved}/${snapP011.Available}` : "—"}。
      </Notice>

      {flash && <Notice kind="info">{flash}</Notice>}
      {error && <Notice kind="error">{error}</Notice>}

      <section
        className="kpi-band grid grid-cols-2 border border-[var(--border)] lg:grid-cols-4"
        aria-label="財務 KPI"
      >
        {[
          { label: "累計有效請款", value: formatTwd(kpi.postedInvoiceTotal) },
          { label: "累計有效銷帳", value: formatTwd(kpi.postedAllocationTotal) },
          { label: "期末未收", value: formatTwd(kpi.endingBalance) },
          { label: "逾期未收", value: formatTwd(kpi.overdueBalance) },
        ].map((k) => (
          <div key={k.label} className="px-4 py-3">
            <p className="text-[11px] tracking-[0.08em] text-[var(--muted)]">{k.label}</p>
            <p className="mt-1 font-display text-xl text-[var(--brand-deep)]">{k.value}</p>
          </div>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="text-[var(--muted)]">
          基準日 As_Of
          <input
            type="date"
            className="ml-2 rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-1"
            value={asOf}
            onChange={(e) => setAsOf(e.target.value)}
            data-week12="as-of"
          />
        </label>
        <span className="text-[var(--muted)]">
          角色：{currentUser.User_Name}（{currentUser.Role}）
        </span>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[var(--border)] pb-2">
        {(
          [
            ["invoice", "模擬發票／請款"],
            ["ar", "應收對帳"],
            ["receipt", "收款與銷帳"],
            ["audit", "財務稽核"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? "btn-primary" : "btn-ghost"}
            onClick={() => setTab(id)}
            data-week12={`tab-${id}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "invoice" && (
        <div className="grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <section className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">可請款出貨</h2>
            <p className="text-xs text-[var(--muted)]">
              僅已過帳且未請款的完整出貨；建議先「載入第12週範例」取得 {W12_SHIPMENT_ID}。
            </p>
            <ul className="space-y-2">
              {billableShipments.length === 0 && (
                <li className="text-sm text-[var(--muted)]">目前沒有可請款出貨。</li>
              )}
              {billableShipments.map((s) => (
                <li
                  key={s.Shipment_ID}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--border-soft)] px-3 py-2"
                >
                  <div>
                    <p className="font-medium">{s.Shipment_ID}</p>
                    <p className="text-xs text-[var(--muted)]">
                      訂單 {s.Order_ID} · 出貨日 {s.Shipment_Date} · 物流 {s.Delivery_Status}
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

            <h2 className="pt-2 font-display text-lg text-[var(--brand-deep)]">請款清單</h2>
            <ul className="space-y-2">
              {[...invoices]
                .sort((a, b) => b.Invoice_ID.localeCompare(a.Invoice_ID))
                .map((i) => (
                  <li key={i.Invoice_ID}>
                    <button
                      type="button"
                      className={`w-full rounded border px-3 py-2 text-left ${
                        selectedInvoice === i.Invoice_ID
                          ? "border-[var(--brand)] bg-[var(--brand-soft)]/40"
                          : "border-[var(--border-soft)]"
                      }`}
                      onClick={() => setSelectedInvoice(i.Invoice_ID)}
                    >
                      <span className="font-medium">{i.Invoice_ID}</span>
                      <span className="ml-2 text-xs text-[var(--muted)]">
                        {invoiceStatusLabelZh(i.Status)} · {formatTwd(i.Total_Amount)}
                      </span>
                    </button>
                  </li>
                ))}
              {invoices.length === 0 && (
                <li className="text-sm text-[var(--muted)]">尚無請款憑證。</li>
              )}
            </ul>
          </section>

          <section className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--paper)]/60 p-4">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">請款詳情</h2>
            {!inv && <p className="text-sm text-[var(--muted)]">選左側請款單查看快照。</p>}
            {inv && (
              <>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-[var(--muted)]">客戶</dt>
                    <dd>{customerName(inv.Customer_ID)}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">狀態</dt>
                    <dd>{invoiceStatusLabelZh(inv.Status)}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">來源出貨</dt>
                    <dd>{inv.Shipment_ID}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">來源訂單</dt>
                    <dd>{inv.Order_ID}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">請款日</dt>
                    <dd>{inv.Invoice_Date}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">到期日</dt>
                    <dd>{inv.Due_Date}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">付款條件快照</dt>
                    <dd>{inv.Payment_Terms_Snapshot}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--muted)]">幣別</dt>
                    <dd>{inv.Currency}</dd>
                  </div>
                </dl>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                      <th className="py-1">商品</th>
                      <th>量</th>
                      <th>單價</th>
                      <th>折%</th>
                      <th>未稅</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invLines.map((d) => (
                      <tr key={d.Line_No} className="border-b border-[var(--border-soft)]">
                        <td className="py-1">
                          {d.Product_Name_Snapshot}
                          <span className="block text-[11px] text-[var(--muted)]">
                            {d.Product_ID}
                          </span>
                        </td>
                        <td>{d.Qty}</td>
                        <td>{d.Unit_Price}</td>
                        <td>{d.Discount_Rate}</td>
                        <td>{formatTwd(d.Line_Amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-sm">
                  未稅 {formatTwd(inv.Subtotal)} + 稅 {formatTwd(inv.Tax_Amount)} ={" "}
                  <strong>{formatTwd(inv.Total_Amount)}</strong>
                </p>
                <p className="text-xs text-[var(--muted)]">
                  DEMO 模擬憑證，不可對外當統一發票。成交快照鎖定，禁止由請款頁改價。
                </p>
                <div className="flex flex-wrap gap-2">
                  {inv.Status === "Draft" && (
                    <>
                      <button
                        type="button"
                        className="btn-primary"
                        data-week12="post-invoice"
                        disabled={!isAdmin}
                        title={isAdmin ? undefined : "僅 Admin"}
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
                    </>
                  )}
                  {!isAdmin && inv.Status === "Draft" && (
                    <span className="text-xs text-[var(--muted)]">切換 Admin 後可過帳</span>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {tab === "ar" && (
        <section className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display text-lg text-[var(--brand-deep)]">應收對帳</h2>
          <p className="text-xs text-[var(--muted)]">
            Paid／Balance 由有效銷帳計算；逾期＝Balance&gt;0 且 Due_Date &lt; As_Of（到期當日不算）。
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                  <th className="py-2">AR</th>
                  <th>請款</th>
                  <th>客戶</th>
                  <th>原額</th>
                  <th>已沖</th>
                  <th>未收</th>
                  <th>到期</th>
                  <th>逾期天</th>
                  <th>狀態</th>
                </tr>
              </thead>
              <tbody>
                {arItems.map((ar) => {
                  const paid = arPaid(ar.AR_ID, asOf);
                  const bal = arBalance(ar.AR_ID, asOf);
                  const od = bal > 0 ? overdueDays(ar.Due_Date, asOf) : 0;
                  return (
                    <tr
                      key={ar.AR_ID}
                      className={`cursor-pointer border-b border-[var(--border-soft)] ${
                        selectedAr === ar.AR_ID ? "bg-[var(--brand-soft)]/35" : ""
                      }`}
                      onClick={() => setSelectedAr(ar.AR_ID)}
                      data-week12={`ar-row-${ar.AR_ID}`}
                    >
                      <td className="py-2 font-medium">{ar.AR_ID}</td>
                      <td>{ar.Invoice_ID}</td>
                      <td>{customerName(ar.Customer_ID)}</td>
                      <td>{formatTwd(ar.Original_Amount)}</td>
                      <td>{formatTwd(paid)}</td>
                      <td>{formatTwd(bal)}</td>
                      <td>{ar.Due_Date}</td>
                      <td>{od || "—"}</td>
                      <td>{arStatusLabelZh(ar.Status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {arItems.length === 0 && (
              <p className="text-sm text-[var(--muted)]">尚無應收（請先請款過帳）。</p>
            )}
          </div>
        </section>
      )}

      {tab === "receipt" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">建立收款草稿</h2>
            <p className="text-xs text-[var(--muted)]">
              明示：這不是銀行實際入帳。每張收款沖一張同客戶 TWD 應收；可分次。
            </p>
            <label className="block text-sm">
              應收 AR
              <select
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-2"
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
            <label className="block text-sm">
              金額
              <input
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-2"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                data-week12="receipt-amount"
              />
            </label>
            <label className="block text-sm">
              收款日
              <input
                type="date"
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-2"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Evidence_Ref
              <input
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-2"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                data-week12="evidence-ref"
              />
            </label>
            <label className="block text-sm">
              核對說明
              <input
                className="mt-1 w-full rounded border border-[var(--border)] bg-[var(--paper)] px-2 py-2"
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

          <section className="space-y-3 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--paper)]/60 p-4">
            <h2 className="font-display text-lg text-[var(--brand-deep)]">收款清單</h2>
            <ul className="space-y-2">
              {[...receipts]
                .sort((a, b) => b.Receipt_ID.localeCompare(a.Receipt_ID))
                .map((r) => {
                  const alloc = allocations.find((a) => a.Receipt_ID === r.Receipt_ID);
                  return (
                    <li
                      key={r.Receipt_ID}
                      className="rounded border border-[var(--border-soft)] px-3 py-2 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-medium">
                            {r.Receipt_ID} · {receiptStatusLabelZh(r.Status)}
                          </p>
                          <p className="text-xs text-[var(--muted)]">
                            {r.Receipt_Date} · {formatTwd(r.Amount)} · {r.Evidence_Ref}
                            {alloc ? ` → ${alloc.AR_ID}` : ""}
                          </p>
                        </div>
                        {r.Status === "Draft" && (
                          <div className="flex gap-2">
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
                <li className="text-sm text-[var(--muted)]">尚無收款單。</li>
              )}
            </ul>
          </section>
        </div>
      )}

      {tab === "audit" && (
        <section className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <h2 className="font-display text-lg text-[var(--brand-deep)]">Finance_Audit</h2>
          <ul className="mt-3 max-h-[420px] space-y-2 overflow-auto text-sm">
            {[...financeAudits]
              .sort((a, b) => b.At.localeCompare(a.At))
              .map((a) => (
                <li key={a.Audit_ID} className="rounded border border-[var(--border-soft)] px-3 py-2">
                  <p className="font-medium">
                    {a.Audit_ID} · {a.Doc_Type}/{a.Doc_ID} · {a.Action}
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    {a.Actor_Name}（{a.Role}）· {a.At}
                    {a.Reason ? ` · ${a.Reason}` : ""}
                  </p>
                </li>
              ))}
            {financeAudits.length === 0 && (
              <li className="text-[var(--muted)]">尚無稽核紀錄。</li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
