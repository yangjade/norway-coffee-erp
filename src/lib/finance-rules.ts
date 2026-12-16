/**
 * 第 12 週：模擬發票／應收／收款／銷帳
 * 界線：已出貨 ≠ 已收款；銀行入帳 ≠ 正確沖抵；DEMO ≠ 統一發票
 */
import type {
  Allocation,
  AppUser,
  ARItem,
  ARPayStatus,
  FinanceAudit,
  Invoice,
  InvoiceDetail,
  Receipt,
  Role,
  SalesOrder,
  SalesOrderDetail,
  Shipment,
  ShipmentDetail,
} from "./types";

import { TAX_RATE } from "./quotation-rules";

export const W12_BUSINESS_DATE = "2026-12-03";
export const W12_DUE_DATE = "2026-12-09";
export const W12_PAYMENT_TERMS = "出貨後請款";
/** 與全站報價／訂單一致：5% */
export const W12_TAX_RATE = TAX_RATE;

export type FinanceActionResult = {
  ok: boolean;
  message?: string;
  invoice?: Invoice;
  invoices?: Invoice[];
  invoiceDetails?: InvoiceDetail[];
  arItem?: ARItem;
  arItems?: ARItem[];
  receipt?: Receipt;
  receipts?: Receipt[];
  allocations?: Allocation[];
  audits?: FinanceAudit[];
};

export type FinanceKpi = {
  postedInvoiceTotal: number;
  postedAllocationTotal: number;
  endingBalance: number;
  overdueBalance: number;
  /** 收款率＝有效銷帳／有效請款（0–100；無請款時為 0） */
  collectionRate: number;
  /** 簡易 DSO＝期末未收 ÷（有效請款／天數），天數以 asOf 所在月或至少 1 */
  dso: number;
};

