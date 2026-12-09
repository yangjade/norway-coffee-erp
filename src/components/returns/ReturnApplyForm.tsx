"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import {
  lineAmounts,
  RETURN_REASONS,
  returnQuota,
  sourceEligibility,
  type ReturnHandling,
  type ReturnReason,
} from "@/lib/return-rules";
import { SectionTitle } from "./ReturnUi";

export function ReturnApplyForm({
  onCreated,
  onResult,
  onSeed,
}: {
  onCreated: (returnId: string) => void;
  onResult: (ok: boolean, message: string) => void;
  onSeed: () => void;
}) {
  const app = useApp();
  const { shipments, shipmentDetails, invoices, invoiceDetails, arItems, returnBook, customerName } = app;

  const candidates = useMemo(() => {
    const posted = shipments.filter((s) => s.Shipment_Status === "Posted");
    return posted
      .map((s) => ({ s, e: sourceEligibility(s.Shipment_ID, { shipments, invoices, arItems }) }))
      .sort((a, b) => b.s.Shipment_ID.localeCompare(a.s.Shipment_ID));
  }, [shipments, invoices, arItems]);
  const eligible = candidates.filter((c) => c.e.ok);
  const blocked = candidates.filter((c) => !c.e.ok);

  const [shipmentId, setShipmentId] = useState("");
  const [qty, setQty] = useState<Record<number, string>>({});
  const [reason, setReason] = useState<ReturnReason>("寄錯品項");
  const [note, setNote] = useState("");
  const [handling, setHandling] = useState<ReturnHandling>("Return");
  const [showBlocked, setShowBlocked] = useState(false);

  const picked = eligible.find((c) => c.s.Shipment_ID === shipmentId);
  const invoice = picked?.e.invoice;
  const card = picked?.e.ar ? app.returnFinance(picked.e.ar.AR_ID) : null;
  const lines = useMemo(
    () =>
      shipmentDetails
        .filter((d) => d.Shipment_ID === shipmentId)
        .sort((a, b) => a.Line_No - b.Line_No)
        .map((d) => {
          const idet = invoiceDetails.find(
            (x) =>
              x.Invoice_ID === invoice?.Invoice_ID &&
              (x.Order_Detail_ID === d.Order_Line || x.Product_ID === d.Product_ID),
          );
          return { d, idet, quota: returnQuota(returnBook, d.Shipment_ID, d.Line_No, d.Ship_Qty) };
        }),
    [shipmentDetails, shipmentId, invoiceDetails, invoice, returnBook],
  );

  const preview = lines.reduce(
    (s, l) => {
      const n = Number.parseInt(qty[l.d.Line_No] ?? "", 10);
      if (!l.idet || !Number.isInteger(n) || n <= 0) return s;
      const a = lineAmounts(n, l.idet.Unit_Price, l.idet.Discount_Rate, invoice?.Tax_Rate ?? 0);
      return { net: s.net + a.net, tax: s.tax + a.tax, total: s.total + a.total };
    },
    { net: 0, tax: 0, total: 0 },
  );

  function submit(andSubmit: boolean) {
    if (!shipmentId) {
      onResult(false, "請先選擇原出貨。");
      return;
    }
    const r = app.dispatchReturn({
      type: "createDraft",
      shipmentId,
      reason,
      reasonNote: note,
      handling,
      submit: andSubmit,
      lines: lines.map((l) => {
        const raw = (qty[l.d.Line_No] ?? "").trim();
        return { shipmentLineNo: l.d.Line_No, qty: raw === "" ? 0 : /^\d+$/.test(raw) ? Number.parseInt(raw, 10) : -1 };
      }),
    });
    onResult(r.ok, r.message);
    if (r.returnId) {
      setQty({});
      setNote("");
      onCreated(r.returnId);
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <section className="surface-panel space-y-4 p-4 sm:p-5">
        <SectionTitle hint="只列出已過帳、已請款的原出貨；一張退貨對應一位客戶、一張出貨、一張請款。">
          1 · 選擇原出貨
        </SectionTitle>
        {eligible.length === 0 && (
          <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-4 py-6 text-center text-sm text-[var(--muted)]">
            目前沒有可退貨的已請款出貨。
            <button type="button" className="ml-1 underline" onClick={onSeed}>
              載入第13週範例
            </button>
          </div>
        )}
        <ul className="space-y-2">
          {eligible.map(({ s, e }) => {
            const c = e.ar ? app.returnFinance(e.ar.AR_ID) : null;
            return (
              <li key={s.Shipment_ID}>
                <button
                  type="button"
                  onClick={() => {
                    setShipmentId(s.Shipment_ID);
                    setQty({});
                  }}
                  className={`w-full rounded-[var(--radius-sm)] border px-3 py-2.5 text-left transition ${
                    shipmentId === s.Shipment_ID
                      ? "border-[var(--brand)]/45 bg-[var(--brand-soft)]/55"
                      : "border-[var(--border-soft)] bg-[var(--paper)]/70 hover:border-[var(--brand)]/25"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--brand-deep)]">{s.Shipment_ID}</span>
                    <span className="text-xs tabular-nums text-[var(--muted)]">{formatTwd(e.invoice?.Total_Amount ?? 0)}</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] text-[var(--muted)]">
                    {customerName(e.invoice?.Customer_ID ?? "")} · {s.Order_ID} · {e.invoice?.Invoice_ID}
                    {c ? ` · 已收 ${formatTwd(c.paid)}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {blocked.length > 0 && (
          <div className="border-t border-[var(--border-soft)] pt-3">
            <button type="button" className="text-xs text-[var(--muted)] underline" onClick={() => setShowBlocked((v) => !v)}>
              {showBlocked ? "收合" : "顯示"}不可退貨的出貨（{blocked.length}）
            </button>
            {showBlocked && (
              <ul className="mt-2 space-y-1.5">
                {blocked.map(({ s, e }) => (
                  <li key={s.Shipment_ID} className="rounded-[var(--radius-sm)] bg-[var(--linen)]/50 px-3 py-2 text-xs text-[var(--muted)]">
                    <span className="font-medium text-[var(--espresso)]">{s.Shipment_ID}</span> · {e.reason}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <section className="surface-panel space-y-4 p-4 sm:p-5">
        <SectionTitle hint="商品、成交價格與剩餘可退量自動帶出；金額以原請款快照計算，不使用目前牌價。">
          2 · 退貨明細與原因
        </SectionTitle>
        {!picked && <p className="text-sm text-[var(--muted)]">請先從左側選擇原出貨。</p>}
        {picked && (
          <>
            <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-soft)]">
              <table className="w-full min-w-[520px] text-left text-sm">
                <thead>
                  <tr className="bg-[var(--linen)]/60 text-[11px] text-[var(--muted)]">
                    <th className="px-3 py-2 font-medium">商品</th>
                    <th className="px-2 py-2 font-medium">成交價</th>
                    <th className="px-2 py-2 font-medium">原出貨</th>
                    <th className="px-2 py-2 font-medium">剩餘可退</th>
                    <th className="px-3 py-2 font-medium">退貨量</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map(({ d, idet, quota }) => (
                    <tr key={d.Line_No} className="border-t border-[var(--border-soft)]">
                      <td className="px-3 py-2">
                        <span className="font-medium text-[var(--brand-deep)]">{d.Product_Name_Snapshot}</span>
                        <span className="block text-[11px] text-[var(--muted)]">{d.Product_ID}</span>
                      </td>
                      <td className="px-2 py-2 tabular-nums">
                        {idet ? formatTwd(idet.Unit_Price) : "—"}
                        {idet && idet.Discount_Rate > 0 && (
                          <span className="block text-[11px] text-[var(--muted)]">折扣 {idet.Discount_Rate}%</span>
                        )}
                      </td>
                      <td className="px-2 py-2 tabular-nums">{d.Ship_Qty}</td>
                      <td className="px-2 py-2 tabular-nums" title={`已完成 ${quota.completed}／其他占用 ${quota.occupied}`}>
                        {quota.available}
                        {(quota.completed > 0 || quota.occupied > 0) && (
                          <span className="block text-[11px] text-[var(--muted)]">
                            已退 {quota.completed}・占用 {quota.occupied}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          className="field w-20 py-1 text-center"
                          inputMode="numeric"
                          placeholder="0"
                          aria-label={`${d.Product_Name_Snapshot} 退貨量`}
                          value={qty[d.Line_No] ?? ""}
                          onChange={(e) => setQty({ ...qty, [d.Line_No]: e.target.value })}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="text-[11px] text-[var(--muted)]">退貨原因</span>
                <select className="field mt-1 w-full" value={reason} onChange={(e) => setReason(e.target.value as ReturnReason)}>
                  {RETURN_REASONS.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="text-[11px] text-[var(--muted)]">處理方式</span>
                <select className="field mt-1 w-full" value={handling} onChange={(e) => setHandling(e.target.value as ReturnHandling)}>
                  <option value="Return">退貨（減少應收／退款）</option>
                  <option value="Exchange">換貨（退貨後另建新訂單）</option>
                </select>
              </label>
              <label className="text-sm sm:col-span-2">
                <span className="text-[11px] text-[var(--muted)]">說明</span>
                <input
                  className="field mt-1 w-full"
                  placeholder="例如：客戶訂淺焙，收到日曬耶加雪菲 2 包"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-sm)] bg-[var(--paper)] px-3 py-2.5 text-sm">
              <span className="text-[var(--muted)]">
                試算 未稅 {formatTwd(preview.net)}＋稅 {formatTwd(preview.tax)}＝
                <span className="font-display text-base text-[var(--brand-deep)]"> {formatTwd(preview.total)}</span>
              </span>
              {card && (
                <span className="text-xs text-[var(--muted)]">
                  原請款 {formatTwd(card.original)} · 已收 {formatTwd(card.paid)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={() => submit(false)}>
                存為草稿
              </button>
              <button type="button" className="btn-primary" onClick={() => submit(true)}>
                建立並送審
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
