/**
 * 第 13 週：退貨與逆物流
 * 申請 → 核准 → 逆物流 → 收貨檢驗 → 庫存處置 → 財務調整 → 退款 → 結案
 * 界線：核准≠到貨；到貨≠可再賣；退貨額≠退款額。
 */
import type {
  Allocation,
  AppUser,
  ARItem,
  Invoice,
  InvoiceDetail,
  Product,
  Receipt,
  Role,
  Shipment,
  ShipmentDetail,
  StockMove,
} from "./types";
import { WAREHOUSE_ID } from "./types";
import { paidOfAr } from "./finance-rules";

export type ReturnApproval =
  | "Draft"
  | "Submitted"
  | "Approved"
  | "Rejected"
  | "Cancelled";
export type ReturnLogisticsStatus = "NotStarted" | "InTransit" | "Received";
export type ReturnInspectionStatus =
  | "NotStarted"
  | "Draft"
  | "Variance"
  | "Confirmed";
export type ReturnStockStatus = "NotPosted" | "Posted" | "NotRequired";
export type ReturnDispositionStatus = "None" | "Pending" | "Decided";
export type ReturnFinanceStatus = "NotPosted" | "Posted";
export type ReturnHandling = "Return" | "Exchange";

export const RETURN_REASONS = [
  "寄錯品項",
  "運送破損",
  "品質瑕疵",
  "包裝受損",
  "客戶改變心意",
  "其他",
] as const;
export type ReturnReason = (typeof RETURN_REASONS)[number];

export const LOGISTICS_METHODS = ["物流取回", "客戶自寄", "門市收回"] as const;
export type LogisticsMethod = (typeof LOGISTICS_METHODS)[number];

export const DISPOSITION_DECISIONS = [
  "退回供應商",
  "報廢",
  "轉內部試飲",
] as const;
export type DispositionDecision = (typeof DISPOSITION_DECISIONS)[number];

export interface ReturnHeader {
  Return_ID: string;
  Customer_ID: string;
  Order_ID: string;
  Shipment_ID: string;
  Invoice_ID: string;
  AR_ID: string;
  Apply_Date: string;
  Reason: ReturnReason;
  Reason_Note?: string;
  Handling: ReturnHandling;
  Approval_Status: ReturnApproval;
  Logistics_Status: ReturnLogisticsStatus;
  Inspection_Status: ReturnInspectionStatus;
  Stock_Status: ReturnStockStatus;
  Disposition_Status: ReturnDispositionStatus;
  Finance_Status: ReturnFinanceStatus;
  Closed: boolean;
  Closed_At?: string;
  Closed_By?: string;
  Submitted_At?: string;
  Submitted_By?: string;
  Approved_At?: string;
  Approved_By?: string;
  Reject_Reason?: string;
  Created_At: string;
  Created_By: string;
  Dataset?: string;
}

export interface ReturnDetail {
  Return_ID: string;
  Line_No: number;
  Shipment_ID: string;
  Shipment_Line_No: number;
  Order_Detail_ID: string;
  Product_ID: string;
  Product_Name_Snapshot: string;
  Unit_Snapshot: string;
  Shipped_Qty: number;
  Request_Qty: number;
  Approved_Qty: number;
  Unit_Price_Snapshot: number;
  Discount_Rate_Snapshot: number;
  Tax_Rate_Snapshot: number;
  Approved_Net: number;
  Approved_Tax: number;
  Approved_Total: number;
}

export interface ReturnLogistics {
  Return_Logistics_ID: string;
  Return_ID: string;
  Method: LogisticsMethod;
  Carrier: string;
  Tracking_No: string;
  Dispatched_At: string;
  Received_Date?: string;
  Received_By?: string;
  Evidence_Ref?: string;
}

export interface ReturnInspection {
  Inspection_ID: string;
  Return_ID: string;
  Line_No: number;
  Received_Qty: number;
  Passed_Qty: number;
  Pending_Qty: number;
  Result_Note: string;
  Inspector: string;
  Inspected_At: string;
  Confirmed_At?: string;
  Confirmed_By?: string;
  Stock_Move_ID?: string;
  Stock_Posted_At?: string;
}

export interface ReturnDisposition {
  Disposition_ID: string;
  Return_ID: string;
  Line_No: number;
  Qty: number;
  Decision: DispositionDecision;
  Note: string;
  Decided_By: string;
  Decided_At: string;
}

export interface CreditAdjustment {
  Credit_ID: string;
  Return_ID: string;
  AR_ID: string;
  Invoice_ID: string;
  Net_Amount: number;
  Tax_Amount: number;
  Total_Amount: number;
  Status: "Posted";
  Posted_By: string;
  Posted_At: string;
}

export interface Refund {
  Refund_ID: string;
  AR_ID: string;
  Return_ID: string;
  Credit_ID: string;
  Amount: number;
  Refund_Date: string;
  Method: string;
  Evidence_Ref: string;
  Status: "Posted";
  Executed_By: string;
  Executed_At: string;
}

export interface ReturnAudit {
  Audit_ID: string;
  Return_ID: string;
  Action: string;
  From?: string;
  To?: string;
  Reason?: string;
  Actor: string;
  Actor_Name: string;
  Role: Role;
  At: string;
}

export interface ReturnBook {
  headers: ReturnHeader[];
  details: ReturnDetail[];
  logistics: ReturnLogistics[];
  inspections: ReturnInspection[];
  dispositions: ReturnDisposition[];
  credits: CreditAdjustment[];
  refunds: Refund[];
  audits: ReturnAudit[];
}