/** 付款條件 → 到期日（教學用：月結30／出貨後請款＝請款日+7；現結＝當日） */
export function dueDateFromPaymentTerms(
  invoiceDate: string,
  terms?: string,
): string {
  if (!isYmd(invoiceDate)) return invoiceDate;
  const t = (terms ?? "").trim();
  const base = new Date(`${invoiceDate}T00:00:00+08:00`);
  let add = 7;
  if (/現結|匯款後出貨|先款|預收/.test(t)) add = 0;
  else if (/月結\s*60|60\s*天/.test(t)) add = 60;
  else if (/月結|30/.test(t)) add = 30;
  else if (/出貨後請款|後付|賒銷|出貨後/.test(t)) add = 7;
  base.setDate(base.getDate() + add);
  const y = base.getFullYear();
  const m = String(base.getMonth() + 1).padStart(2, "0");
  const d = String(base.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isYmd(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function parsePositiveInt(raw: number | string): number | null {
  if (typeof raw === "number") {
    if (!Number.isInteger(raw) || raw <= 0) return null;
    return raw;
  }
  const s = String(raw).trim();
  // 拒絕小數／科學記號；只接受正整數字串
  if (!/^[1-9]\d*$/.test(s)) return null;
  const n = Number.parseInt(s, 10);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

function seqMax(prefix: string, ids: string[]): number {
  let max = 0;
  const re = new RegExp(`^${prefix}(\\d+)$`, "i");
  for (const id of ids) {
    const m = re.exec(id.trim());
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (!Number.isNaN(n) && n > max) max = n;
    }
  }
  return max;
}

export function nextInvoiceId(list: Invoice[]): string {
  const max = seqMax("DEMO-INV-", list.map((i) => i.Invoice_ID));
  return `DEMO-INV-${String(max + 1).padStart(3, "0")}`;
}

export function nextArId(list: ARItem[]): string {
  const max = seqMax("AR-W12-", list.map((a) => a.AR_ID));
  return `AR-W12-${String(max + 1).padStart(3, "0")}`;
}

export function nextReceiptId(list: Receipt[]): string {
  const max = seqMax("DEMO-RCP-", list.map((r) => r.Receipt_ID));
  return `DEMO-RCP-${String(max + 1).padStart(3, "0")}`;
}

export function nextFinanceAuditId(list: FinanceAudit[]): string {
  const max = seqMax("FA-", list.map((a) => a.Audit_ID));
  return `FA-${String(max + 1).padStart(4, "0")}`;
}

export function isPostPayTerms(terms?: string): boolean {
  const t = (terms ?? "").trim();
  if (!t) return false;
  if (/匯款後出貨|先款|預收|現結/.test(t)) return false;
  return /出貨後請款|後付|月結|賒銷|出貨後/.test(t);
}

export function invoiceStatusLabelZh(s: Invoice["Status"]): string {
  switch (s) {
    case "Draft":
      return "草稿";
    case "Posted":
      return "已過帳";
    case "Void":
      return "已作廢";
    default:
      return s;
  }
}

export function receiptStatusLabelZh(s: Receipt["Status"]): string {
  return invoiceStatusLabelZh(s);
}

export function arStatusLabelZh(s: ARPayStatus): string {
  switch (s) {
    case "Open":
      return "未收";
    case "Partial":
      return "部分收款";
    case "Paid":
      return "已結清";
    case "Void":
      return "已作廢";
    default:
      return s;
  }
}

/** 有效銷帳合計（Posted 收款且 Receipt_Date ≤ asOf） */
export function paidOfAr(
  arId: string,
  receipts: Receipt[],
  allocations: Allocation[],
  asOfDate?: string,
): number {
  const posted = new Set(
    receipts
      .filter((r) => {
        if (r.Status !== "Posted") return false;
        if (asOfDate && r.Receipt_Date > asOfDate) return false;
        return true;
      })
      .map((r) => r.Receipt_ID),
  );
  return allocations
    .filter((a) => a.AR_ID === arId && posted.has(a.Receipt_ID))
    .reduce((s, a) => s + a.Allocated_Amount, 0);
}

export function balanceOfAr(
  ar: ARItem,
  receipts: Receipt[],
  allocations: Allocation[],
  asOfDate?: string,
): number {
  if (ar.Status === "Void") return 0;
  if (asOfDate && ar.Invoice_Date > asOfDate) return 0;
  return Math.max(0, ar.Original_Amount - paidOfAr(ar.AR_ID, receipts, allocations, asOfDate));
}

export function deriveArStatus(
  original: number,
  paid: number,
  current?: ARPayStatus,
): ARPayStatus {
  if (current === "Void") return "Void";
  if (paid <= 0) return "Open";
  if (paid >= original) return "Paid";
  return "Partial";
}

export function overdueDays(dueDate: string, asOfDate: string): number {
  if (!isYmd(dueDate) || !isYmd(asOfDate)) return 0;
  if (dueDate >= asOfDate) return 0;
  const a = new Date(`${dueDate}T00:00:00+08:00`).getTime();
  const b = new Date(`${asOfDate}T00:00:00+08:00`).getTime();
  return Math.max(0, Math.round((b - a) / 86400000));
}

export function computeFinanceKpi(
  invoices: Invoice[],
  arItems: ARItem[],
  receipts: Receipt[],
  allocations: Allocation[],
  asOfDate: string,
): FinanceKpi {
  const postedInvoiceTotal = invoices
    .filter((i) => i.Status === "Posted" && i.Invoice_Date <= asOfDate)
    .reduce((s, i) => s + i.Total_Amount, 0);

  const postedReceiptIds = new Set(
    receipts
      .filter((r) => r.Status === "Posted" && r.Receipt_Date <= asOfDate)
      .map((r) => r.Receipt_ID),
  );
  const postedAllocationTotal = allocations
    .filter((a) => postedReceiptIds.has(a.Receipt_ID))
    .reduce((s, a) => s + a.Allocated_Amount, 0);

  const endingBalance = Math.max(0, postedInvoiceTotal - postedAllocationTotal);

  let overdueBalance = 0;
  for (const ar of arItems) {
    if (ar.Status === "Void") continue;
    if (ar.Invoice_Date > asOfDate) continue;
    const bal = balanceOfAr(ar, receipts, allocations, asOfDate);
    if (bal > 0 && ar.Due_Date < asOfDate) overdueBalance += bal;
  }

  const collectionRate =
    postedInvoiceTotal > 0
      ? Math.round((postedAllocationTotal / postedInvoiceTotal) * 1000) / 10
      : 0;

  // 簡易 DSO：期末未收 / 日均請款（以 asOf 當月已過天數近似）
  const dayOfMonth = Number.parseInt(asOfDate.slice(8, 10), 10) || 1;
  const dailySales = postedInvoiceTotal / Math.max(1, dayOfMonth);
  const dso =
    dailySales > 0
      ? Math.round((endingBalance / dailySales) * 10) / 10
      : 0;

  return {
    postedInvoiceTotal,
    postedAllocationTotal,
    endingBalance,
    overdueBalance,
    collectionRate,
    dso,
  };
}

/** 應收月報：依請款月彙總 */
export function buildArMonthlyReport(
  arItems: ARItem[],
  receipts: Receipt[],
  allocations: Allocation[],
  asOfDate: string,
): Array<{
  month: string;
  invoiceCount: number;
  original: number;
  paid: number;
  balance: number;
  overdue: number;
}> {
  const map = new Map<
    string,
    {
      month: string;
      invoiceCount: number;
      original: number;
      paid: number;
      balance: number;
      overdue: number;
    }
  >();
  for (const ar of arItems) {
    if (ar.Status === "Void") continue;
    if (ar.Invoice_Date > asOfDate) continue;
    const month = ar.Invoice_Date.slice(0, 7);
    const row = map.get(month) ?? {
      month,
      invoiceCount: 0,
      original: 0,
      paid: 0,
      balance: 0,
      overdue: 0,
    };
    const paid = paidOfAr(ar.AR_ID, receipts, allocations, asOfDate);
    const bal = Math.max(0, ar.Original_Amount - paid);
    row.invoiceCount += 1;
    row.original += ar.Original_Amount;
    row.paid += paid;
    row.balance += bal;
    if (bal > 0 && ar.Due_Date < asOfDate) row.overdue += bal;
    map.set(month, row);
  }
  return [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
}

function pushAudit(
  audits: FinanceAudit[],
  input: Omit<FinanceAudit, "Audit_ID">,
): FinanceAudit[] {
  return [
    ...audits,
    {
      ...input,
      Audit_ID: nextFinanceAuditId(audits),
    },
  ];
}

export function shipmentFullyShipped(
  orderId: string,
  orderDetails: SalesOrderDetail[],
  shipment: Shipment,
  shipmentDetails: ShipmentDetail[],
): boolean {
  if (shipment.Shipment_Status !== "Posted") return false;
  const lines = orderDetails.filter((d) => d.Order_ID === orderId);
  if (!lines.length) return false;
  const shipLines = shipmentDetails.filter(
    (d) => d.Shipment_ID === shipment.Shipment_ID,
  );
  for (const od of lines) {
    const shipped = shipLines
      .filter((s) => s.Order_Line === od.Detail_ID || s.Product_ID === od.Product_ID)
      .reduce((s, x) => s + x.Ship_Qty, 0);
    if (shipped < od.Qty) return false;
  }
  return true;
}

export function canInvoiceShipment(input: {
  shipment: Shipment;
  order: SalesOrder;
  orderDetails: SalesOrderDetail[];
  shipmentDetails: ShipmentDetail[];
  invoices: Invoice[];
}): { ok: boolean; message?: string } {
  const { shipment, order, orderDetails, shipmentDetails, invoices } = input;
  if (order.Order_Status === "Cancelled") {
    return { ok: false, message: "已取消訂單不可請款。" };
  }
  if (order.Order_Status !== "Confirmed") {
    return { ok: false, message: "僅已確認訂單之出貨可請款。" };
  }
  if (shipment.Shipment_Status === "Cancelled") {
    return { ok: false, message: "已作廢出貨不可請款。" };
  }
  if (shipment.Shipment_Status !== "Posted") {
    return {
      ok: false,
      message: `出貨 ${shipment.Shipment_ID} 尚未過帳（目前 ${shipment.Shipment_Status}），不可形成有效請款。`,
    };
  }
  if (!isPostPayTerms(order.Payment_Terms_Snapshot)) {
    return {
      ok: false,
      message: `付款條件「${order.Payment_Terms_Snapshot ?? "（空）"}」非後付約定（出貨後請款）。原「匯款後出貨」不可改成賒銷覆寫；請載入獨立 W12 後付副本。`,
    };
  }
  if (
    !shipmentFullyShipped(
      order.Order_ID,
      orderDetails,
      shipment,
      shipmentDetails,
    )
  ) {
    return { ok: false, message: "僅接受完整出貨（訂單量全數離倉）才可請款。" };
  }
  const posted = invoices.find(
    (i) =>
      i.Shipment_ID === shipment.Shipment_ID && i.Status === "Posted",
  );
  if (posted) {
    return {
      ok: false,
      message: `來源出貨 ${shipment.Shipment_ID} 已有已過帳請款 ${posted.Invoice_ID}，不可重複請款。`,
    };
  }
  return { ok: true };
}

function buildDetailsFromOrder(
  invoiceId: string,
  orderId: string,
  orderDetails: SalesOrderDetail[],
): InvoiceDetail[] {
  return orderDetails
    .filter((d) => d.Order_ID === orderId)
    .map((d, idx) => ({
      Invoice_ID: invoiceId,
      Line_No: idx + 1,
      Product_ID: d.Product_ID,
      Product_Name_Snapshot: d.Product_Name_Snapshot,
      Unit_Snapshot: d.Unit_Snapshot,
      Qty: d.Qty,
      Unit_Price: d.Unit_Price,
      Discount_Rate: d.Discount_Rate,
      Line_Amount: d.Line_Amount,
      Order_Detail_ID: d.Detail_ID,
    }));
}

export function createInvoiceDraft(input: {
  shipmentId: string;
  invoiceDate: string;
  dueDate: string;
  role: Role;
  user: AppUser;
  businessDate?: string;
  notes?: string;
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  audits: FinanceAudit[];
}): FinanceActionResult {
  const biz = input.businessDate ?? W12_BUSINESS_DATE;
  const shipment = input.shipments.find((s) => s.Shipment_ID === input.shipmentId);
  if (!shipment) return { ok: false, message: "找不到該出貨單。" };
  const order = input.orders.find((o) => o.Order_ID === shipment.Order_ID);
  if (!order) return { ok: false, message: "找不到來源訂單。" };

  const gate = canInvoiceShipment({
    shipment,
    order,
    orderDetails: input.orderDetails,
    shipmentDetails: input.shipmentDetails,
    invoices: input.invoices,
  });
  if (!gate.ok) return { ok: false, message: gate.message };

  if (!isYmd(input.invoiceDate) || !isYmd(input.dueDate)) {
    return { ok: false, message: "請款日／到期日格式須為 YYYY-MM-DD。" };
  }
  if (input.invoiceDate < shipment.Shipment_Date) {
    return { ok: false, message: "請款日不得早於出貨日。" };
  }
  if (input.invoiceDate > biz) {
    return { ok: false, message: `請款日不得晚於模擬業務日 ${biz}。` };
  }
  if (input.dueDate < input.invoiceDate) {
    return { ok: false, message: "到期日不得早於請款日。" };
  }

  const id = nextInvoiceId(input.invoices);
  const details = buildDetailsFromOrder(id, order.Order_ID, input.orderDetails);
  if (details.length === 0) {
    return { ok: false, message: "訂單無明細，無法請款。" };
  }
  const subtotal = details.reduce((s, d) => s + d.Line_Amount, 0);
  const taxRate = order.Tax_Rate > 0 ? order.Tax_Rate : W12_TAX_RATE;
  const taxAmount =
    order.Tax_Amount > 0
      ? order.Tax_Amount
      : Math.round(subtotal * taxRate);
  const total =
    order.Total_Amount > 0 ? order.Total_Amount : subtotal + taxAmount;

  const invoice: Invoice = {
    Invoice_ID: id,
    Order_ID: order.Order_ID,
    Shipment_ID: shipment.Shipment_ID,
    Customer_ID: order.Customer_ID,
    Currency: "TWD",
    Invoice_Date: input.invoiceDate,
    Due_Date: input.dueDate,
    Payment_Terms_Snapshot:
      order.Payment_Terms_Snapshot ?? W12_PAYMENT_TERMS,
    Subtotal: subtotal,
    Tax_Rate: taxRate,
    Tax_Amount: taxAmount,
    Total_Amount: total,
    Status: "Draft",
    Notes: input.notes?.trim() || "模擬請款憑證（DEMO，非統一發票）",
    Created_At: new Date().toISOString(),
    Created_By: input.user.User_ID,
  };

  const audits = pushAudit(input.audits, {
    Doc_Type: "Invoice",
    Doc_ID: id,
    Action: "CreateDraft",
    After: JSON.stringify({
      Status: "Draft",
      Total_Amount: total,
      Shipment_ID: shipment.Shipment_ID,
    }),
    Reason: "建立模擬請款草稿",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });

  return {
    ok: true,
    message: `已存請款草稿 ${id}（尚未建立 AR；庫存不變）`,
    invoice,
    invoices: [...input.invoices, invoice],
    invoiceDetails: [...input.invoiceDetails, ...details],
    audits,
  };
}

export function voidInvoiceDraft(input: {
  invoiceId: string;
  reason: string;
  role: Role;
  user: AppUser;
  invoices: Invoice[];
  audits: FinanceAudit[];
}): FinanceActionResult {
  const inv = input.invoices.find((i) => i.Invoice_ID === input.invoiceId);
  if (!inv) return { ok: false, message: "找不到該請款憑證。" };
  if (inv.Status === "Posted") {
    return { ok: false, message: "已過帳請款不可直接作廢或刪改（本週 Admin 亦拒絕）。" };
  }
  if (inv.Status === "Void") {
    return { ok: true, message: "已是作廢狀態。", invoice: inv, invoices: input.invoices };
  }
  const next: Invoice = {
    ...inv,
    Status: "Void",
    Void_Reason: input.reason.trim() || "草稿作廢",
  };
  const audits = pushAudit(input.audits, {
    Doc_Type: "Invoice",
    Doc_ID: inv.Invoice_ID,
    Action: "VoidDraft",
    Before: JSON.stringify({ Status: inv.Status }),
    After: JSON.stringify({ Status: "Void" }),
    Reason: next.Void_Reason,
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });
  return {
    ok: true,
    message: `已作廢草稿 ${inv.Invoice_ID}`,
    invoice: next,
    invoices: input.invoices.map((i) =>
      i.Invoice_ID === inv.Invoice_ID ? next : i,
    ),
    audits,
  };
}

/** Admin：請款過帳 → 建立唯一 AR（原子） */
export function postInvoice(input: {
  invoiceId: string;
  role: Role;
  user: AppUser;
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  arItems: ARItem[];
  audits: FinanceAudit[];
}): FinanceActionResult {
  if (input.role !== "Admin") {
    return { ok: false, message: "僅 Admin 可核准請款並建立應收。" };
  }
  const inv = input.invoices.find((i) => i.Invoice_ID === input.invoiceId);
  if (!inv) return { ok: false, message: "找不到該請款憑證。" };
  if (inv.Status === "Posted") {
    // 冪等：同單重按回原結果
    const ar = input.arItems.find((a) => a.Invoice_ID === inv.Invoice_ID);
    return {
      ok: true,
      message: `請款 ${inv.Invoice_ID} 已過帳（冪等）；應收 ${ar?.AR_ID ?? "—"}`,
      invoice: inv,
      invoices: input.invoices,
      arItem: ar,
      arItems: input.arItems,
      invoiceDetails: input.invoiceDetails,
      audits: input.audits,
    };
  }
  if (inv.Status !== "Draft") {
    return { ok: false, message: "僅草稿可過帳。" };
  }

  const shipment = input.shipments.find((s) => s.Shipment_ID === inv.Shipment_ID);
  const order = input.orders.find((o) => o.Order_ID === inv.Order_ID);
  if (!shipment || !order) {
    return { ok: false, message: "來源出貨或訂單遺失，拒絕過帳。" };
  }

  const gate = canInvoiceShipment({
    shipment,
    order,
    orderDetails: input.orderDetails,
    shipmentDetails: input.shipmentDetails,
    invoices: input.invoices.filter((i) => i.Invoice_ID !== inv.Invoice_ID),
  });
  if (!gate.ok) return { ok: false, message: gate.message };

  const existingAr = input.arItems.find(
    (a) => a.Invoice_ID === inv.Invoice_ID && a.Status !== "Void",
  );
  if (existingAr) {
    return { ok: false, message: `此請款已有應收 ${existingAr.AR_ID}。` };
  }

  const posted: Invoice = {
    ...inv,
    Status: "Posted",
    Posted_At: new Date().toISOString(),
    Posted_By: input.user.User_ID,
  };
  const ar: ARItem = {
    AR_ID: nextArId(input.arItems),
    Invoice_ID: posted.Invoice_ID,
    Order_ID: posted.Order_ID,
    Shipment_ID: posted.Shipment_ID,
    Customer_ID: posted.Customer_ID,
    Currency: "TWD",
    Original_Amount: posted.Total_Amount,
    Due_Date: posted.Due_Date,
    Invoice_Date: posted.Invoice_Date,
    Status: "Open",
    Created_At: new Date().toISOString(),
  };

  let audits = pushAudit(input.audits, {
    Doc_Type: "Invoice",
    Doc_ID: posted.Invoice_ID,
    Action: "Post",
    Before: JSON.stringify({ Status: "Draft" }),
    After: JSON.stringify({ Status: "Posted", Total_Amount: posted.Total_Amount }),
    Reason: "Admin 核對來源與金額後請款過帳",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });
  audits = pushAudit(audits, {
    Doc_Type: "AR",
    Doc_ID: ar.AR_ID,
    Action: "Create",
    After: JSON.stringify({
      Invoice_ID: ar.Invoice_ID,
      Original_Amount: ar.Original_Amount,
      Balance: ar.Original_Amount,
    }),
    Reason: "請款過帳建立唯一應收",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });

  return {
    ok: true,
    message: `已過帳 ${posted.Invoice_ID}，建立應收 ${ar.AR_ID}，未收 ${ar.Original_Amount}`,
    invoice: posted,
    invoices: input.invoices.map((i) =>
      i.Invoice_ID === posted.Invoice_ID ? posted : i,
    ),
    invoiceDetails: input.invoiceDetails,
    arItem: ar,
    arItems: [...input.arItems, ar],
    audits,
  };
}

export function createReceiptDraft(input: {
  customerId: string;
  receiptDate: string;
  amount: number | string;
  evidenceRef: string;
  evidenceNote?: string;
  arId: string;
  role: Role;
  user: AppUser;
  businessDate?: string;
  invoices: Invoice[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  audits: FinanceAudit[];
}): FinanceActionResult {
  const biz = input.businessDate ?? W12_BUSINESS_DATE;
  const amount = parsePositiveInt(input.amount);
  if (amount === null) {
    return { ok: false, message: "收款金額須為正整數元（不可 0、負數或小數）。" };
  }
  if (!isYmd(input.receiptDate)) {
    return { ok: false, message: "收款日格式須為 YYYY-MM-DD。" };
  }
  if (input.receiptDate > biz) {
    return { ok: false, message: `收款日不得晚於模擬業務日 ${biz}。` };
  }
  const evidence = input.evidenceRef.trim();
  if (!evidence) {
    return { ok: false, message: "請填模擬付款證據編號（Evidence_Ref）。" };
  }

  const ar = input.arItems.find((a) => a.AR_ID === input.arId);
  if (!ar || ar.Status === "Void") {
    return { ok: false, message: "找不到有效應收。" };
  }
  if (ar.Customer_ID !== input.customerId) {
    return { ok: false, message: "跨客戶沖帳本週拒絕：收款客戶須與應收一致。" };
  }
  if (ar.Currency !== "TWD") {
    return { ok: false, message: "本週僅支援 TWD。" };
  }
  const inv = input.invoices.find((i) => i.Invoice_ID === ar.Invoice_ID);
  if (!inv || inv.Status !== "Posted") {
    return { ok: false, message: "應收來源請款尚未過帳。" };
  }
  if (input.receiptDate < inv.Invoice_Date) {
    return {
      ok: false,
      message: `收款日不得早於請款日 ${inv.Invoice_Date}（本週不處理預收硬塞）。`,
    };
  }

  const bal = balanceOfAr(ar, input.receipts, input.allocations);
  if (amount > bal) {
    return {
      ok: false,
      message: `超收拒絕：分配 ${amount} 超過未收餘額 ${bal}（差額待處理，本週不自動預收）。`,
    };
  }

  // 草稿階段也擋已過帳重複證據；草稿之間允許暫存但過帳會再查
  const dupPosted = input.receipts.find(
    (r) =>
      r.Status === "Posted" &&
      r.Evidence_Ref.trim().toLowerCase() === evidence.toLowerCase(),
  );
  if (dupPosted) {
    return {
      ok: false,
      message: `Evidence_Ref「${evidence}」已用於已過帳收款 ${dupPosted.Receipt_ID}，不可重複銷帳。`,
    };
  }

  const id = nextReceiptId(input.receipts);
  const receipt: Receipt = {
    Receipt_ID: id,
    Customer_ID: input.customerId,
    Currency: "TWD",
    Receipt_Date: input.receiptDate,
    Amount: amount,
    Evidence_Ref: evidence,
    Evidence_Note: input.evidenceNote?.trim() || "模擬匯款核對說明",
    Status: "Draft",
    Notes: "模擬收款（非銀行實際入帳）",
    Created_At: new Date().toISOString(),
    Created_By: input.user.User_ID,
  };
  const allocation: Allocation = {
    Receipt_ID: id,
    Line_No: 1,
    AR_ID: ar.AR_ID,
    Allocated_Amount: amount,
  };

  const audits = pushAudit(input.audits, {
    Doc_Type: "Receipt",
    Doc_ID: id,
    Action: "CreateDraft",
    After: JSON.stringify({
      Amount: amount,
      Evidence_Ref: evidence,
      AR_ID: ar.AR_ID,
    }),
    Reason: "建立收款草稿與分配（尚未銷帳）",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });

  return {
    ok: true,
    message: `已存收款草稿 ${id}（未收仍 ${bal}，過帳後才銷帳）`,
    receipt,
    receipts: [...input.receipts, receipt],
    allocations: [...input.allocations, allocation],
    arItem: ar,
    arItems: input.arItems,
    audits,
  };
}

export function voidReceiptDraft(input: {
  receiptId: string;
  reason: string;
  role: Role;
  user: AppUser;
  receipts: Receipt[];
  allocations: Allocation[];
  audits: FinanceAudit[];
}): FinanceActionResult {
  const r = input.receipts.find((x) => x.Receipt_ID === input.receiptId);
  if (!r) return { ok: false, message: "找不到該收款單。" };
  if (r.Status === "Posted") {
    return { ok: false, message: "已過帳收款不可直接改刪（本週 Admin 亦拒絕）。" };
  }
  if (r.Status === "Void") {
    return { ok: true, message: "已是作廢狀態。", receipt: r, receipts: input.receipts };
  }
  const next: Receipt = {
    ...r,
    Status: "Void",
    Void_Reason: input.reason.trim() || "草稿作廢",
  };
  const audits = pushAudit(input.audits, {
    Doc_Type: "Receipt",
    Doc_ID: r.Receipt_ID,
    Action: "VoidDraft",
    Before: JSON.stringify({ Status: "Draft" }),
    After: JSON.stringify({ Status: "Void" }),
    Reason: next.Void_Reason,
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });
  return {
    ok: true,
    message: `已作廢收款草稿 ${r.Receipt_ID}`,
    receipt: next,
    receipts: input.receipts.map((x) =>
      x.Receipt_ID === r.Receipt_ID ? next : x,
    ),
    allocations: input.allocations,
    audits,
  };
}

/** Admin：收款過帳＋銷帳（原子；失敗不留半張） */
export function postReceipt(input: {
  receiptId: string;
  role: Role;
  user: AppUser;
  invoices: Invoice[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  audits: FinanceAudit[];
  /** 模擬儲存失敗（驗收 T10） */
  simulateSaveFail?: boolean;
}): FinanceActionResult {
  if (input.role !== "Admin") {
    return { ok: false, message: "僅 Admin 可核准收款並過帳銷帳。" };
  }
  const receipt = input.receipts.find((r) => r.Receipt_ID === input.receiptId);
  if (!receipt) return { ok: false, message: "找不到該收款單。" };

  if (receipt.Status === "Posted") {
    return {
      ok: true,
      message: `收款 ${receipt.Receipt_ID} 已過帳（冪等）`,
      receipt,
      receipts: input.receipts,
      allocations: input.allocations,
      arItems: input.arItems,
      audits: input.audits,
    };
  }
  if (receipt.Status !== "Draft") {
    return { ok: false, message: "僅草稿可過帳。" };
  }

  const allocs = input.allocations.filter(
    (a) => a.Receipt_ID === receipt.Receipt_ID,
  );
  if (allocs.length !== 1) {
    return {
      ok: false,
      message: "本週每張收款須恰好一列分配；拒絕留下半張已過帳收款。",
    };
  }
  const alloc = allocs[0];
  if (alloc.Allocated_Amount !== receipt.Amount) {
    return {
      ok: false,
      message: "分配額必須等於本張收款額。",
    };
  }
  if (
    !Number.isInteger(alloc.Allocated_Amount) ||
    alloc.Allocated_Amount <= 0
  ) {
    return { ok: false, message: "分配額須為正整數元。" };
  }

  const ar = input.arItems.find((a) => a.AR_ID === alloc.AR_ID);
  if (!ar || ar.Status === "Void") {
    return { ok: false, message: "分配指向的應收無效。" };
  }
  if (ar.Customer_ID !== receipt.Customer_ID) {
    return { ok: false, message: "跨客戶沖帳拒絕。" };
  }
  if (ar.Currency !== receipt.Currency) {
    return { ok: false, message: "跨幣別沖帳拒絕。" };
  }

  const dup = input.receipts.find(
    (r) =>
      r.Receipt_ID !== receipt.Receipt_ID &&
      r.Status === "Posted" &&
      r.Evidence_Ref.trim().toLowerCase() ===
        receipt.Evidence_Ref.trim().toLowerCase(),
  );
  if (dup) {
    return {
      ok: false,
      message: `Evidence_Ref「${receipt.Evidence_Ref}」與已過帳 ${dup.Receipt_ID} 重複，拒絕再沖一次。`,
    };
  }

  // 重新讀取未收餘額（防兩張草稿爭餘額）
  const bal = balanceOfAr(ar, input.receipts, input.allocations);
  if (alloc.Allocated_Amount > bal) {
    return {
      ok: false,
      message: `餘額已變更：欲沖 ${alloc.Allocated_Amount}，目前未收僅 ${bal}，整單拒絕。`,
    };
  }

  if (input.simulateSaveFail) {
    return {
      ok: false,
      message: "模擬儲存失敗：全部不變（無已過帳收款、無銷帳）。",
    };
  }

  const posted: Receipt = {
    ...receipt,
    Status: "Posted",
    Posted_At: new Date().toISOString(),
    Posted_By: input.user.User_ID,
  };

  const paid = paidOfAr(ar.AR_ID, [...input.receipts.filter((r) => r.Receipt_ID !== receipt.Receipt_ID), posted], input.allocations) +
    // paidOfAr already includes this receipt once posted; compute explicitly:
    0;
  // Recompute with posted receipt in list:
  const nextReceipts = input.receipts.map((r) =>
    r.Receipt_ID === posted.Receipt_ID ? posted : r,
  );
  const newPaid = paidOfAr(ar.AR_ID, nextReceipts, input.allocations);
  const nextStatus = deriveArStatus(ar.Original_Amount, newPaid);
  const nextAr: ARItem = { ...ar, Status: nextStatus };
  const nextArItems = input.arItems.map((a) =>
    a.AR_ID === ar.AR_ID ? nextAr : a,
  );

  let audits = pushAudit(input.audits, {
    Doc_Type: "Receipt",
    Doc_ID: posted.Receipt_ID,
    Action: "Post",
    Before: JSON.stringify({ Status: "Draft", Amount: receipt.Amount }),
    After: JSON.stringify({
      Status: "Posted",
      Evidence_Ref: posted.Evidence_Ref,
      Allocated: alloc.Allocated_Amount,
      AR_ID: ar.AR_ID,
    }),
    Reason: "Admin 核對 Evidence_Ref 後收款過帳銷帳",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });
  audits = pushAudit(audits, {
    Doc_Type: "Allocation",
    Doc_ID: `${posted.Receipt_ID}#1`,
    Action: "Post",
    After: JSON.stringify(alloc),
    Reason: "銷帳分配生效",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });
  audits = pushAudit(audits, {
    Doc_Type: "AR",
    Doc_ID: ar.AR_ID,
    Action: "BalanceUpdate",
    Before: JSON.stringify({ Status: ar.Status, Paid: newPaid - alloc.Allocated_Amount }),
    After: JSON.stringify({
      Status: nextStatus,
      Paid: newPaid,
      Balance: ar.Original_Amount - newPaid,
    }),
    Reason: "有效銷帳後重算餘額",
    Actor: input.user.User_ID,
    Actor_Name: input.user.User_Name,
    Role: input.role,
    At: new Date().toISOString(),
  });

  void paid;

  return {
    ok: true,
    message: `已過帳收款 ${posted.Receipt_ID}，銷帳 ${alloc.Allocated_Amount}，應收狀態 ${arStatusLabelZh(nextStatus)}（未收 ${ar.Original_Amount - newPaid}）`,
    receipt: posted,
    receipts: nextReceipts,
    allocations: input.allocations,
    arItem: nextAr,
    arItems: nextArItems,
    audits,
  };
}

/** 禁止改已過帳金額 */
export function tryMutatePostedFinance(input: {
  kind: "invoice" | "receipt" | "ar";
  id: string;
  role: Role;
  invoices: Invoice[];
  receipts: Receipt[];
  arItems: ARItem[];
}): FinanceActionResult {
  if (input.kind === "invoice") {
    const inv = input.invoices.find((i) => i.Invoice_ID === input.id);
    if (inv?.Status === "Posted") {
      return {
        ok: false,
        message: "已過帳請款不可直接改金額、來源或日期（本週 Admin 亦拒絕）。",
      };
    }
  }
  if (input.kind === "receipt") {
    const r = input.receipts.find((x) => x.Receipt_ID === input.id);
    if (r?.Status === "Posted") {
      return {
        ok: false,
        message: "已過帳收款不可直接改金額或證據（本週 Admin 亦拒絕）。",
      };
    }
  }
  if (input.kind === "ar") {
    return {
      ok: false,
      message: "應收 Paid／Balance 由有效銷帳計算，禁止手改。",
    };
  }
  return { ok: false, message: "拒絕修改。" };
}
