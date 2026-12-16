/**
 * 第 13 週退貨示範資料（挪威的咖啡）
 * 每個情境都是獨立的一張出貨＋一張請款：P002 日曬耶加雪菲 15 包 600 九折＋P011 峽灣小罐精品粉 1 罐 300
 * 未稅 8,400＋稅 420＝8,820。A 未收款／B 已收 3,000／C 已收 8,820；Q 供可退額度占用驗收。
 */
import type {
  Allocation,
  ARItem,
  DeliveryStatusLog,
  FinanceAudit,
  Invoice,
  InvoiceDetail,
  Product,
  Receipt,
  SalesOrder,
  SalesOrderDetail,
  Shipment,
  ShipmentDetail,
  StockMove,
  StockReservation,
} from "./types";
import { WAREHOUSE_ID } from "./types";
import { W12_PAYMENT_TERMS, W12_TAX_RATE } from "./finance-rules";
import type { ReturnBook, ReturnHeader } from "./return-rules";
import { emptyReturnBook, lineAmounts } from "./return-rules";

export type W13Key = "A" | "B" | "C" | "Q";

export type W13Dataset = {
  key: W13Key;
  label: string;
  customerId: string;
  paid: number;
  orderId: string;
  shipmentId: string;
  invoiceId: string;
  arId: string;
  receiptId?: string;
};

export const W13_DATASETS: W13Dataset[] = [
  {
    key: "A",
    label: "A 尚未收款",
    customerId: "C002",
    paid: 0,
    orderId: "SO-W13-A",
    shipmentId: "SH-20261204-W13A",
    invoiceId: "DEMO-INV-W13A",
    arId: "AR-W13-A",
  },
  {
    key: "B",
    label: "B 部分收款",
    customerId: "C003",
    paid: 3000,
    orderId: "SO-W13-B",
    shipmentId: "SH-20261204-W13B",
    invoiceId: "DEMO-INV-W13B",
    arId: "AR-W13-B",
    receiptId: "DEMO-RCP-W13B",
  },
  {
    key: "C",
    label: "C 已全額收款",
    customerId: "C004",
    paid: 8820,
    orderId: "SO-W13-C",
    shipmentId: "SH-20261204-W13C",
    invoiceId: "DEMO-INV-W13C",
    arId: "AR-W13-C",
    receiptId: "DEMO-RCP-W13C",
  },
  {
    key: "Q",
    label: "Q 額度占用",
    customerId: "C005",
    paid: 0,
    orderId: "SO-W13-Q",
    shipmentId: "SH-20261204-W13Q",
    invoiceId: "DEMO-INV-W13Q",
    arId: "AR-W13-Q",
  },
];

export const W13_BY_KEY = Object.fromEntries(
  W13_DATASETS.map((d) => [d.key, d]),
) as Record<W13Key, W13Dataset>;

const CREATED = "2026-12-04T02:00:00.000Z";
const POSTED = "2026-12-04T03:00:00.000Z";
const RECEIPT_AT = "2026-12-06T03:00:00.000Z";

const LINES = [
  { no: 1, product: "P002", name: "日曬耶加雪菲", unit: "包", qty: 15, price: 600, disc: 10 },
  { no: 2, product: "P011", name: "峽灣小罐精品粉", unit: "罐", qty: 1, price: 300, disc: 0 },
] as const;

type Slice = {
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  financeAudits: FinanceAudit[];
};

