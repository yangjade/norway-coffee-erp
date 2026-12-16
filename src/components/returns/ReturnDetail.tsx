"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import {
  approvalLabelZh,
  closeCheck,
  DISPOSITION_DECISIONS,
  financeLabelZh,
  inspectionLabelZh,
  inspectionOf,
  LOGISTICS_METHODS,
  logisticsLabelZh,
  returnDetailsOf,
  returnQuota,
  returnStage,
  returnTotals,
  type DispositionDecision,
  type LogisticsMethod,
  type ReturnCommand,
} from "@/lib/return-rules";
import { MoneyRow, Pill, SectionTitle, StageStepper, stageTone, stepState } from "./ReturnUi";

type InspRow = { received: string; passed: string; pending: string; note: string };

export function ReturnDetail({
  returnId,
  onResult,
}: {
  returnId: string;
  onResult: (ok: boolean, message: string) => void;
}) {
  const app = useApp();
  const { returnBook: book, currentUser, customerName, users } = app;
  const h = book.headers.find((x) => x.Return_ID === returnId);
  const isAdmin = currentUser.Role === "Admin";
  const lines = useMemo(() => returnDetailsOf(book, returnId), [book, returnId]);
  const ins = useMemo(() => inspectionOf(book, returnId), [book, returnId]);
  const logistics = book.logistics.find((l) => l.Return_ID === returnId);
  const credit = book.credits.find((c) => c.Return_ID === returnId);
  const refunds = book.refunds.filter((r) => r.Return_ID === returnId);
  const dispositions = book.dispositions.filter((d) => d.Return_ID === returnId);
  const audits = book.audits
    .filter((a) => a.Return_ID === returnId)
    .sort((a, b) => a.At.localeCompare(b.At));

  const [draftQty, setDraftQty] = useState<Record<number, string>>({});
  const [approveQty, setApproveQty] = useState<Record<number, string>>({});
  const [rejectReason, setRejectReason] = useState("");
  const [method, setMethod] = useState<LogisticsMethod>("物流取回");
  const [carrier, setCarrier] = useState("北歐快遞");
  const [tracking, setTracking] = useState("");
  const [pod, setPod] = useState("");
  const [insp, setInsp] = useState<Record<number, InspRow>>({});
  const [decision, setDecision] = useState<DispositionDecision>("退回供應商");
  const [dispNote, setDispNote] = useState("");
  const [refundAmt, setRefundAmt] = useState("");
  const [refundRef, setRefundRef] = useState("");

  useEffect(() => {
    setDraftQty(Object.fromEntries(lines.map((d) => [d.Shipment_Line_No, String(d.Request_Qty)])));
    setApproveQty(Object.fromEntries(lines.map((d) => [d.Line_No, String(d.Request_Qty)])));
    setInsp(
      Object.fromEntries(
        lines.map((d) => {
          const i = ins.find((x) => x.Line_No === d.Line_No);
          return [
            d.Line_No,
            {
              received: String(i?.Received_Qty ?? d.Approved_Qty),
              passed: String(i?.Passed_Qty ?? d.Approved_Qty),
              pending: String(i?.Pending_Qty ?? 0),
              note: i?.Result_Note ?? "",
            },
          ];
        }),
      ),
    );
    setTracking("");
    setRefundAmt("");
    setRefundRef("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returnId, book.headers.find((x) => x.Return_ID === returnId)?.Approval_Status, ins.length]);

  if (!h) {
    return (
      <section className="surface-panel p-5 text-sm text-[var(--muted)]">
        找不到這張退貨單，可能已重設示範資料。
      </section>
    );
  }

  const finWorld = { book, arItems: app.arItems, receipts: app.receipts, allocations: app.allocations };
  const card = app.returnFinance(h.AR_ID);
  const stage = returnStage(h, finWorld);
  const totals = returnTotals(book, returnId);
  const close = closeCheck(h, finWorld);
  const owner = h.Created_By === currentUser.User_ID;
  const userName = (id?: string) => users.find((u) => u.User_ID === id)?.User_Name ?? id ?? "—";
  const passedTotal = ins.reduce((s, i) => s + i.Passed_Qty, 0);
  const pendingTotal = ins.reduce((s, i) => s + i.Pending_Qty, 0);

  function run(cmd: ReturnCommand) {
    const r = app.dispatchReturn(cmd);
    onResult(r.ok, r.message);
    return r;
  }

  const toInt = (s: string) => (/^\d+$/.test(s.trim()) ? Number.parseInt(s, 10) : NaN);

  function saveInspection() {
    run({
      type: "saveInspection",
      returnId,
      lines: lines.map((d) => {
        const r = insp[d.Line_No];
        return {
          lineNo: d.Line_No,
          received: toInt(r?.received ?? ""),
          passed: toInt(r?.passed ?? ""),
          pending: toInt(r?.pending ?? ""),
          note: r?.note,
        };
      }),
    });
  }

  const adminOnly = (
    <p className="text-xs text-[var(--muted)]">此步驟需由管理者執行；員工可查看但不能過帳。</p>
  );

  return (
    <section className="surface-panel space-y-5 p-4 sm:p-5" data-return-id={h.Return_ID}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-xl text-[var(--brand-deep)]">{h.Return_ID}</h2>
            <Pill tone={stageTone(stage)}>{stage}</Pill>
            {h.Handling === "Exchange" && <Pill tone="move">換貨</Pill>}
          </div>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {customerName(h.Customer_ID)} · {h.Reason}
            {h.Reason_Note ? `：${h.Reason_Note}` : ""}
          </p>
        </div>
        <div className="text-right text-xs text-[var(--muted)]">
          <p>申請日 {h.Apply_Date}</p>
          <p>建立 {userName(h.Created_By)}</p>
        </div>
      </div>

      <StageStepper states={stepState(h, card.pendingRefund)} />

      <dl className="grid grid-cols-2 gap-3 rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--paper)]/70 p-3 text-sm sm:grid-cols-4">
        {[
          ["原訂單", h.Order_ID, "/orders/"],
          ["原出貨", h.Shipment_ID, "/shipping/"],
          ["原請款", h.Invoice_ID, "/receivables/"],
          ["應收", h.AR_ID, "/receivables/"],
        ].map(([k, v, href]) => (
          <div key={k}>
            <dt className="text-[11px] text-[var(--muted)]">{k}</dt>
            <dd>
              <Link href={href} className="font-medium text-[var(--brand-deep)] underline-offset-2 hover:underline">
                {v}
              </Link>
            </dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2 text-[11px]">
        <Pill tone={h.Approval_Status === "Approved" ? "ok" : h.Approval_Status === "Draft" ? "draft" : h.Approval_Status === "Submitted" ? "wait" : "void"}>
          審核 · {approvalLabelZh(h.Approval_Status)}
        </Pill>
        <Pill tone={h.Logistics_Status === "Received" ? "ok" : h.Logistics_Status === "InTransit" ? "move" : "void"}>
          物流 · {logisticsLabelZh(h.Logistics_Status)}
        </Pill>
        <Pill tone={h.Inspection_Status === "Confirmed" ? "ok" : h.Inspection_Status === "Variance" ? "warn" : "void"}>
          檢驗 · {inspectionLabelZh(h.Inspection_Status)}
        </Pill>
        <Pill tone={h.Stock_Status === "Posted" ? "ok" : "void"}>
          入庫 · {h.Stock_Status === "Posted" ? "已入庫" : h.Stock_Status === "NotRequired" ? "無合格品" : "未入庫"}
        </Pill>
        {h.Disposition_Status !== "None" && (
          <Pill tone={h.Disposition_Status === "Pending" ? "wait" : "ok"}>
            隔離 · {h.Disposition_Status === "Pending" ? "待處置" : "已核准處理"}
          </Pill>
        )}
        <Pill tone={h.Finance_Status === "Posted" ? "ok" : "void"}>
          財務 · {financeLabelZh(h.Finance_Status)}
        </Pill>
      </div>

      <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-soft)]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="bg-[var(--linen)]/60 text-[11px] text-[var(--muted)]">
              <th className="px-3 py-2 font-medium">商品</th>
              <th className="px-2 py-2 font-medium">原出貨</th>
              <th className="px-2 py-2 font-medium">可申請</th>
              <th className="px-2 py-2 font-medium">申請</th>
              <th className="px-2 py-2 font-medium">核准</th>
              <th className="px-2 py-2 font-medium">成交價</th>
              <th className="px-2 py-2 font-medium">未稅</th>
              <th className="px-2 py-2 font-medium">稅額</th>
              <th className="px-3 py-2 font-medium">含稅</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((d) => {
              const q = returnQuota(book, d.Shipment_ID, d.Shipment_Line_No, d.Shipped_Qty, h.Return_ID);
              return (
                <tr key={d.Line_No} className="border-t border-[var(--border-soft)]">
                  <td className="px-3 py-2">
                    <span className="font-medium text-[var(--brand-deep)]">{d.Product_Name_Snapshot}</span>
                    <span className="block text-[11px] text-[var(--muted)]">{d.Product_ID}</span>
                  </td>
                  <td className="px-2 py-2 tabular-nums">{d.Shipped_Qty}</td>
                  <td className="px-2 py-2 tabular-nums" title={`已完成 ${q.completed}／其他占用 ${q.occupied}`}>
                    {q.available}
                  </td>
                  <td className="px-2 py-2 tabular-nums">{d.Request_Qty} {d.Unit_Snapshot}</td>
                  <td className="px-2 py-2 tabular-nums">{h.Approval_Status === "Approved" ? d.Approved_Qty : "—"}</td>
                  <td className="px-2 py-2 tabular-nums">
                    {formatTwd(d.Unit_Price_Snapshot)}
                    {d.Discount_Rate_Snapshot > 0 && (
                      <span className="block text-[11px] text-[var(--muted)]">折扣 {d.Discount_Rate_Snapshot}%</span>
                    )}
                  </td>
                  <td className="px-2 py-2 tabular-nums">{formatTwd(d.Approved_Net)}</td>
                  <td className="px-2 py-2 tabular-nums">{formatTwd(d.Approved_Tax)}</td>
                  <td className="px-3 py-2 font-medium tabular-nums">{formatTwd(d.Approved_Total)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-[var(--border)] bg-[var(--paper)] text-sm">
              <td className="px-3 py-2 text-[var(--muted)]" colSpan={6}>
                {h.Approval_Status === "Approved" ? "核准退貨額" : "申請試算（核准後以核准量重算）"} · 以原請款單價、折扣與稅率快照計算
              </td>
              <td className="px-2 py-2 tabular-nums">{formatTwd(totals.net)}</td>
              <td className="px-2 py-2 tabular-nums">{formatTwd(totals.tax)}</td>
              <td className="px-3 py-2 font-display text-base tabular-nums text-[var(--brand-deep)]">{formatTwd(totals.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {h.Handling === "Exchange" && (
        <div className="rounded-[var(--radius-sm)] border border-[var(--warn-border)] bg-[var(--warn-bg)] px-3 py-2.5 text-sm text-[var(--espresso)]">
          換貨以兩段交易處理：本單先完成原商品退貨與財務調整，再另建新訂單走保留、出貨與請款。新商品價格、補差額與運費尚待確認，系統不會自動抵扣或湊成零元。
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          {/* 下一步 */}
          <div className="rounded-[var(--radius-sm)] border border-[var(--brand)]/25 bg-[var(--brand-soft)]/35 p-4">
            <SectionTitle hint={`目前身分：${currentUser.User_Name}（${isAdmin ? "管理者" : "員工"}）`}>下一步</SectionTitle>

            {h.Approval_Status === "Draft" && (
              <div className="space-y-3">
                {!isAdmin && !owner ? (
                  <p className="text-sm text-[var(--muted)]">只有建立者或管理者可以修改、送審這張草稿。</p>
                ) : (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {lines.map((d) => (
                        <label key={d.Line_No} className="text-sm">
                          <span className="text-[11px] text-[var(--muted)]">{d.Product_Name_Snapshot} 申請量</span>
                          <input
                            className="field mt-1 w-full"
                            inputMode="numeric"
                            value={draftQty[d.Shipment_Line_No] ?? ""}
                            onChange={(e) => setDraftQty({ ...draftQty, [d.Shipment_Line_No]: e.target.value })}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn-ghost text-sm"
                        onClick={() =>
                          run({
                            type: "updateDraft",
                            returnId,
                            lines: lines.map((d) => ({
                              shipmentLineNo: d.Shipment_Line_No,
                              qty: toInt(draftQty[d.Shipment_Line_No] ?? ""),
                            })),
                          })
                        }
                      >
                        儲存草稿
                      </button>
                      <button type="button" className="btn-primary text-sm" onClick={() => run({ type: "submit", returnId })}>
                        送出審核
                      </button>
                      <button type="button" className="btn-ghost text-sm" onClick={() => run({ type: "cancel", returnId })}>
                        取消申請
                      </button>
                    </div>
                    <p className="text-xs text-[var(--muted)]">草稿不占用可退額度；送審時重新檢核並占用。</p>
                  </>
                )}
              </div>
            )}

            {h.Approval_Status === "Submitted" && (
              <div className="space-y-3">
                {isAdmin ? (
                  <>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {lines.map((d) => (
                        <label key={d.Line_No} className="text-sm">
                          <span className="text-[11px] text-[var(--muted)]">
                            {d.Product_Name_Snapshot} 核准量（申請 {d.Request_Qty}）
                          </span>
                          <input
                            className="field mt-1 w-full"
                            inputMode="numeric"
                            value={approveQty[d.Line_No] ?? ""}
                            onChange={(e) => setApproveQty({ ...approveQty, [d.Line_No]: e.target.value })}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-end gap-2">
                      <button
                        type="button"
                        className="btn-primary text-sm"
                        onClick={() =>
                          run({
                            type: "approve",
                            returnId,
                            approvedQty: Object.fromEntries(
                              lines.map((d) => [d.Line_No, toInt(approveQty[d.Line_No] ?? "")]),
                            ),
                          })
                        }
                      >
                        核准退貨
                      </button>
                      <input
                        className="field min-w-[10rem] flex-1 text-sm"
                        placeholder="駁回原因"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-ghost text-sm"
                        onClick={() => run({ type: "reject", returnId, reason: rejectReason })}
                      >
                        駁回
                      </button>
                    </div>
                    <p className="text-xs text-[var(--muted)]">核准不會增加現有量或可用量；貨品要等簽收、檢驗後才可能入庫。</p>
                  </>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-[var(--brand-deep)]">已送審，等待管理者核准。額度已占用。</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" className="btn-ghost text-sm opacity-50" disabled title="需管理者權限">
                        核准（需管理者）
                      </button>
                      {owner && (
                        <button type="button" className="btn-ghost text-sm" onClick={() => run({ type: "cancel", returnId })}>
                          撤回申請
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {(h.Approval_Status === "Rejected" || h.Approval_Status === "Cancelled") && (
              <p className="text-sm text-[var(--muted)]">
                {h.Approval_Status === "Rejected" ? `已駁回：${h.Reject_Reason ?? ""}` : "申請已取消"}。占用額度已釋放，原出貨與請款未被改寫。
              </p>
            )}

            {h.Approval_Status === "Approved" && h.Logistics_Status === "NotStarted" && (
              <div className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="text-sm">
                    <span className="text-[11px] text-[var(--muted)]">退回方式</span>
                    <select className="field mt-1 w-full" value={method} onChange={(e) => setMethod(e.target.value as LogisticsMethod)}>
                      {LOGISTICS_METHODS.map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm">
                    <span className="text-[11px] text-[var(--muted)]">承運商</span>
                    <input className="field mt-1 w-full" value={carrier} onChange={(e) => setCarrier(e.target.value)} />
                  </label>
                  <label className="text-sm">
                    <span className="text-[11px] text-[var(--muted)]">追蹤碼</span>
                    <input
                      className="field mt-1 w-full"
                      placeholder={`NX-RT-${h.Return_ID.slice(-3)}`}
                      value={tracking}
                      onChange={(e) => setTracking(e.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="btn-primary text-sm"
                  onClick={() =>
                    run({
                      type: "dispatch",
                      returnId,
                      method,
                      carrier,
                      trackingNo: tracking || `NX-RT-${h.Return_ID.slice(-3)}`,
                    })
                  }
                >
                  登錄退回物流
                </button>
              </div>
            )}

            {h.Logistics_Status === "InTransit" && (
              <div className="space-y-3">
                <p className="text-sm text-[var(--brand-deep)]">
                  {logistics?.Method} · {logistics?.Carrier} · {logistics?.Tracking_No} 運送中
                </p>
                <div className="flex flex-wrap items-end gap-2">
                  <input
                    className="field min-w-[10rem] flex-1 text-sm"
                    placeholder="簽收證據編號（選填）"
                    value={pod}
                    onChange={(e) => setPod(e.target.value)}
                  />
                  <button type="button" className="btn-primary text-sm" onClick={() => run({ type: "receive", returnId, evidenceRef: pod })}>
                    簽收到倉
                  </button>
                </div>
                <p className="text-xs text-[var(--muted)]">簽收後商品進入待驗區，尚未計入可售庫存。</p>
              </div>
            )}

            {h.Logistics_Status === "Received" && h.Inspection_Status !== "Confirmed" && (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="text-[11px] text-[var(--muted)]">
                        <th className="py-1 text-left font-medium">商品</th>
                        <th className="py-1 font-medium">核准</th>
                        <th className="py-1 font-medium">實收</th>
                        <th className="py-1 font-medium">合格</th>
                        <th className="py-1 font-medium">待處置</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((d) => {
                        const r = insp[d.Line_No] ?? { received: "", passed: "", pending: "", note: "" };
                        const rec = toInt(r.received);
                        const sumBad = toInt(r.passed) + toInt(r.pending) !== rec;
                        const diff = rec !== d.Approved_Qty;
                        const set = (k: keyof InspRow, v: string) => setInsp({ ...insp, [d.Line_No]: { ...r, [k]: v } });
                        return (
                          <tr key={d.Line_No} className="border-t border-[var(--border-soft)] align-top">
                            <td className="py-2 pr-2">
                              {d.Product_Name_Snapshot}
                              <input
                                className="field mt-1 w-full py-1 text-xs"
                                placeholder="檢驗備註"
                                value={r.note}
                                onChange={(e) => set("note", e.target.value)}
                              />
                              {(sumBad || diff) && (
                                <p className="mt-1 text-[11px] text-[var(--danger)]">
                                  {sumBad ? "合格＋待處置須等於實收。" : ""}
                                  {diff ? ` 實收與核准差 ${rec - d.Approved_Qty}，將列差異待處理。` : ""}
                                </p>
                              )}
                            </td>
                            <td className="py-2 text-center tabular-nums">{d.Approved_Qty}</td>
                            {(["received", "passed", "pending"] as const).map((k) => (
                              <td key={k} className="px-1 py-2">
                                <input
                                  className="field w-16 py-1 text-center"
                                  inputMode="numeric"
                                  aria-label={`${d.Product_Name_Snapshot} ${k}`}
                                  value={r[k]}
                                  onChange={(e) => set(k, e.target.value)}
                                />
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost text-sm" onClick={saveInspection}>
                    儲存檢驗
                  </button>
                  <button type="button" className="btn-primary text-sm" onClick={() => run({ type: "confirmInspection", returnId })}>
                    確認檢驗
                  </button>
                </div>
                {h.Inspection_Status === "Variance" && (
                  <p className="text-xs text-[var(--danger)]">實收與核准不同：已列差異待處理，禁止直接完成過帳。請重新點收後再儲存。</p>
                )}
                {!isAdmin && adminOnly}
              </div>
            )}

            {h.Inspection_Status === "Confirmed" && !h.Closed && (
              <div className="space-y-3">
                {h.Stock_Status === "NotPosted" && (
                  <div className="space-y-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      {lines.map((d) => {
                        const snap = app.inventorySnap(d.Product_ID);
                        const i = ins.find((x) => x.Line_No === d.Line_No);
                        if (!snap || !i || i.Passed_Qty === 0) return null;
                        return (
                          <div key={d.Line_No} className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-2 text-xs">
                            <p className="font-medium text-[var(--brand-deep)]">{d.Product_Name_Snapshot}</p>
                            <p className="mt-1 tabular-nums text-[var(--muted)]">
                              現有／保留／可用 {snap.On_Hand}/{snap.Reserved}/{snap.Available} →{" "}
                              <span className="text-[var(--brand-deep)]">
                                {snap.On_Hand + i.Passed_Qty}/{snap.Reserved}/{snap.Available + i.Passed_Qty}
                              </span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                    <button type="button" className="btn-primary text-sm" onClick={() => run({ type: "postStock", returnId })}>
                      合格品入可售庫存（{passedTotal}）
                    </button>
                  </div>
                )}

                {h.Disposition_Status === "Pending" && (
                  <div className="space-y-2 rounded-[var(--radius-sm)] border border-[var(--warn-border)] bg-[var(--warn-bg)] p-3">
                    <p className="text-sm text-[var(--espresso)]">
                      待處置 {pendingTotal} 件在隔離區，不計入可售現有量、保留量或可用量。
                    </p>
                    <div className="flex flex-wrap items-end gap-2">
                      <select className="field text-sm" value={decision} onChange={(e) => setDecision(e.target.value as DispositionDecision)}>
                        {DISPOSITION_DECISIONS.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                      <input
                        className="field min-w-[8rem] flex-1 text-sm"
                        placeholder="處理說明"
                        value={dispNote}
                        onChange={(e) => setDispNote(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-ghost text-sm"
                        onClick={() => run({ type: "decideDisposition", returnId, decision, note: dispNote })}
                      >
                        核准處理結果
                      </button>
                    </div>
                  </div>
                )}

                {h.Finance_Status === "NotPosted" && (
                  <div className="space-y-2">
                    <p className="text-sm text-[var(--brand-deep)]">
                      模擬調整 {formatTwd(totals.total)}（未稅 {formatTwd(totals.net)}＋稅 {formatTwd(totals.tax)}）→ 調整後應收{" "}
                      {formatTwd(card.adjusted - totals.total)}
                    </p>
                    <button type="button" className="btn-primary text-sm" onClick={() => run({ type: "postCredit", returnId })}>
                      過帳財務調整
                    </button>
                  </div>
                )}

                {h.Finance_Status === "Posted" && card.pendingRefund > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-[var(--brand-deep)]">待退款 {formatTwd(card.pendingRefund)}，可分次退款。</p>
                    <div className="flex flex-wrap items-end gap-2">
                      <input
                        className="field w-28 text-sm"
                        inputMode="numeric"
                        placeholder="金額"
                        value={refundAmt}
                        onChange={(e) => setRefundAmt(e.target.value)}
                      />
                      <input
                        className="field min-w-[8rem] flex-1 text-sm"
                        placeholder="匯款證據編號"
                        value={refundRef}
                        onChange={(e) => setRefundRef(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-primary text-sm"
                        onClick={() => {
                          const r = run({
                            type: "refund",
                            returnId,
                            amount: refundAmt,
                            evidenceRef: refundRef || `DEMO-RFD-${Date.now().toString().slice(-6)}`,
                          });
                          if (r.ok) setRefundAmt("");
                        }}
                      >
                        確認模擬退款
                      </button>
                    </div>
                  </div>
                )}

                {!isAdmin && adminOnly}

                <div className="border-t border-[var(--border-soft)] pt-3">
                  <button
                    type="button"
                    className={close.ok ? "btn-primary text-sm" : "btn-ghost text-sm"}
                    onClick={() => run({ type: "close", returnId })}
                  >
                    結案
                  </button>
                  {!close.ok && (
                    <p className="mt-1.5 text-xs text-[var(--muted)]">未結案：{close.blockers.join("、")}</p>
                  )}
                </div>
              </div>
            )}

            {h.Closed && (
              <p className="text-sm text-[var(--brand)]">
                已於 {h.Closed_At?.slice(0, 10)} 由 {userName(h.Closed_By)} 結案。已過帳紀錄不可修改或刪除。
              </p>
            )}
          </div>

          {(logistics || ins.length > 0 || dispositions.length > 0) && (
            <div className="grid gap-3 sm:grid-cols-2">
              {logistics && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--surface)] p-3 text-sm">
                  <p className="text-[11px] text-[var(--muted)]">退回物流 {logistics.Return_Logistics_ID}</p>
                  <p className="mt-1 font-medium text-[var(--brand-deep)]">
                    {logistics.Method} · {logistics.Carrier}
                  </p>
                  <p className="text-xs text-[var(--muted)]">追蹤碼 {logistics.Tracking_No}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {logistics.Received_Date
                      ? `${logistics.Received_Date} 到倉 · ${logistics.Evidence_Ref}`
                      : "尚未簽收"}
                  </p>
                </div>
              )}
              {ins.length > 0 && (
                <div className="rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--surface)] p-3 text-sm">
                  <p className="text-[11px] text-[var(--muted)]">收貨檢驗 · {inspectionLabelZh(h.Inspection_Status)}</p>
                  {ins.map((i) => (
                    <p key={i.Line_No} className="mt-1 tabular-nums text-[var(--brand-deep)]">
                      實收 {i.Received_Qty} · 合格 {i.Passed_Qty} · 待處置 {i.Pending_Qty}
                      {i.Stock_Move_ID && <span className="block text-[11px] text-[var(--muted)]">入庫異動 {i.Stock_Move_ID}</span>}
                    </p>
                  ))}
                  {dispositions.map((d) => (
                    <p key={d.Disposition_ID} className="mt-1 text-xs text-[var(--muted)]">
                      隔離品 {d.Qty} → {d.Decision}
                      {d.Note ? `（${d.Note}）` : ""}
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <SectionTitle hint={`${h.Invoice_ID} · ${h.AR_ID}`}>財務卡片</SectionTitle>
            <dl className="divide-y divide-[var(--border-soft)]">
              <MoneyRow label="原請款" value={card.original} />
              <MoneyRow label="有效已收款" value={card.paid} hint="不因退款倒改" />
              <MoneyRow label="累計退貨調整" value={card.credited} />
              <MoneyRow label="調整後應收" value={card.adjusted} strong />
              <MoneyRow label="待收" value={card.outstanding} strong tone={card.outstanding > 0 ? "brand" : undefined} />
              <MoneyRow label="應退總額" value={card.refundable} />
              <MoneyRow label="已退款" value={card.refunded} />
              <MoneyRow label="待退款" value={card.pendingRefund} strong tone={card.pendingRefund > 0 ? "danger" : undefined} />
            </dl>
            {credit && (
              <p className="mt-2 text-[11px] text-[var(--muted)]">
                調整單 {credit.Credit_ID} · {credit.Posted_At.slice(0, 10)} · {userName(credit.Posted_By)}
              </p>
            )}
            {refunds.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs">
                {refunds.map((r) => (
                  <li key={r.Refund_ID} className="flex justify-between gap-2 text-[var(--muted)]">
                    <span>
                      {r.Refund_ID} · {r.Method} · {r.Evidence_Ref}
                    </span>
                    <span className="tabular-nums text-[var(--brand-deep)]">{formatTwd(r.Amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] p-4">
            <SectionTitle>紀錄時間軸</SectionTitle>
            <ol className="relative space-y-3 border-l border-[var(--border)] pl-4">
              {audits.map((a) => (
                <li key={a.Audit_ID} className="text-sm">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full bg-[var(--brand-mid)]" />
                  <p className="text-[var(--brand-deep)]">{a.Action}</p>
                  <p className="text-[11px] text-[var(--muted)]">
                    {a.At.replace("T", " ").slice(0, 16)} · {a.Actor_Name}（{a.Role === "Admin" ? "管理者" : "員工"}）
                    {a.Reason ? ` · ${a.Reason}` : ""}
                  </p>
                </li>
              ))}
              {audits.length === 0 && <li className="text-sm text-[var(--muted)]">尚無紀錄</li>}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
