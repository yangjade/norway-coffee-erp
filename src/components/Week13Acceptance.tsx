"use client";

import { useState } from "react";
import { useApp } from "@/lib/app-context";
import { returnQuota, type ReturnBook, type ReturnCommand } from "@/lib/return-rules";
import type { Invoice, Receipt, Shipment, StockMove } from "@/lib/types";
import { W13_BY_KEY } from "@/lib/week13-returns-seed";
import { W12_READY_SHIP } from "@/lib/week12-finance-seed";

type Row = { id: string; label: string; result: string; pass: boolean };

/** 第 13 週驗收 T01–T12：退貨與逆物流 */
export function Week13Acceptance() {
  const app = useApp();
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  function runAll() {
    setBusy(true);
    const out: Row[] = [];
    const add = (id: string, label: string, pass: boolean, detail: string) =>
      out.push({ id, label, pass, result: `${pass ? "通過" : "失敗"} · ${detail}` });
    const asStaff = () => app.switchUser("U002");
    const asAdmin = () => app.switchUser("U001");
    const run = (c: ReturnCommand) => app.dispatchReturn(c);
    const snap = () => {
      const s = app.inventorySnap("P002");
      return s ? `${s.On_Hand}/${s.Reserved}/${s.Available}` : "—";
    };
    const fresh = () => JSON.parse(app.exportDemoJson()) as {
      returnBook: ReturnBook;
      shipments: Shipment[];
      invoices: Invoice[];
      receipts: Receipt[];
      stockMoves: StockMove[];
    };
    const A = W13_BY_KEY.A;
    const B = W13_BY_KEY.B;
    const C = W13_BY_KEY.C;
    const Q = W13_BY_KEY.Q;

    try {
      app.prepareWeek13Lab();
      asStaff();

      // T01 未請款／未過帳出貨
      const r01a = run({ type: "createDraft", shipmentId: W12_READY_SHIP, reason: "其他", lines: [{ shipmentLineNo: 1, qty: 1 }] });
      const unposted = fresh().shipments.find((s) => s.Shipment_Status !== "Posted");
      const r01b = unposted
        ? run({ type: "createDraft", shipmentId: unposted.Shipment_ID, reason: "其他", lines: [{ shipmentLineNo: 1, qty: 1 }] })
        : { ok: false, message: "（無未過帳出貨可測）" };
      add("T01", "未出貨或未請款來源禁止退貨", !r01a.ok && !r01b.ok, `${r01a.message}／${r01b.message}`);

      // T02 可申請量 15−2−3＝10；送審 11 失敗
      const before = returnQuota(fresh().returnBook, Q.shipmentId, 1, 15);
      const r02 = run({ type: "createDraft", shipmentId: Q.shipmentId, reason: "其他", lines: [{ shipmentLineNo: 1, qty: 11 }], submit: true });
      const book02 = r02.book ?? fresh().returnBook;
      const after = returnQuota(book02, Q.shipmentId, 1, 15);
      add(
        "T02",
        "超量送審被拒且不新增占用",
        !r02.ok && before.available === 10 && after.occupied === before.occupied,
        `可申請 ${before.available}（已完成 ${before.completed}、占用 ${before.occupied}）→ 送審後占用 ${after.occupied}`,
      );

      // T03 核准未到倉，庫存不變
      const s0 = snap();
      const c1 = run({ type: "createDraft", shipmentId: C.shipmentId, reason: "寄錯品項", lines: [{ shipmentLineNo: 1, qty: 2 }], submit: true });
      const cid = c1.returnId ?? "";
      asAdmin();
      const c2 = run({ type: "approve", returnId: cid });
      add("T03", "核准兩包但未到倉：庫存不變", c1.ok && c2.ok && snap() === s0 && s0 === "11/0/11", `${cid} 核准後 ${snap()}`);

      // T04 實收差異／合格＋待處置≠實收
      run({ type: "dispatch", returnId: cid, method: "物流取回", carrier: "北歐快遞", trackingNo: "NX-RT-T04" });
      run({ type: "receive", returnId: cid });
      const v1 = run({ type: "saveInspection", returnId: cid, lines: [{ lineNo: 1, received: 1, passed: 1, pending: 0 }] });
      const v1c = run({ type: "confirmInspection", returnId: cid });
      const v2 = run({ type: "saveInspection", returnId: cid, lines: [{ lineNo: 1, received: 2, passed: 1, pending: 2 }] });
      add("T04", "實收差異或數量不平：禁止過帳", v1.ok && !v1c.ok && !v2.ok, `${v1c.message}／${v2.message}`);

      // T05 合格 1 入庫、待處置 1 隔離
      run({ type: "saveInspection", returnId: cid, lines: [{ lineNo: 1, received: 2, passed: 1, pending: 1, note: "一包外袋破損" }] });
      const cf = run({ type: "confirmInspection", returnId: cid });
      const st = run({ type: "postStock", returnId: cid });
      const s5 = snap();
      const hold = (st.book ?? fresh().returnBook).inspections.filter((i) => i.Return_ID === cid).reduce((s, i) => s + i.Pending_Qty, 0);
      add("T05", "合格入庫 11/0/11→12/0/12，待處置另列", cf.ok && st.ok && s5 === "12/0/12" && hold === 1, `庫存 ${s5}、隔離 ${hold}`);

      // T06 重複入庫／調整與重載後重試
      const st2 = run({ type: "postStock", returnId: cid });
      const cr1 = run({ type: "postCredit", returnId: cid });
      const cr2 = run({ type: "postCredit", returnId: cid });
      const reload = app.importDemoJson(app.exportDemoJson());
      const cr3 = run({ type: "postCredit", returnId: cid });
      const st3 = run({ type: "postStock", returnId: cid });
      const f6 = fresh();
      const creditN = f6.returnBook.credits.filter((c) => c.Return_ID === cid).length;
      const moveN = f6.stockMoves.filter((m) => m.Source_Doc_ID === cid).length;
      add(
        "T06",
        "重複點擊／重載重試只生效一次",
        !st2.ok && cr1.ok && !cr2.ok && reload.ok && !cr3.ok && !st3.ok && snap() === "12/0/12" && creditN === 1 && moveN === 1,
        `入庫重按 ${st2.ok ? "生效" : "拒絕"}、調整重按 ${cr2.ok ? "生效" : "拒絕"}、重載後 ${cr3.ok || st3.ok ? "生效" : "拒絕"}；調整 ${creditN} 張、入庫異動 ${moveN} 筆、庫存 ${snap()}`,
      );

      // T07／T08 A、B 過帳相同退貨
      const flow = (shipmentId: string) => {
        asStaff();
        const d = run({ type: "createDraft", shipmentId, reason: "寄錯品項", lines: [{ shipmentLineNo: 1, qty: 2 }], submit: true });
        const id = d.returnId ?? "";
        asAdmin();
        run({ type: "approve", returnId: id });
        run({ type: "dispatch", returnId: id, method: "客戶自寄", carrier: "郵局", trackingNo: `PO-${id.slice(-3)}` });
        run({ type: "receive", returnId: id });
        run({ type: "saveInspection", returnId: id, lines: [{ lineNo: 1, received: 2, passed: 2, pending: 0 }] });
        run({ type: "confirmInspection", returnId: id });
        const c = run({ type: "postCredit", returnId: id });
        return { id, ok: c.ok };
      };
      const fa = flow(A.shipmentId);
      const ca = app.returnFinance(A.arId);
      add("T07", "A 未收款：待收 7,686、待退 0", fa.ok && ca.adjusted === 7686 && ca.outstanding === 7686 && ca.pendingRefund === 0, `調整後 ${ca.adjusted}、待收 ${ca.outstanding}、待退 ${ca.pendingRefund}`);
      const fb = flow(B.shipmentId);
      const cb = app.returnFinance(B.arId);
      const rcpB = fresh().receipts.find((r) => r.Receipt_ID === B.receiptId);
      add("T08", "B 已收 3,000：待收 4,686、原收款不變", fb.ok && cb.outstanding === 4686 && cb.pendingRefund === 0 && rcpB?.Amount === 3000, `待收 ${cb.outstanding}、待退 ${cb.pendingRefund}、收款 ${rcpB?.Amount}`);

      // T09 C 已收 8,820
      const cc = app.returnFinance(C.arId);
      add("T09", "C 已全收：待收 0、待退款 1,134、無負應收", cc.outstanding === 0 && cc.pendingRefund === 1134 && cc.adjusted >= 0, `調整後 ${cc.adjusted}、待收 ${cc.outstanding}、待退 ${cc.pendingRefund}`);

      // T10 分次退款
      const f1 = run({ type: "refund", returnId: cid, amount: 1000, evidenceRef: "BANK-RFD-001" });
      const left1 = app.returnFinance(C.arId).pendingRefund;
      const f2 = run({ type: "refund", returnId: cid, amount: 135, evidenceRef: "BANK-RFD-002" });
      const f3 = run({ type: "refund", returnId: cid, amount: 134, evidenceRef: "BANK-RFD-003" });
      const left2 = app.returnFinance(C.arId).pendingRefund;
      add("T10", "退 1,000 餘 134；超退 135 被拒；退 134 歸零", f1.ok && left1 === 134 && !f2.ok && f3.ok && left2 === 0, `餘 ${left1} → 135 ${f2.ok ? "接受" : "拒絕"} → 餘 ${left2}`);

      // T11 Staff 權限
      asStaff();
      const held = "RMA-20261206-902";
      const p1 = run({ type: "approve", returnId: held });
      const p2 = run({ type: "postStock", returnId: fa.id });
      const p3 = run({ type: "postCredit", returnId: held });
      const p4 = run({ type: "refund", returnId: cid, amount: 1, evidenceRef: "X" });
      asAdmin();
      const p5 = run({ type: "approve", returnId: held });
      add("T11", "員工核准／入庫／調整／退款皆拒；管理者可核准", !p1.ok && !p2.ok && !p3.ok && !p4.ok && p5.ok, `員工 ${[p1, p2, p3, p4].map((r) => (r.ok ? "✓" : "✗")).join("")}・管理者 ${p5.ok ? "✓" : "✗"}`);

      // T12 重載保存、原單據未改寫、待處置未完成不可結案
      const count = fresh().returnBook.headers.length;
      const re = app.importDemoJson(app.exportDemoJson());
      const f12 = fresh();
      const kept = f12.returnBook.headers.length === count;
      const close1 = run({ type: "close", returnId: cid });
      const inv = f12.invoices.find((i) => i.Invoice_ID === C.invoiceId);
      const rcpC = f12.receipts.find((r) => r.Receipt_ID === C.receiptId);
      const ship = f12.shipments.find((s) => s.Shipment_ID === C.shipmentId);
      const intact = inv?.Total_Amount === 8820 && rcpC?.Amount === 8820 && ship?.Shipment_Status === "Posted";
      run({ type: "decideDisposition", returnId: cid, decision: "退回供應商", note: "外袋破損" });
      const close2 = run({ type: "close", returnId: cid });
      add("T12", "重載保存；原單據未改；待處置未完成不可結案", re.ok && kept && !close1.ok && intact && close2.ok, `退貨單 ${count} 張保留；結案前：${close1.message}；處置後 ${close2.ok ? "已結案" : close2.message}`);
    } catch (e) {
      add("ERR", "執行例外", false, String(e));
    }
    setRows(out);
    setBusy(false);
  }

  const passCount = rows.filter((r) => r.pass).length;

  return (
    <section id="w13" className="scroll-mt-24 rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]" data-week13="acceptance">
      <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <p className="text-[11px] font-medium tracking-[0.08em] text-[var(--brand)]">第 13 週 · 退貨與逆物流 T01–T12</p>
        <h3 className="mt-1 font-display text-lg text-[var(--brand-deep)]">申請 → 核准 → 逆物流 → 檢驗 → 入庫／隔離 → 調整 → 退款</h3>
        <p className="mt-1 text-xs text-[var(--muted)]">以獨立 A／B／C／Q 資料集重新開始；跑完會覆蓋本機示範資料。</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-5">
        <button type="button" className="btn-primary" disabled={busy} data-week13="run-acceptance" onClick={runAll}>
          {busy ? "執行中…" : "一鍵跑 T01–T12"}
        </button>
        {rows.length > 0 && (
          <span className="text-sm text-[var(--muted)]" data-week13="pass-count">
            通過 {passCount}/{rows.length}
          </span>
        )}
      </div>
      {rows.length > 0 && (
        <ul className="space-y-1 border-t border-[var(--border)] px-4 py-3 text-sm sm:px-5">
          {rows.map((r) => (
            <li key={r.id} data-week13={`result-${r.id}`}>
              <span className={r.pass ? "text-[var(--brand)]" : "text-[var(--danger)]"}>{r.id}</span> {r.label} — {r.result}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