function datasetSlice(ds: W13Dataset): Slice {
  const detailId = (n: number) => `SOD-W13-${ds.key}-${n}`;
  const resId = (n: number) => `RSV-W13-${ds.key}-${n}`;
  const order: SalesOrder = {
    Order_ID: ds.orderId,
    Order_Date: "2026-12-01",
    Customer_ID: ds.customerId,
    Order_Status: "Confirmed",
    Requested_Date: "2026-12-04",
    Promised_Date: "2026-12-04",
    Delivery_Agreed: true,
    Delivery_Date: "2026-12-04",
    Ship_To_Name: "門市收貨",
    Ship_To_Address: "台北市挪威咖啡示範路 13 號",
    Payment_Terms_Snapshot: W12_PAYMENT_TERMS,
    Subtotal: 8400,
    Tax_Rate: W12_TAX_RATE,
    Tax_Amount: 420,
    Total_Amount: 8820,
    Stock_Deducted: true,
    Notes: `第13週退貨情境 ${ds.label}`,
  };
  const orderDetails: SalesOrderDetail[] = LINES.map((l) => ({
    Detail_ID: detailId(l.no),
    Order_ID: ds.orderId,
    Product_ID: l.product,
    Product_Name_Snapshot: l.name,
    Unit_Snapshot: l.unit,
    Qty: l.qty,
    Unit_Price: l.price,
    Discount_Rate: l.disc,
    Line_Amount: Math.round(l.price * (1 - l.disc / 100)) * l.qty,
    Shipped_Qty: l.qty,
  }));
  const stockReservations: StockReservation[] = LINES.map((l) => ({
    Reserve_ID: resId(l.no),
    Order_ID: ds.orderId,
    Detail_ID: detailId(l.no),
    Product_ID: l.product,
    Warehouse_ID: WAREHOUSE_ID,
    Qty: l.qty,
    Is_Active: false,
    Created_At: CREATED,
    Released_At: POSTED,
    Consume_Reason: "shipment",
    Consumed_By_Shipment_ID: ds.shipmentId,
    Consumed_At: POSTED,
  }));
  const shipment: Shipment = {
    Shipment_ID: ds.shipmentId,
    Order_ID: ds.orderId,
    Warehouse_ID: WAREHOUSE_ID,
    Shipment_Date: "2026-12-04",
    Recipient: "門市收貨",
    Address_Snapshot: "台北市挪威咖啡示範路 13 號",
    Delivery_Method: "宅配",
    Carrier: "北歐快遞",
    Tracking_No: `NX-${ds.shipmentId.slice(-4)}`,
    Shipment_Status: "Posted",
    Delivery_Status: "Delivered",
    Posted_At: POSTED,
    Posted_By: "U001",
    Delivered_At: POSTED,
    Receipt_Note: "客戶已簽收",
    Notes: `退貨情境 ${ds.label}`,
    Created_At: CREATED,
    Created_By: "U002",
  };
  const shipmentDetails: ShipmentDetail[] = LINES.map((l) => ({
    Shipment_ID: ds.shipmentId,
    Line_No: l.no,
    Order_Line: detailId(l.no),
    Product_ID: l.product,
    Reservation_ID: resId(l.no),
    Product_Name_Snapshot: l.name,
    Unit_Snapshot: l.unit,
    Ship_Qty: l.qty,
  }));
  const invoice: Invoice = {
    Invoice_ID: ds.invoiceId,
    Order_ID: ds.orderId,
    Shipment_ID: ds.shipmentId,
    Customer_ID: ds.customerId,
    Currency: "TWD",
    Invoice_Date: "2026-12-04",
    Due_Date: "2026-12-11",
    Payment_Terms_Snapshot: W12_PAYMENT_TERMS,
    Subtotal: 8400,
    Tax_Rate: W12_TAX_RATE,
    Tax_Amount: 420,
    Total_Amount: 8820,
    Status: "Posted",
    Notes: `請款憑證 · ${ds.label}`,
    Created_At: CREATED,
    Created_By: "U002",
    Posted_At: POSTED,
    Posted_By: "U001",
  };
  const invoiceDetails: InvoiceDetail[] = LINES.map((l) => ({
    Invoice_ID: ds.invoiceId,
    Line_No: l.no,
    Product_ID: l.product,
    Product_Name_Snapshot: l.name,
    Unit_Snapshot: l.unit,
    Qty: l.qty,
    Unit_Price: l.price,
    Discount_Rate: l.disc,
    Line_Amount: Math.round(l.price * (1 - l.disc / 100)) * l.qty,
    Order_Detail_ID: detailId(l.no),
  }));
  const ar: ARItem = {
    AR_ID: ds.arId,
    Invoice_ID: ds.invoiceId,
    Order_ID: ds.orderId,
    Shipment_ID: ds.shipmentId,
    Customer_ID: ds.customerId,
    Currency: "TWD",
    Original_Amount: 8820,
    Due_Date: "2026-12-11",
    Invoice_Date: "2026-12-04",
    Status: ds.paid <= 0 ? "Open" : ds.paid >= 8820 ? "Paid" : "Partial",
    Created_At: POSTED,
  };
  const receipts: Receipt[] = [];
  const allocations: Allocation[] = [];
  const financeAudits: FinanceAudit[] = [
    {
      Audit_ID: `FA-W13-${ds.key}1`,
      Doc_Type: "Invoice",
      Doc_ID: ds.invoiceId,
      Action: "Post",
      After: JSON.stringify({ Status: "Posted", Total_Amount: 8820 }),
      Reason: "請款過帳",
      Actor: "U001",
      Actor_Name: "管理者甲",
      Role: "Admin",
      At: POSTED,
    },
  ];
  if (ds.receiptId && ds.paid > 0) {
    receipts.push({
      Receipt_ID: ds.receiptId,
      Customer_ID: ds.customerId,
      Currency: "TWD",
      Receipt_Date: "2026-12-06",
      Amount: ds.paid,
      Evidence_Ref: `BANK-20261206-${ds.key}`,
      Evidence_Note: ds.paid >= 8820 ? "全額收款" : `部分收款 ${ds.paid}`,
      Status: "Posted",
      Notes: "收款銷帳",
      Created_At: RECEIPT_AT,
      Created_By: "U002",
      Posted_At: RECEIPT_AT,
      Posted_By: "U001",
    });
    allocations.push({
      Receipt_ID: ds.receiptId,
      Line_No: 1,
      AR_ID: ds.arId,
      Allocated_Amount: ds.paid,
    });
    financeAudits.push({
      Audit_ID: `FA-W13-${ds.key}2`,
      Doc_Type: "Receipt",
      Doc_ID: ds.receiptId,
      Action: "Post",
      After: JSON.stringify({ Amount: ds.paid, AR_ID: ds.arId }),
      Reason: `收款銷帳 ${ds.paid}`,
      Actor: "U001",
      Actor_Name: "管理者甲",
      Role: "Admin",
      At: RECEIPT_AT,
    });
  }
  return {
    orders: [order],
    orderDetails,
    stockReservations,
    shipments: [shipment],
    shipmentDetails,
    deliveryLogs: [
      {
        Log_ID: `DL-W13-${ds.key}`,
        Shipment_ID: ds.shipmentId,
        From_Status: "Pending",
        To_Status: "Delivered",
        Reason: "客戶已簽收",
        At: POSTED,
        By_User_ID: "U001",
        By_User_Name: "管理者甲",
      },
    ],
    invoices: [invoice],
    invoiceDetails,
    arItems: [ar],
    receipts,
    allocations,
    financeAudits,
  };
}