export function emptyReturnBook(): ReturnBook {
  return {
    headers: [],
    details: [],
    logistics: [],
    inspections: [],
    dispositions: [],
    credits: [],
    refunds: [],
    audits: [],
  };
}

export function normalizeReturnBook(raw: unknown): ReturnBook {
  const base = emptyReturnBook();
  if (!raw || typeof raw !== "object") return base;
  const o = raw as Record<string, unknown>;
  const arr = <T,>(k: keyof ReturnBook): T[] =>
    Array.isArray(o[k]) ? (o[k] as T[]) : [];
  return {
    headers: arr<ReturnHeader>("headers").filter(
      (h) => h && typeof h.Return_ID === "string",
    ),
    details: arr("details"),
    logistics: arr("logistics"),
    inspections: arr("inspections"),
    dispositions: arr("dispositions"),
    credits: arr("credits"),
    refunds: arr("refunds"),
    audits: arr("audits"),
  };
}

/** 讀取原單據所需的世界狀態（全部唯讀） */
export type ReturnWorld = {
  book: ReturnBook;
  user: AppUser;
  products: Product[];
  stockMoves: StockMove[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  now: string;
  today: string;
};

export type ReturnResult = {
  ok: boolean;
  message: string;
  book?: ReturnBook;
  products?: Product[];
  stockMoves?: StockMove[];
  returnId?: string;
};

export type ReturnLineInput = { shipmentLineNo: number; qty: number };

export type ReturnCommand =
  | {
      type: "createDraft";
      shipmentId: string;
      reason: ReturnReason;
      reasonNote?: string;
      handling?: ReturnHandling;
      applyDate?: string;
      lines: ReturnLineInput[];
      submit?: boolean;
    }
  | { type: "updateDraft"; returnId: string; lines: ReturnLineInput[] }
  | { type: "submit"; returnId: string }
  | { type: "cancel"; returnId: string; reason?: string }
  | {
      type: "approve";
      returnId: string;
      approvedQty?: Record<number, number>;
    }
  | { type: "reject"; returnId: string; reason: string }
  | {
      type: "dispatch";
      returnId: string;
      method: LogisticsMethod;
      carrier: string;
      trackingNo: string;
    }
  | {
      type: "receive";
      returnId: string;
      receivedDate?: string;
      evidenceRef?: string;
    }
  | {
      type: "saveInspection";
      returnId: string;
      lines: {
        lineNo: number;
        received: number;
        passed: number;
        pending: number;
        note?: string;
      }[];
    }
  | { type: "confirmInspection"; returnId: string }
  | { type: "postStock"; returnId: string }
  | {
      type: "decideDisposition";
      returnId: string;
      decision: DispositionDecision;
      note?: string;
    }
  | { type: "postCredit"; returnId: string }
  | {
      type: "refund";
      returnId: string;
      amount: number | string;
      evidenceRef: string;
      method?: string;
      refundDate?: string;
    }
  | { type: "close"; returnId: string };

const fail = (message: string): ReturnResult => ({ ok: false, message });

function seq(prefix: string, ids: string[]): string {
  let max = 0;
  const re = new RegExp(`^${prefix}(\\d+)$`);
  for (const id of ids) {
    const m = re.exec(id);
    if (m) max = Math.max(max, Number.parseInt(m[1], 10));
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

function nextReturnId(book: ReturnBook, today: string): string {
  return seq(
    `RMA-${today.replaceAll("-", "")}-`,
    book.headers.map((h) => h.Return_ID),
  );
}

function audit(
  book: ReturnBook,
  w: ReturnWorld,
  returnId: string,
  action: string,
  from?: string,
  to?: string,
  reason?: string,
): ReturnAudit {
  return {
    Audit_ID: seq("RA-", book.audits.map((a) => a.Audit_ID)),
    Return_ID: returnId,
    Action: action,
    From: from,
    To: to,
    Reason: reason,
    Actor: w.user.User_ID,
    Actor_Name: w.user.User_Name,
    Role: w.user.Role,
    At: w.now,
  };
}

function withAudit(
  book: ReturnBook,
  w: ReturnWorld,
  returnId: string,
  action: string,
  from?: string,
  to?: string,
  reason?: string,
): ReturnBook {
  return {
    ...book,
    audits: [...book.audits, audit(book, w, returnId, action, from, to, reason)],
  };
}

function patchHeader(
  book: ReturnBook,
  returnId: string,
  patch: Partial<ReturnHeader>,
): ReturnBook {
  return {
    ...book,
    headers: book.headers.map((h) =>
      h.Return_ID === returnId ? { ...h, ...patch } : h,
    ),
  };
}

function parseQty(raw: number | string): number | null {
  const s = String(raw).trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number.parseInt(s, 10);
  return Number.isSafeInteger(n) ? n : null;
}

/** 每單位未稅＝原成交價×(1−折扣)；稅額以未稅合計×稅率四捨五入 */
export function lineAmounts(
  qty: number,
  unitPrice: number,
  discountRate: number,
  taxRate: number,
): { net: number; tax: number; total: number } {
  const unitNet = Math.round(unitPrice * (1 - discountRate / 100));
  const net = unitNet * qty;
  const tax = Math.round(net * taxRate);
  return { net, tax, total: net + tax };
}

export function isAdmin(w: { user: AppUser }): boolean {
  return w.user.Role === "Admin";
}

/** 來源條件：出貨已過帳，且有已過帳請款與應收 */
export function sourceEligibility(
  shipmentId: string,
  w: Pick<ReturnWorld, "shipments" | "invoices" | "arItems">,
): { ok: boolean; reason?: string; invoice?: Invoice; ar?: ARItem; shipment?: Shipment } {
  const shipment = w.shipments.find((s) => s.Shipment_ID === shipmentId);
  if (!shipment) return { ok: false, reason: "找不到原出貨單。" };
  if (shipment.Shipment_Status !== "Posted") {
    return {
      ok: false,
      reason: "原出貨尚未過帳，不能建立退貨。請改走訂單取消／出貨更正。",
    };
  }
  const invoice = w.invoices.find(
    (i) => i.Shipment_ID === shipmentId && i.Status === "Posted",
  );
  if (!invoice) {
    return {
      ok: false,
      reason: "原出貨尚未請款過帳。本系統只受理已出貨、已請款的退貨。",
    };
  }
  const ar = w.arItems.find(
    (a) => a.Invoice_ID === invoice.Invoice_ID && a.Status !== "Void",
  );
  if (!ar) return { ok: false, reason: "找不到對應的應收帳款。" };
  return { ok: true, invoice, ar, shipment };
}

/** 占用數量：已送審／已核准（含已結案）；草稿不占用，駁回與取消釋放 */
function occupyingQty(d: ReturnDetail, h: ReturnHeader): number {
  if (h.Approval_Status === "Submitted") return d.Request_Qty;
  if (h.Approval_Status === "Approved") return d.Approved_Qty;
  return 0;
}

export type ReturnQuota = {
  shipped: number;
  completed: number;
  occupied: number;
  available: number;
};

/** 可申請量＝原已出貨量－已完成退貨量－其他有效申請占用量 */
export function returnQuota(
  book: ReturnBook,
  shipmentId: string,
  shipmentLineNo: number,
  shippedQty: number,
  excludeReturnId?: string,
): ReturnQuota {
  let completed = 0;
  let occupied = 0;
  for (const d of book.details) {
    if (d.Shipment_ID !== shipmentId || d.Shipment_Line_No !== shipmentLineNo) {
      continue;
    }
    if (d.Return_ID === excludeReturnId) continue;
    const h = book.headers.find((x) => x.Return_ID === d.Return_ID);
    if (!h) continue;
    const q = occupyingQty(d, h);
    if (h.Closed) completed += q;
    else occupied += q;
  }
  return {
    shipped: shippedQty,
    completed,
    occupied,
    available: Math.max(0, shippedQty - completed - occupied),
  };
}

function checkQuota(
  book: ReturnBook,
  w: ReturnWorld,
  header: ReturnHeader,
  lines: { shipmentLineNo: number; qty: number }[],
): string | null {
  for (const l of lines) {
    const sd = w.shipmentDetails.find(
      (d) => d.Shipment_ID === header.Shipment_ID && d.Line_No === l.shipmentLineNo,
    );
    if (!sd) return `找不到原出貨明細第 ${l.shipmentLineNo} 列。`;
    const q = returnQuota(
      book,
      header.Shipment_ID,
      l.shipmentLineNo,
      sd.Ship_Qty,
      header.Return_ID,
    );
    if (l.qty > q.available) {
      return `${sd.Product_Name_Snapshot} 可申請量為 ${q.available}（原出貨 ${q.shipped}－已完成 ${q.completed}－其他占用 ${q.occupied}），不能送審 ${l.qty}。`;
    }
  }
  return null;
}

function buildDetails(
  returnId: string,
  shipmentId: string,
  lines: ReturnLineInput[],
  w: ReturnWorld,
  invoice: Invoice,
): { details?: ReturnDetail[]; error?: string } {
  const out: ReturnDetail[] = [];
  let lineNo = 0;
  for (const l of lines) {
    if (!Number.isInteger(l.qty) || l.qty < 0) {
      return { error: "退貨數量須為非負整數。" };
    }
    if (l.qty === 0) continue;
    const sd = w.shipmentDetails.find(
      (d) => d.Shipment_ID === shipmentId && d.Line_No === l.shipmentLineNo,
    );
    if (!sd) return { error: `找不到原出貨明細第 ${l.shipmentLineNo} 列。` };
    const idet = w.invoiceDetails.find(
      (d) =>
        d.Invoice_ID === invoice.Invoice_ID &&
        (d.Order_Detail_ID === sd.Order_Line || d.Product_ID === sd.Product_ID),
    );
    if (!idet) return { error: `${sd.Product_Name_Snapshot} 找不到原請款明細。` };
    lineNo += 1;
    const amt = lineAmounts(l.qty, idet.Unit_Price, idet.Discount_Rate, invoice.Tax_Rate);
    out.push({
      Return_ID: returnId,
      Line_No: lineNo,
      Shipment_ID: shipmentId,
      Shipment_Line_No: sd.Line_No,
      Order_Detail_ID: sd.Order_Line,
      Product_ID: sd.Product_ID,
      Product_Name_Snapshot: sd.Product_Name_Snapshot,
      Unit_Snapshot: sd.Unit_Snapshot,
      Shipped_Qty: sd.Ship_Qty,
      Request_Qty: l.qty,
      Approved_Qty: 0,
      Unit_Price_Snapshot: idet.Unit_Price,
      Discount_Rate_Snapshot: idet.Discount_Rate,
      Tax_Rate_Snapshot: invoice.Tax_Rate,
      Approved_Net: amt.net,
      Approved_Tax: amt.tax,
      Approved_Total: amt.total,
    });
  }
  if (!out.length) return { error: "請至少輸入一列退貨數量。" };
  return { details: out };
}

export function returnDetailsOf(book: ReturnBook, returnId: string): ReturnDetail[] {
  return book.details
    .filter((d) => d.Return_ID === returnId)
    .sort((a, b) => a.Line_No - b.Line_No);
}

export function returnTotals(book: ReturnBook, returnId: string) {
  const ds = returnDetailsOf(book, returnId);
  return ds.reduce(
    (s, d) => ({
      qty: s.qty + d.Approved_Qty,
      requested: s.requested + d.Request_Qty,
      net: s.net + d.Approved_Net,
      tax: s.tax + d.Approved_Tax,
      total: s.total + d.Approved_Total,
    }),
    { qty: 0, requested: 0, net: 0, tax: 0, total: 0 },
  );
}

export type ArFinanceCard = {
  original: number;
  credited: number;
  adjusted: number;
  paid: number;
  outstanding: number;
  refundable: number;
  refunded: number;
  pendingRefund: number;
};

/**
 * 調整後應收＝原請款－累計折讓；待收＝max(調整後－有效已收,0)
 * 應退＝max(有效已收－調整後,0)；待退款＝應退－累計已退款
 */
export function arFinanceCard(
  arId: string,
  w: Pick<ReturnWorld, "book" | "arItems" | "receipts" | "allocations">,
): ArFinanceCard {
  const ar = w.arItems.find((a) => a.AR_ID === arId);
  const original = ar ? ar.Original_Amount : 0;
  const credited = w.book.credits
    .filter((c) => c.AR_ID === arId)
    .reduce((s, c) => s + c.Total_Amount, 0);
  const adjusted = original - credited;
  const paid = paidOfAr(arId, w.receipts, w.allocations);
  const outstanding = Math.max(adjusted - paid, 0);
  const refundable = Math.max(paid - adjusted, 0);
  const refunded = w.book.refunds
    .filter((r) => r.AR_ID === arId)
    .reduce((s, r) => s + r.Amount, 0);
  return {
    original,
    credited,
    adjusted,
    paid,
    outstanding,
    refundable,
    refunded,
    pendingRefund: Math.max(refundable - refunded, 0),
  };
}

export function creditedOfAr(book: ReturnBook, arId: string): number {
  return book.credits
    .filter((c) => c.AR_ID === arId)
    .reduce((s, c) => s + c.Total_Amount, 0);
}

export function inspectionOf(book: ReturnBook, returnId: string): ReturnInspection[] {
  return book.inspections
    .filter((i) => i.Return_ID === returnId)
    .sort((a, b) => a.Line_No - b.Line_No);
}

export type CloseCheck = { ok: boolean; blockers: string[] };

export function closeCheck(
  h: ReturnHeader,
  w: Pick<ReturnWorld, "book" | "arItems" | "receipts" | "allocations">,
): CloseCheck {
  const blockers: string[] = [];
  if (h.Closed) return { ok: false, blockers: ["已結案"] };
  if (h.Approval_Status !== "Approved") blockers.push("尚未核准");
  if (h.Logistics_Status !== "Received") blockers.push("退回物流尚未簽收到倉");
  if (h.Inspection_Status !== "Confirmed") blockers.push("檢驗尚未確認");
  if (h.Stock_Status === "NotPosted") blockers.push("合格品尚未入庫");
  if (h.Disposition_Status === "Pending") blockers.push("待處置品尚未核准處理結果");
  if (h.Finance_Status !== "Posted") blockers.push("財務調整尚未過帳");
  const card = arFinanceCard(h.AR_ID, w);
  if (card.pendingRefund > 0) {
    blockers.push(`尚有待退款 ${card.pendingRefund.toLocaleString("zh-TW")} 元`);
  }
  return { ok: blockers.length === 0, blockers };
}

export type ReturnStage =
  | "草稿"
  | "待審核"
  | "已駁回"
  | "已取消"
  | "待退回"
  | "運送中"
  | "待檢驗"
  | "檢驗差異"
  | "待入庫"
  | "待處置"
  | "待財務調整"
  | "待退款"
  | "可結案"
  | "已結案";

export function returnStage(
  h: ReturnHeader,
  w: Pick<ReturnWorld, "book" | "arItems" | "receipts" | "allocations">,
): ReturnStage {
  if (h.Closed) return "已結案";
  if (h.Approval_Status === "Draft") return "草稿";
  if (h.Approval_Status === "Submitted") return "待審核";
  if (h.Approval_Status === "Rejected") return "已駁回";
  if (h.Approval_Status === "Cancelled") return "已取消";
  if (h.Logistics_Status === "NotStarted") return "待退回";
  if (h.Logistics_Status === "InTransit") return "運送中";
  if (h.Inspection_Status === "Variance") return "檢驗差異";
  if (h.Inspection_Status !== "Confirmed") return "待檢驗";
  if (h.Stock_Status === "NotPosted") return "待入庫";
  if (h.Finance_Status !== "Posted") return "待財務調整";
  if (arFinanceCard(h.AR_ID, w).pendingRefund > 0) return "待退款";
  if (h.Disposition_Status === "Pending") return "待處置";
  return "可結案";
}

export function applyReturnCommand(
  w: ReturnWorld,
  cmd: ReturnCommand,
): ReturnResult {
  const book = w.book;
  const admin = isAdmin(w);
  const find = (id: string) => book.headers.find((h) => h.Return_ID === id);

  switch (cmd.type) {
    case "createDraft": {
      const elig = sourceEligibility(cmd.shipmentId, w);
      if (!elig.ok || !elig.invoice || !elig.ar || !elig.shipment) {
        return fail(elig.reason ?? "來源不符合退貨條件。");
      }
      const returnId = nextReturnId(book, w.today);
      const built = buildDetails(returnId, cmd.shipmentId, cmd.lines, w, elig.invoice);
      if (built.error || !built.details) return fail(built.error ?? "明細錯誤");
      const header: ReturnHeader = {
        Return_ID: returnId,
        Customer_ID: elig.invoice.Customer_ID,
        Order_ID: elig.shipment.Order_ID,
        Shipment_ID: cmd.shipmentId,
        Invoice_ID: elig.invoice.Invoice_ID,
        AR_ID: elig.ar.AR_ID,
        Apply_Date: cmd.applyDate ?? w.today,
        Reason: cmd.reason,
        Reason_Note: cmd.reasonNote?.trim() || undefined,
        Handling: cmd.handling ?? "Return",
        Approval_Status: "Draft",
        Logistics_Status: "NotStarted",
        Inspection_Status: "NotStarted",
        Stock_Status: "NotPosted",
        Disposition_Status: "None",
        Finance_Status: "NotPosted",
        Closed: false,
        Created_At: w.now,
        Created_By: w.user.User_ID,
      };
      let next: ReturnBook = {
        ...book,
        headers: [...book.headers, header],
        details: [...book.details, ...built.details],
      };
      next = withAudit(next, w, returnId, "建立草稿", undefined, "Draft");
      if (cmd.submit) {
        const sub = applyReturnCommand({ ...w, book: next }, { type: "submit", returnId });
        if (!sub.ok) {
          return {
            ok: false,
            message: `草稿已建立（${returnId}），但送審失敗：${sub.message}`,
            book: next,
            returnId,
          };
        }
        return { ...sub, returnId };
      }
      return { ok: true, message: `已建立退貨草稿 ${returnId}（草稿不占用可退額度）`, book: next, returnId };
    }

    case "updateDraft": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Draft") return fail("只有草稿可以修改數量。");
      if (!admin && h.Created_By !== w.user.User_ID) return fail("只能修改本人建立的草稿。");
      const invoice = w.invoices.find((i) => i.Invoice_ID === h.Invoice_ID);
      if (!invoice) return fail("找不到原請款。");
      const built = buildDetails(h.Return_ID, h.Shipment_ID, cmd.lines, w, invoice);
      if (built.error || !built.details) return fail(built.error ?? "明細錯誤");
      const next: ReturnBook = {
        ...book,
        details: [
          ...book.details.filter((d) => d.Return_ID !== h.Return_ID),
          ...built.details,
        ],
      };
      return {
        ok: true,
        message: "草稿已更新",
        book: withAudit(next, w, h.Return_ID, "修改草稿"),
        returnId: h.Return_ID,
      };
    }

    case "submit": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Draft") return fail("只有草稿可以送審。");
      if (!admin && h.Created_By !== w.user.User_ID) return fail("只能送審本人建立的草稿。");
      const elig = sourceEligibility(h.Shipment_ID, w);
      if (!elig.ok) return fail(elig.reason ?? "來源不符合退貨條件。");
      const ds = returnDetailsOf(book, h.Return_ID);
      const err = checkQuota(
        book,
        w,
        h,
        ds.map((d) => ({ shipmentLineNo: d.Shipment_Line_No, qty: d.Request_Qty })),
      );
      if (err) return fail(err);
      let next = patchHeader(book, h.Return_ID, {
        Approval_Status: "Submitted",
        Submitted_At: w.now,
        Submitted_By: w.user.User_ID,
      });
      next = withAudit(next, w, h.Return_ID, "送審（占用額度）", "Draft", "Submitted");
      return { ok: true, message: `${h.Return_ID} 已送審，已占用可退額度`, book: next, returnId: h.Return_ID };
    }

    case "cancel": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Draft" && h.Approval_Status !== "Submitted") {
        return fail("已核准的退貨不能直接取消；請以待處理紀錄保留。");
      }
      if (!admin && h.Created_By !== w.user.User_ID) return fail("只能取消本人建立的申請。");
      let next = patchHeader(book, h.Return_ID, { Approval_Status: "Cancelled" });
      next = withAudit(next, w, h.Return_ID, "取消（釋放額度）", h.Approval_Status, "Cancelled", cmd.reason);
      return { ok: true, message: `${h.Return_ID} 已取消，額度已釋放`, book: next };
    }

    case "approve": {
      if (!admin) return fail("員工不能核准退貨；請由管理者核准。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Submitted") return fail("只有待審核的申請可以核准。");
      const ds = returnDetailsOf(book, h.Return_ID);
      const approved = ds.map((d) => {
        const raw = cmd.approvedQty?.[d.Line_No];
        return { d, qty: raw == null ? d.Request_Qty : raw };
      });
      for (const a of approved) {
        if (!Number.isInteger(a.qty) || a.qty < 0 || a.qty > a.d.Request_Qty) {
          return fail(`${a.d.Product_Name_Snapshot} 核准量須介於 0 與申請量 ${a.d.Request_Qty} 之間。`);
        }
      }
      if (approved.every((a) => a.qty === 0)) return fail("核准量不可全為 0；請改用駁回。");
      const err = checkQuota(
        book,
        w,
        h,
        approved.map((a) => ({ shipmentLineNo: a.d.Shipment_Line_No, qty: a.qty })),
      );
      if (err) return fail(err);
      const details = book.details.map((d) => {
        if (d.Return_ID !== h.Return_ID) return d;
        const qty = approved.find((a) => a.d.Line_No === d.Line_No)?.qty ?? 0;
        const amt = lineAmounts(qty, d.Unit_Price_Snapshot, d.Discount_Rate_Snapshot, d.Tax_Rate_Snapshot);
        return { ...d, Approved_Qty: qty, Approved_Net: amt.net, Approved_Tax: amt.tax, Approved_Total: amt.total };
      });
      let next: ReturnBook = { ...book, details };
      next = patchHeader(next, h.Return_ID, {
        Approval_Status: "Approved",
        Approved_At: w.now,
        Approved_By: w.user.User_ID,
      });
      next = withAudit(next, w, h.Return_ID, "核准（庫存不變）", "Submitted", "Approved");
      return { ok: true, message: `${h.Return_ID} 已核准。貨品尚未到倉，庫存不變。`, book: next };
    }

    case "reject": {
      if (!admin) return fail("員工不能駁回退貨。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Submitted") return fail("只有待審核的申請可以駁回。");
      if (!cmd.reason.trim()) return fail("請填寫駁回原因。");
      let next = patchHeader(book, h.Return_ID, {
        Approval_Status: "Rejected",
        Reject_Reason: cmd.reason.trim(),
      });
      next = withAudit(next, w, h.Return_ID, "駁回（釋放額度）", "Submitted", "Rejected", cmd.reason.trim());
      return { ok: true, message: `${h.Return_ID} 已駁回，額度已釋放`, book: next };
    }

    case "dispatch": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Approval_Status !== "Approved") return fail("需先核准才能安排退回物流。");
      if (h.Logistics_Status !== "NotStarted") return fail("已登錄退回物流。");
      if (!cmd.trackingNo.trim()) return fail("請填寫追蹤碼。");
      const rec: ReturnLogistics = {
        Return_Logistics_ID: seq("RL-", book.logistics.map((l) => l.Return_Logistics_ID)),
        Return_ID: h.Return_ID,
        Method: cmd.method,
        Carrier: cmd.carrier.trim() || "—",
        Tracking_No: cmd.trackingNo.trim(),
        Dispatched_At: w.now,
      };
      let next: ReturnBook = { ...book, logistics: [...book.logistics, rec] };
      next = patchHeader(next, h.Return_ID, { Logistics_Status: "InTransit" });
      next = withAudit(next, w, h.Return_ID, `登錄退回物流 ${rec.Tracking_No}`, "NotStarted", "InTransit");
      return { ok: true, message: `已登錄退回物流 ${rec.Tracking_No}`, book: next };
    }

    case "receive": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Logistics_Status !== "InTransit") {
        return fail(h.Logistics_Status === "Received" ? "已簽收到倉。" : "請先登錄退回物流。");
      }
      const date = cmd.receivedDate ?? w.today;
      let next: ReturnBook = {
        ...book,
        logistics: book.logistics.map((l) =>
          l.Return_ID === h.Return_ID
            ? { ...l, Received_Date: date, Received_By: w.user.User_ID, Evidence_Ref: cmd.evidenceRef?.trim() || `DEMO-POD-${h.Return_ID}` }
            : l,
        ),
      };
      next = patchHeader(next, h.Return_ID, { Logistics_Status: "Received" });
      next = withAudit(next, w, h.Return_ID, "簽收到倉（進待驗區）", "InTransit", "Received");
      return { ok: true, message: "已簽收到倉，商品進入待驗區（尚未計入可售庫存）", book: next };
    }

    case "saveInspection": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Logistics_Status !== "Received") return fail("貨品尚未簽收到倉，不能檢驗。");
      if (h.Inspection_Status === "Confirmed") return fail("檢驗已確認，不能修改。");
      const ds = returnDetailsOf(book, h.Return_ID);
      const rows: ReturnInspection[] = [];
      let variance = false;
      for (const d of ds) {
        const l = cmd.lines.find((x) => x.lineNo === d.Line_No);
        if (!l) return fail(`請輸入第 ${d.Line_No} 列檢驗結果。`);
        const vals = [l.received, l.passed, l.pending];
        if (vals.some((v) => !Number.isInteger(v) || v < 0)) {
          return fail("檢驗數量須為非負整數。");
        }
        if (l.passed + l.pending !== l.received) {
          return fail(`${d.Product_Name_Snapshot}：合格 ${l.passed}＋待處置 ${l.pending} 必須等於實收 ${l.received}。`);
        }
        if (l.received !== d.Approved_Qty) variance = true;
        const prev = book.inspections.find(
          (i) => i.Return_ID === h.Return_ID && i.Line_No === d.Line_No,
        );
        rows.push({
          Inspection_ID:
            prev?.Inspection_ID ??
            seq("RI-", [...book.inspections, ...rows].map((i) => i.Inspection_ID)),
          Return_ID: h.Return_ID,
          Line_No: d.Line_No,
          Received_Qty: l.received,
          Passed_Qty: l.passed,
          Pending_Qty: l.pending,
          Result_Note: l.note?.trim() ?? "",
          Inspector: w.user.User_ID,
          Inspected_At: w.now,
        });
      }
      const status: ReturnInspectionStatus = variance ? "Variance" : "Draft";
      let next: ReturnBook = {
        ...book,
        inspections: [
          ...book.inspections.filter((i) => i.Return_ID !== h.Return_ID),
          ...rows,
        ],
      };
      next = patchHeader(next, h.Return_ID, { Inspection_Status: status });
      next = withAudit(next, w, h.Return_ID, variance ? "檢驗草稿（實收≠核准，差異待處理）" : "儲存檢驗草稿", h.Inspection_Status, status);
      return {
        ok: true,
        message: variance
          ? "實收與核准量不同，已列入差異待處理；不能完成過帳。"
          : "檢驗草稿已儲存，待管理者確認",
        book: next,
      };
    }

    case "confirmInspection": {
      if (!admin) return fail("員工不能確認檢驗；請由管理者確認。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Inspection_Status === "Confirmed") return fail("檢驗已確認。");
      if (h.Inspection_Status === "Variance") return fail("實收與核准量不同，差異待處理，禁止完成過帳。");
      if (h.Inspection_Status !== "Draft") return fail("尚無檢驗草稿。");
      const ins = inspectionOf(book, h.Return_ID);
      const passed = ins.reduce((s, i) => s + i.Passed_Qty, 0);
      const pending = ins.reduce((s, i) => s + i.Pending_Qty, 0);
      let next: ReturnBook = {
        ...book,
        inspections: book.inspections.map((i) =>
          i.Return_ID === h.Return_ID ? { ...i, Confirmed_At: w.now, Confirmed_By: w.user.User_ID } : i,
        ),
      };
      next = patchHeader(next, h.Return_ID, {
        Inspection_Status: "Confirmed",
        Stock_Status: passed > 0 ? "NotPosted" : "NotRequired",
        Disposition_Status: pending > 0 ? "Pending" : "None",
      });
      next = withAudit(next, w, h.Return_ID, `確認檢驗：合格 ${passed}、待處置 ${pending}`, "Draft", "Confirmed");
      return { ok: true, message: `檢驗已確認：合格 ${passed}、待處置 ${pending}（待處置品進隔離）`, book: next };
    }

    case "postStock": {
      if (!admin) return fail("員工不能執行入庫過帳。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Inspection_Status !== "Confirmed") return fail("檢驗尚未確認，不能入庫。");
      if (h.Stock_Status === "Posted") return fail("合格品已入庫，不能重複過帳。");
      if (h.Stock_Status === "NotRequired") return fail("本單沒有合格品需要入庫。");
      const ins = inspectionOf(book, h.Return_ID).filter((i) => i.Passed_Qty > 0);
      if (ins.some((i) => i.Stock_Move_ID)) return fail("已有入庫異動，不能重複過帳。");
      const ds = returnDetailsOf(book, h.Return_ID);
      let moves = w.stockMoves;
      let products = w.products;
      const moveIds: Record<number, string> = {};
      for (const i of ins) {
        const d = ds.find((x) => x.Line_No === i.Line_No);
        if (!d) continue;
        const moveId = `SM-RT-${h.Return_ID.slice(-3)}-${i.Line_No}-${moves.length + 1}`;
        moveIds[i.Line_No] = moveId;
        moves = [
          ...moves,
          {
            Move_ID: moveId,
            Product_ID: d.Product_ID,
            Warehouse_ID: WAREHOUSE_ID,
            Move_Type: "退貨入庫",
            Qty: i.Passed_Qty,
            Status: "Posted",
            Source_Doc_ID: h.Return_ID,
            Source_Line_No: i.Line_No,
            Reason: "退貨入庫",
            Ref_Order_ID: h.Order_ID,
            Move_Date: w.today,
            Posted_At: w.now,
            Note: `退貨合格入庫 ${d.Product_Name_Snapshot}×${i.Passed_Qty}`,
            Handled_By: w.user.User_ID,
          },
        ];
        products = products.map((p) =>
          p.Product_ID === d.Product_ID ? { ...p, On_Hand: p.On_Hand + i.Passed_Qty } : p,
        );
      }
      let next: ReturnBook = {
        ...book,
        inspections: book.inspections.map((i) =>
          i.Return_ID === h.Return_ID && moveIds[i.Line_No]
            ? { ...i, Stock_Move_ID: moveIds[i.Line_No], Stock_Posted_At: w.now }
            : i,
        ),
      };
      next = patchHeader(next, h.Return_ID, { Stock_Status: "Posted" });
      const qty = ins.reduce((s, i) => s + i.Passed_Qty, 0);
      next = withAudit(next, w, h.Return_ID, `合格品入可售庫存 ${qty}`, "NotPosted", "Posted");
      return {
        ok: true,
        message: `合格品 ${qty} 已入可售庫存；待處置品留在隔離紀錄`,
        book: next,
        products,
        stockMoves: moves,
      };
    }

    case "decideDisposition": {
      if (!admin) return fail("員工不能核准待處置品的處理結果。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Disposition_Status !== "Pending") return fail("沒有待處置品。");
      const ins = inspectionOf(book, h.Return_ID).filter((i) => i.Pending_Qty > 0);
      const ids: string[] = book.dispositions.map((d) => d.Disposition_ID);
      const recs: ReturnDisposition[] = ins.map((i) => {
        const id = seq("RD-", ids);
        ids.push(id);
        return {
        Disposition_ID: id,
        Return_ID: h.Return_ID,
        Line_No: i.Line_No,
        Qty: i.Pending_Qty,
        Decision: cmd.decision,
        Note: cmd.note?.trim() ?? "",
        Decided_By: w.user.User_ID,
        Decided_At: w.now,
        };
      });
      let next: ReturnBook = { ...book, dispositions: [...book.dispositions, ...recs] };
      next = patchHeader(next, h.Return_ID, { Disposition_Status: "Decided" });
      next = withAudit(next, w, h.Return_ID, `待處置品核准：${cmd.decision}`, "Pending", "Decided", cmd.note);
      return { ok: true, message: `待處置品已核准處理：${cmd.decision}（不計入可售庫存）`, book: next };
    }

    case "postCredit": {
      if (!admin) return fail("員工不能過帳財務調整。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Finance_Status === "Posted" || book.credits.some((c) => c.Return_ID === h.Return_ID)) {
        return fail("本退貨已過帳財務調整，不能重複過帳。");
      }
      if (h.Approval_Status !== "Approved") return fail("需先核准。");
      if (h.Inspection_Status !== "Confirmed") return fail("需先完成收貨檢驗確認。");
      const t = returnTotals(book, h.Return_ID);
      const card = arFinanceCard(h.AR_ID, w);
      if (t.total > card.adjusted) return fail("調整額超過剩餘應收總額，請檢查來源。");
      const credit: CreditAdjustment = {
        Credit_ID: seq("CA-", book.credits.map((c) => c.Credit_ID)),
        Return_ID: h.Return_ID,
        AR_ID: h.AR_ID,
        Invoice_ID: h.Invoice_ID,
        Net_Amount: t.net,
        Tax_Amount: t.tax,
        Total_Amount: t.total,
        Status: "Posted",
        Posted_By: w.user.User_ID,
        Posted_At: w.now,
      };
      let next: ReturnBook = { ...book, credits: [...book.credits, credit] };
      next = patchHeader(next, h.Return_ID, { Finance_Status: "Posted" });
      next = withAudit(next, w, h.Return_ID, `過帳模擬調整 ${t.total}（未稅 ${t.net}＋稅 ${t.tax}）`, "NotPosted", "Posted");
      const after = arFinanceCard(h.AR_ID, { ...w, book: next });
      return {
        ok: true,
        message: `已過帳調整 ${t.total.toLocaleString("zh-TW")} 元：待收 ${after.outstanding.toLocaleString("zh-TW")}、待退款 ${after.pendingRefund.toLocaleString("zh-TW")}`,
        book: next,
      };
    }

    case "refund": {
      if (!admin) return fail("員工不能確認退款。");
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      if (h.Finance_Status !== "Posted") return fail("需先過帳財務調整。");
      const amt = parseQty(cmd.amount);
      if (amt == null || amt <= 0) return fail("退款金額須為正整數。");
      if (!cmd.evidenceRef.trim()) return fail("請填寫退款證據編號。");
      const card = arFinanceCard(h.AR_ID, w);
      if (amt > card.pendingRefund) {
        return fail(`退款 ${amt.toLocaleString("zh-TW")} 超過待退款 ${card.pendingRefund.toLocaleString("zh-TW")}，已拒絕。`);
      }
      const credit = book.credits.find((c) => c.Return_ID === h.Return_ID);
      const rec: Refund = {
        Refund_ID: seq("RF-", book.refunds.map((r) => r.Refund_ID)),
        AR_ID: h.AR_ID,
        Return_ID: h.Return_ID,
        Credit_ID: credit?.Credit_ID ?? "",
        Amount: amt,
        Refund_Date: cmd.refundDate ?? w.today,
        Method: cmd.method ?? "銀行匯款",
        Evidence_Ref: cmd.evidenceRef.trim(),
        Status: "Posted",
        Executed_By: w.user.User_ID,
        Executed_At: w.now,
      };
      let next: ReturnBook = { ...book, refunds: [...book.refunds, rec] };
      next = withAudit(next, w, h.Return_ID, `模擬退款 ${amt}（${rec.Evidence_Ref}）`);
      const left = card.pendingRefund - amt;
      return {
        ok: true,
        message: `已確認退款 ${amt.toLocaleString("zh-TW")} 元，尚待退 ${left.toLocaleString("zh-TW")} 元`,
        book: next,
      };
    }

    case "close": {
      const h = find(cmd.returnId);
      if (!h) return fail("找不到退貨單。");
      const chk = closeCheck(h, w);
      if (!chk.ok) return fail(`未結案：${chk.blockers.join("、")}`);
      let next = patchHeader(book, h.Return_ID, {
        Closed: true,
        Closed_At: w.now,
        Closed_By: w.user.User_ID,
      });
      next = withAudit(next, w, h.Return_ID, "結案");
      return { ok: true, message: `${h.Return_ID} 已結案`, book: next };
    }
  }
}

export function approvalLabelZh(s: ReturnApproval): string {
  return {
    Draft: "草稿",
    Submitted: "待審核",
    Approved: "已核准",
    Rejected: "已駁回",
    Cancelled: "已取消",
  }[s];
}

export function logisticsLabelZh(s: ReturnLogisticsStatus): string {
  return { NotStarted: "未退回", InTransit: "運送中", Received: "已到倉" }[s];
}

export function inspectionLabelZh(s: ReturnInspectionStatus): string {
  return {
    NotStarted: "未檢驗",
    Draft: "檢驗草稿",
    Variance: "差異待處理",
    Confirmed: "已確認",
  }[s];
}

export function financeLabelZh(s: ReturnFinanceStatus): string {
  return { NotPosted: "未調整", Posted: "已調整" }[s];
}