function header(
  id: string,
  ds: W13Dataset,
  patch: Partial<ReturnHeader>,
): ReturnHeader {
  return {
    Return_ID: id,
    Customer_ID: ds.customerId,
    Order_ID: ds.orderId,
    Shipment_ID: ds.shipmentId,
    Invoice_ID: ds.invoiceId,
    AR_ID: ds.arId,
    Apply_Date: "2026-12-07",
    Reason: "寄錯品項",
    Handling: "Return",
    Approval_Status: "Draft",
    Logistics_Status: "NotStarted",
    Inspection_Status: "NotStarted",
    Stock_Status: "NotPosted",
    Disposition_Status: "None",
    Finance_Status: "NotPosted",
    Closed: false,
    Created_At: "2026-12-07T02:00:00.000Z",
    Created_By: "U002",
    Dataset: ds.key,
    ...patch,
  };
}

function p002Line(returnId: string, ds: W13Dataset, req: number, approved: number) {
  const amt = lineAmounts(approved || req, 600, 10, W12_TAX_RATE);
  return {
    Return_ID: returnId,
    Line_No: 1,
    Shipment_ID: ds.shipmentId,
    Shipment_Line_No: 1,
    Order_Detail_ID: `SOD-W13-${ds.key}-1`,
    Product_ID: "P002",
    Product_Name_Snapshot: "日曬耶加雪菲",
    Unit_Snapshot: "包",
    Shipped_Qty: 15,
    Request_Qty: req,
    Approved_Qty: approved,
    Unit_Price_Snapshot: 600,
    Discount_Rate_Snapshot: 10,
    Tax_Rate_Snapshot: W12_TAX_RATE,
    Approved_Net: amt.net,
    Approved_Tax: amt.tax,
    Approved_Total: amt.total,
  };
}

/** Q：已完成退貨 2（已結案）＋另一張待審核占用 3 → 可申請量 10 */
function quotaBook(): ReturnBook {
  const q = W13_BY_KEY.Q;
  const done = "RMA-20261205-901";
  const held = "RMA-20261206-902";
  const amt = lineAmounts(2, 600, 10, W12_TAX_RATE);
  const actor = { Actor: "U001", Actor_Name: "管理者甲", Role: "Admin" as const };
  return {
    headers: [
      header(done, q, {
        Apply_Date: "2026-12-05",
        Reason: "運送破損",
        Approval_Status: "Approved",
        Approved_At: "2026-12-05T03:00:00.000Z",
        Approved_By: "U001",
        Submitted_At: "2026-12-05T02:10:00.000Z",
        Submitted_By: "U002",
        Logistics_Status: "Received",
        Inspection_Status: "Confirmed",
        Stock_Status: "Posted",
        Finance_Status: "Posted",
        Closed: true,
        Closed_At: "2026-12-06T08:00:00.000Z",
        Closed_By: "U001",
        Created_At: "2026-12-05T02:00:00.000Z",
      }),
      header(held, q, {
        Apply_Date: "2026-12-06",
        Reason: "品質瑕疵",
        Approval_Status: "Submitted",
        Submitted_At: "2026-12-06T02:10:00.000Z",
        Submitted_By: "U002",
        Created_At: "2026-12-06T02:00:00.000Z",
      }),
    ],
    details: [p002Line(done, q, 2, 2), p002Line(held, q, 3, 0)],
    logistics: [
      {
        Return_Logistics_ID: "RL-901",
        Return_ID: done,
        Method: "物流取回",
        Carrier: "北歐快遞",
        Tracking_No: "NX-RT-901",
        Dispatched_At: "2026-12-05T04:00:00.000Z",
        Received_Date: "2026-12-06",
        Received_By: "U002",
        Evidence_Ref: "DEMO-POD-901",
      },
    ],
    inspections: [
      {
        Inspection_ID: "RI-901",
        Return_ID: done,
        Line_No: 1,
        Received_Qty: 2,
        Passed_Qty: 2,
        Pending_Qty: 0,
        Result_Note: "外箱壓痕，內袋完好",
        Inspector: "U002",
        Inspected_At: "2026-12-06T05:00:00.000Z",
        Confirmed_At: "2026-12-06T06:00:00.000Z",
        Confirmed_By: "U001",
        Stock_Move_ID: "SM-RT-901-1",
        Stock_Posted_At: "2026-12-06T06:10:00.000Z",
      },
    ],
    dispositions: [],
    credits: [
      {
        Credit_ID: "CA-901",
        Return_ID: done,
        AR_ID: q.arId,
        Invoice_ID: q.invoiceId,
        Net_Amount: amt.net,
        Tax_Amount: amt.tax,
        Total_Amount: amt.total,
        Status: "Posted",
        Posted_By: "U001",
        Posted_At: "2026-12-06T07:00:00.000Z",
      },
    ],
    refunds: [],
    audits: [
      { Audit_ID: "RA-901", Return_ID: done, Action: "送審（占用額度）", From: "Draft", To: "Submitted", Actor: "U002", Actor_Name: "業務乙", Role: "Staff", At: "2026-12-05T02:10:00.000Z" },
      { Audit_ID: "RA-902", Return_ID: done, Action: "核准（庫存不變）", From: "Submitted", To: "Approved", ...actor, At: "2026-12-05T03:00:00.000Z" },
      { Audit_ID: "RA-903", Return_ID: done, Action: "登錄退回物流 NX-RT-901", ...actor, At: "2026-12-05T04:00:00.000Z" },
      { Audit_ID: "RA-904", Return_ID: done, Action: "簽收到倉（進待驗區）", Actor: "U002", Actor_Name: "業務乙", Role: "Staff", At: "2026-12-06T04:00:00.000Z" },
      { Audit_ID: "RA-905", Return_ID: done, Action: "確認檢驗：合格 2、待處置 0", ...actor, At: "2026-12-06T06:00:00.000Z" },
      { Audit_ID: "RA-906", Return_ID: done, Action: "合格品入可售庫存 2", ...actor, At: "2026-12-06T06:10:00.000Z" },
      { Audit_ID: "RA-907", Return_ID: done, Action: `過帳模擬調整 ${amt.total}（未稅 ${amt.net}＋稅 ${amt.tax}）`, ...actor, At: "2026-12-06T07:00:00.000Z" },
      { Audit_ID: "RA-908", Return_ID: done, Action: "結案", ...actor, At: "2026-12-06T08:00:00.000Z" },
      { Audit_ID: "RA-909", Return_ID: held, Action: "送審（占用額度）", From: "Draft", To: "Submitted", Actor: "U002", Actor_Name: "業務乙", Role: "Staff", At: "2026-12-06T02:10:00.000Z" },
    ],
  };
}

/** 範例 CTA：A 待審核、B 運送中、C 員工草稿（供完整演練），加上 Q 的已結案與占用 */
export function week13DemoBook(): ReturnBook {
  const base = quotaBook();
  const a = W13_BY_KEY.A;
  const b = W13_BY_KEY.B;
  const c = W13_BY_KEY.C;
  const A = "RMA-20261207-001";
  const B = "RMA-20261207-002";
  const C = "RMA-20261208-003";
  const staff = { Actor: "U002", Actor_Name: "業務乙", Role: "Staff" as const };
  const admin = { Actor: "U001", Actor_Name: "管理者甲", Role: "Admin" as const };
  return {
    ...base,
    headers: [
      ...base.headers,
      header(A, a, {
        Approval_Status: "Submitted",
        Submitted_At: "2026-12-07T02:10:00.000Z",
        Submitted_By: "U002",
        Reason_Note: "客戶訂淺焙，收到日曬耶加雪菲 2 包",
      }),
      header(B, b, {
        Reason: "包裝受損",
        Reason_Note: "閥門袋破裂 2 包",
        Approval_Status: "Approved",
        Submitted_At: "2026-12-07T02:20:00.000Z",
        Submitted_By: "U002",
        Approved_At: "2026-12-07T03:00:00.000Z",
        Approved_By: "U001",
        Logistics_Status: "InTransit",
      }),
      header(C, c, {
        Apply_Date: "2026-12-08",
        Reason_Note: "兩包寄錯烘焙度；客戶已全額付款",
        Created_At: "2026-12-08T02:00:00.000Z",
      }),
    ],
    details: [
      ...base.details,
      p002Line(A, a, 2, 0),
      p002Line(B, b, 2, 2),
      p002Line(C, c, 2, 0),
    ],
    logistics: [
      ...base.logistics,
      {
        Return_Logistics_ID: "RL-001",
        Return_ID: B,
        Method: "物流取回",
        Carrier: "北歐快遞",
        Tracking_No: "NX-RT-1207B",
        Dispatched_At: "2026-12-07T05:00:00.000Z",
      },
    ],
    audits: [
      ...base.audits,
      { Audit_ID: "RA-001", Return_ID: A, Action: "建立草稿", To: "Draft", ...staff, At: "2026-12-07T02:00:00.000Z" },
      { Audit_ID: "RA-002", Return_ID: A, Action: "送審（占用額度）", From: "Draft", To: "Submitted", ...staff, At: "2026-12-07T02:10:00.000Z" },
      { Audit_ID: "RA-003", Return_ID: B, Action: "送審（占用額度）", From: "Draft", To: "Submitted", ...staff, At: "2026-12-07T02:20:00.000Z" },
      { Audit_ID: "RA-004", Return_ID: B, Action: "核准（庫存不變）", From: "Submitted", To: "Approved", ...admin, At: "2026-12-07T03:00:00.000Z" },
      { Audit_ID: "RA-005", Return_ID: B, Action: "登錄退回物流 NX-RT-1207B", From: "NotStarted", To: "InTransit", ...staff, At: "2026-12-07T05:00:00.000Z" },
      { Audit_ID: "RA-006", Return_ID: C, Action: "建立草稿", To: "Draft", ...staff, At: "2026-12-08T02:00:00.000Z" },
    ],
  };
}

export function week13LabBook(): ReturnBook {
  return quotaBook();
}

const W13_ORDER_IDS = new Set(W13_DATASETS.map((d) => d.orderId));
const W13_SHIP_IDS = new Set(W13_DATASETS.map((d) => d.shipmentId));
const W13_INV_IDS = new Set(W13_DATASETS.map((d) => d.invoiceId));
const W13_AR_IDS = new Set(W13_DATASETS.map((d) => d.arId));

/** P002 退貨前可售 11／保留 0／可用 11 */
export function applyWeek13OnHand(products: Product[]): Product[] {
  return products.map((p) => {
    if (p.Product_ID === "P002") return { ...p, On_Hand: 11 };
    if (p.Product_ID === "P011") return { ...p, On_Hand: 7 };
    return p;
  });
}

export function applyWeek13Sources<T extends {
  products: Product[];
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  stockMoves: StockMove[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  financeAudits: FinanceAudit[];
  returnBook: ReturnBook;
}>(state: T, book: ReturnBook = emptyReturnBook()): T {
  const slices = W13_DATASETS.map(datasetSlice);
  const all = <K extends keyof Slice>(k: K): Slice[K] =>
    slices.reduce<unknown[]>((acc, s) => acc.concat(s[k]), []) as Slice[K];
  const releasedReserves = state.stockReservations.map((r) =>
    r.Is_Active && (r.Product_ID === "P002" || r.Product_ID === "P011")
      ? {
          ...r,
          Is_Active: false,
          Released_At: r.Released_At ?? CREATED,
          Consume_Reason: r.Consume_Reason ?? ("cancel_release" as const),
        }
      : r,
  );
  return {
    ...state,
    products: applyWeek13OnHand(state.products),
    orders: [...state.orders.filter((o) => !W13_ORDER_IDS.has(o.Order_ID)), ...all("orders")],
    orderDetails: [
      ...state.orderDetails.filter((d) => !W13_ORDER_IDS.has(d.Order_ID)),
      ...all("orderDetails"),
    ],
    stockReservations: [
      ...releasedReserves.filter((r) => !W13_ORDER_IDS.has(r.Order_ID)),
      ...all("stockReservations"),
    ],
    stockMoves: state.stockMoves.filter((m) => !String(m.Move_ID).startsWith("SM-RT-")),
    shipments: [...state.shipments.filter((s) => !W13_SHIP_IDS.has(s.Shipment_ID)), ...all("shipments")],
    shipmentDetails: [
      ...state.shipmentDetails.filter((d) => !W13_SHIP_IDS.has(d.Shipment_ID)),
      ...all("shipmentDetails"),
    ],
    deliveryLogs: [
      ...state.deliveryLogs.filter((l) => !W13_SHIP_IDS.has(l.Shipment_ID)),
      ...all("deliveryLogs"),
    ],
    invoices: [...state.invoices.filter((i) => !W13_INV_IDS.has(i.Invoice_ID)), ...all("invoices")],
    invoiceDetails: [
      ...state.invoiceDetails.filter((d) => !W13_INV_IDS.has(d.Invoice_ID)),
      ...all("invoiceDetails"),
    ],
    arItems: [...state.arItems.filter((a) => !W13_AR_IDS.has(a.AR_ID)), ...all("arItems")],
    receipts: [
      ...state.receipts.filter((r) => !W13_DATASETS.some((d) => d.receiptId === r.Receipt_ID)),
      ...all("receipts"),
    ],
    allocations: [
      ...state.allocations.filter((a) => !W13_AR_IDS.has(a.AR_ID)),
      ...all("allocations"),
    ],
    financeAudits: [
      ...state.financeAudits.filter((a) => !String(a.Audit_ID).startsWith("FA-W13-")),
      ...all("financeAudits"),
    ],
    returnBook: book,
  };
}
