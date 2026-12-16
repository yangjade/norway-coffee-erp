/**
 * 第 12 週獨立後付教學副本（挪威的咖啡）
 * - Lab（驗收）：已過帳出貨、財務空白 → T01 起點
 * - Demo（載入範例 CTA）：請款已過帳 8820、收款 3000、未收 5820、草稿請款、可再建請款出貨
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
import {
  W12_BUSINESS_DATE,
  W12_DUE_DATE,
  W12_PAYMENT_TERMS,
  W12_TAX_RATE,
} from "./finance-rules";

export const W12_ORDER_ID = "SO-W12-AR";
export const W12_SHIPMENT_ID = "SH-20261202-001";
export const W12_DETAIL_P002 = "SOD-W12-001";
export const W12_DETAIL_P011 = "SOD-W12-002";
export const W12_RES_P002 = "RSV-W12-001";
export const W12_RES_P011 = "RSV-W12-002";

/** 課堂範例：已請款＋部分收款 */
export const W12_DEMO_ORDER = "SO-W12-DEM";
export const W12_DEMO_SHIP = "SH-20261202-DEM";
export const W12_DEMO_INV = "DEMO-INV-001";
export const W12_DEMO_AR = "AR-W12-001";
export const W12_DEMO_RCP = "DEMO-RCP-001";

/** 草稿請款範例 */
export const W12_DRAFT_ORDER = "SO-W12-DFT";
export const W12_DRAFT_SHIP = "SH-20261202-DFT";
export const W12_DRAFT_INV = "DEMO-INV-002";

/** 尚可「從已過帳出貨建立請款」 */
export const W12_READY_ORDER = "SO-W12-RDY";
export const W12_READY_SHIP = "SH-20261202-RDY";

const CREATED = "2026-12-02T02:00:00.000Z";
const POSTED = "2026-12-02T03:00:00.000Z";

export type Week12SeedSlice = {
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  stockMoves: StockMove[];
  invoices: Invoice[];
  invoiceDetails: InvoiceDetail[];
  arItems: ARItem[];
  receipts: Receipt[];
  allocations: Allocation[];
  financeAudits: FinanceAudit[];
};

export function applyWeek12OnHand(products: Product[]): Product[] {
  return products.map((p) => {
    if (p.Product_ID === "P002") return { ...p, On_Hand: 11 };
    if (p.Product_ID === "P011") return { ...p, On_Hand: 7 };
    return p;
  });
}

function coffeeLines(
  orderId: string,
  d1: string,
  d2: string,
): SalesOrderDetail[] {
  return [
    {
      Detail_ID: d1,
      Order_ID: orderId,
      Product_ID: "P002",
      Product_Name_Snapshot: "日曬耶加雪菲",
      Unit_Snapshot: "包",
      Qty: 15,
      Unit_Price: 600,
      Discount_Rate: 10,
      Line_Amount: 8100,
      Shipped_Qty: 15,
    },
    {
      Detail_ID: d2,
      Order_ID: orderId,
      Product_ID: "P011",
      Product_Name_Snapshot: "峽灣小罐精品粉",
      Unit_Snapshot: "罐",
      Qty: 1,
      Unit_Price: 300,
      Discount_Rate: 0,
      Line_Amount: 300,
      Shipped_Qty: 1,
    },
  ];
}

function postPayOrder(
  orderId: string,
  notes: string,
): SalesOrder {
  return {
    Order_ID: orderId,
    Order_Date: "2026-12-01",
    Customer_ID: "C001",
    Order_Status: "Confirmed",
    Requested_Date: "2026-12-02",
    Promised_Date: "2026-12-02",
    Delivery_Agreed: true,
    Delivery_Date: "2026-12-02",
    Ship_To_Name: "峽灣門市收貨",
    Ship_To_Address: "台北市挪威咖啡示範路 12 號",
    Payment_Terms_Snapshot: W12_PAYMENT_TERMS,
    Subtotal: 8400,
    Tax_Rate: W12_TAX_RATE,
    Tax_Amount: 420,
    Total_Amount: 8820,
    Stock_Deducted: true,
    Notes: notes,
  };
}

function postedShip(
  shipId: string,
  orderId: string,
  note: string,
): Shipment {
  return {
    Shipment_ID: shipId,
    Order_ID: orderId,
    Warehouse_ID: WAREHOUSE_ID,
    Shipment_Date: "2026-12-02",
    Recipient: "峽灣門市收貨",
    Address_Snapshot: "台北市挪威咖啡示範路 12 號",
    Delivery_Method: "宅配",
    Carrier: "教學物流",
    Tracking_No: `DEMO-${shipId}`,
    Shipment_Status: "Posted",
    Delivery_Status: "Delivered",
    Posted_At: POSTED,
    Posted_By: "U001",
    Delivered_At: POSTED,
    Receipt_Note: "已送達（物流≠收款）",
    Notes: note,
    Created_At: CREATED,
    Created_By: "U002",
  };
}

function shipDetails(
  shipId: string,
  d1: string,
  d2: string,
  r1: string,
  r2: string,
): ShipmentDetail[] {
  return [
    {
      Shipment_ID: shipId,
      Line_No: 1,
      Order_Line: d1,
      Product_ID: "P002",
      Reservation_ID: r1,
      Product_Name_Snapshot: "日曬耶加雪菲",
      Unit_Snapshot: "包",
      Ship_Qty: 15,
    },
    {
      Shipment_ID: shipId,
      Line_No: 2,
      Order_Line: d2,
      Product_ID: "P011",
      Reservation_ID: r2,
      Product_Name_Snapshot: "峽灣小罐精品粉",
      Unit_Snapshot: "罐",
      Ship_Qty: 1,
    },
  ];
}

function reserves(
  orderId: string,
  shipId: string,
  d1: string,
  d2: string,
  r1: string,
  r2: string,
): StockReservation[] {
  return [
    {
      Reserve_ID: r1,
      Order_ID: orderId,
      Detail_ID: d1,
      Product_ID: "P002",
      Warehouse_ID: WAREHOUSE_ID,
      Qty: 15,
      Is_Active: false,
      Created_At: CREATED,
      Released_At: POSTED,
      Consume_Reason: "shipment",
      Consumed_By_Shipment_ID: shipId,
      Consumed_At: POSTED,
    },
    {
      Reserve_ID: r2,
      Order_ID: orderId,
      Detail_ID: d2,
      Product_ID: "P011",
      Warehouse_ID: WAREHOUSE_ID,
      Qty: 1,
      Is_Active: false,
      Created_At: CREATED,
      Released_At: POSTED,
      Consume_Reason: "shipment",
      Consumed_By_Shipment_ID: shipId,
      Consumed_At: POSTED,
    },
  ];
}

function invoiceDetailsFor(
  invoiceId: string,
  d1: string,
  d2: string,
): InvoiceDetail[] {
  return [
    {
      Invoice_ID: invoiceId,
      Line_No: 1,
      Product_ID: "P002",
      Product_Name_Snapshot: "日曬耶加雪菲",
      Unit_Snapshot: "包",
      Qty: 15,
      Unit_Price: 600,
      Discount_Rate: 10,
      Line_Amount: 8100,
      Order_Detail_ID: d1,
    },
    {
      Invoice_ID: invoiceId,
      Line_No: 2,
      Product_ID: "P011",
      Product_Name_Snapshot: "峽灣小罐精品粉",
      Unit_Snapshot: "罐",
      Qty: 1,
      Unit_Price: 300,
      Discount_Rate: 0,
      Line_Amount: 300,
      Order_Detail_ID: d2,
    },
  ];
}

/** 驗收起點：僅已過帳出貨，財務空白 */
export function week12FinanceLabSlice(): Week12SeedSlice {
  const orders = [
    postPayOrder(
      W12_ORDER_ID,
      "W12 驗收起點：出貨後請款、到期 2026/12/09。尚未請款。",
    ),
  ];
  const orderDetails = coffeeLines(
    W12_ORDER_ID,
    W12_DETAIL_P002,
    W12_DETAIL_P011,
  );
  const stockReservations = reserves(
    W12_ORDER_ID,
    W12_SHIPMENT_ID,
    W12_DETAIL_P002,
    W12_DETAIL_P011,
    W12_RES_P002,
    W12_RES_P011,
  );
  const shipments = [
    postedShip(W12_SHIPMENT_ID, W12_ORDER_ID, "W12 完整已過帳出貨，可供請款"),
  ];
  const shipmentDetails = shipDetails(
    W12_SHIPMENT_ID,
    W12_DETAIL_P002,
    W12_DETAIL_P011,
    W12_RES_P002,
    W12_RES_P011,
  );
  return {
    orders,
    orderDetails,
    stockReservations,
    shipments,
    shipmentDetails,
    deliveryLogs: [
      {
        Log_ID: "DL-W12-001",
        Shipment_ID: W12_SHIPMENT_ID,
        From_Status: "Pending",
        To_Status: "Delivered",
        Reason: "送達（不代表已收款）",
        At: POSTED,
        By_User_ID: "U001",
        By_User_Name: "管理員",
      },
    ],
    stockMoves: [
      {
        Move_ID: "SM-W12-001",
        Product_ID: "P002",
        Warehouse_ID: WAREHOUSE_ID,
        Move_Type: "Sales_Shipment",
        Qty: -15,
        Status: "Posted",
        Source_Doc_ID: W12_SHIPMENT_ID,
        Source_Line_No: 1,
        Reason: "出貨扣庫",
        Ref_Order_ID: W12_ORDER_ID,
        Move_Date: "2026-12-02",
        Posted_At: POSTED,
        Note: "W12 出貨扣庫 P002×15",
        Handled_By: "U001",
      },
      {
        Move_ID: "SM-W12-002",
        Product_ID: "P011",
        Warehouse_ID: WAREHOUSE_ID,
        Move_Type: "Sales_Shipment",
        Qty: -1,
        Status: "Posted",
        Source_Doc_ID: W12_SHIPMENT_ID,
        Source_Line_No: 2,
        Reason: "出貨扣庫",
        Ref_Order_ID: W12_ORDER_ID,
        Move_Date: "2026-12-02",
        Posted_At: POSTED,
        Note: "W12 出貨扣庫 P011×1",
        Handled_By: "U001",
      },
    ],
    invoices: [],
    invoiceDetails: [],
    arItems: [],
    receipts: [],
    allocations: [],
    financeAudits: [],
  };
}

/**
 * 課堂「載入第12週範例」密度：
 * - DEMO-INV-001 Posted + AR 8820 + 收款 3000 → 未收 5820（到期 12/09；As_Of 12/10 逾期）
 * - DEMO-INV-002 Draft 請款草稿
 * - SH-…-RDY 已過帳出貨、尚未請款 →「從已過帳出貨建立請款」
 */
export function week12FinanceDemoSlice(): Week12SeedSlice {
  const demD1 = "SOD-W12-DEM-1";
  const demD2 = "SOD-W12-DEM-2";
  const demR1 = "RSV-W12-DEM-1";
  const demR2 = "RSV-W12-DEM-2";
  const dftD1 = "SOD-W12-DFT-1";
  const dftD2 = "SOD-W12-DFT-2";
  const dftR1 = "RSV-W12-DFT-1";
  const dftR2 = "RSV-W12-DFT-2";
  const rdyD1 = "SOD-W12-RDY-1";
  const rdyD2 = "SOD-W12-RDY-2";
  const rdyR1 = "RSV-W12-RDY-1";
  const rdyR2 = "RSV-W12-RDY-2";

  const orders = [
    postPayOrder(
      W12_DEMO_ORDER,
      "範例：已請款 8,820、已收 3,000、未收 5,820；到期 12/09。",
    ),
    postPayOrder(
      W12_DRAFT_ORDER,
      "範例：請款草稿（尚未過帳、無 AR）。",
    ),
    postPayOrder(
      W12_READY_ORDER,
      "範例：已過帳出貨、尚未請款 → 可按「從已過帳出貨建立請款」。",
    ),
  ];

  const orderDetails = [
    ...coffeeLines(W12_DEMO_ORDER, demD1, demD2),
    ...coffeeLines(W12_DRAFT_ORDER, dftD1, dftD2),
    ...coffeeLines(W12_READY_ORDER, rdyD1, rdyD2),
  ];

  const stockReservations = [
    ...reserves(W12_DEMO_ORDER, W12_DEMO_SHIP, demD1, demD2, demR1, demR2),
    ...reserves(W12_DRAFT_ORDER, W12_DRAFT_SHIP, dftD1, dftD2, dftR1, dftR2),
    ...reserves(W12_READY_ORDER, W12_READY_SHIP, rdyD1, rdyD2, rdyR1, rdyR2),
  ];

  const shipments = [
    postedShip(W12_DEMO_SHIP, W12_DEMO_ORDER, "已請款＋部分收款示範"),
    postedShip(W12_DRAFT_SHIP, W12_DRAFT_ORDER, "請款草稿來源出貨"),
    postedShip(W12_READY_SHIP, W12_READY_ORDER, "可建立新請款草稿"),
  ];

  const shipmentDetails = [
    ...shipDetails(W12_DEMO_SHIP, demD1, demD2, demR1, demR2),
    ...shipDetails(W12_DRAFT_SHIP, dftD1, dftD2, dftR1, dftR2),
    ...shipDetails(W12_READY_SHIP, rdyD1, rdyD2, rdyR1, rdyR2),
  ];

  const invoices: Invoice[] = [
    {
      Invoice_ID: W12_DEMO_INV,
      Order_ID: W12_DEMO_ORDER,
      Shipment_ID: W12_DEMO_SHIP,
      Customer_ID: "C001",
      Currency: "TWD",
      Invoice_Date: "2026-11-20",
      Due_Date: "2026-11-28",
      Payment_Terms_Snapshot: W12_PAYMENT_TERMS,
      Subtotal: 8400,
      Tax_Rate: W12_TAX_RATE,
      Tax_Amount: 420,
      Total_Amount: 8820,
      Status: "Posted",
      Notes: "請款憑證 · 已過帳",
      Created_At: CREATED,
      Created_By: "U002",
      Posted_At: POSTED,
      Posted_By: "U001",
    },
    {
      Invoice_ID: W12_DRAFT_INV,
      Order_ID: W12_DRAFT_ORDER,
      Shipment_ID: W12_DRAFT_SHIP,
      Customer_ID: "C001",
      Currency: "TWD",
      Invoice_Date: "2026-12-01",
      Due_Date: "2026-12-08",
      Payment_Terms_Snapshot: W12_PAYMENT_TERMS,
      Subtotal: 8400,
      Tax_Rate: W12_TAX_RATE,
      Tax_Amount: 420,
      Total_Amount: 8820,
      Status: "Draft",
      Notes: "請款草稿（尚未建立 AR）",
      Created_At: CREATED,
      Created_By: "U002",
    },
  ];

  const invoiceDetails: InvoiceDetail[] = [
    ...invoiceDetailsFor(W12_DEMO_INV, demD1, demD2),
    ...invoiceDetailsFor(W12_DRAFT_INV, dftD1, dftD2),
  ];

  const arItems: ARItem[] = [
    {
      AR_ID: W12_DEMO_AR,
      Invoice_ID: W12_DEMO_INV,
      Order_ID: W12_DEMO_ORDER,
      Shipment_ID: W12_DEMO_SHIP,
      Customer_ID: "C001",
      Currency: "TWD",
      Original_Amount: 8820,
      Due_Date: "2026-11-28",
      Invoice_Date: "2026-11-20",
      Status: "Partial",
      Created_At: POSTED,
    },
  ];

  const receipts: Receipt[] = [
    {
      Receipt_ID: W12_DEMO_RCP,
      Customer_ID: "C001",
      Currency: "TWD",
      Receipt_Date: "2026-11-25",
      Amount: 3000,
      Evidence_Ref: "BANK-20261125-01",
      Evidence_Note: "部分收款 3,000",
      Status: "Posted",
      Notes: "收款銷帳",
      Created_At: CREATED,
      Created_By: "U002",
      Posted_At: POSTED,
      Posted_By: "U001",
    },
  ];

  const allocations: Allocation[] = [
    {
      Receipt_ID: W12_DEMO_RCP,
      Line_No: 1,
      AR_ID: W12_DEMO_AR,
      Allocated_Amount: 3000,
    },
  ];

  const financeAudits: FinanceAudit[] = [
    {
      Audit_ID: "FA-W12-0001",
      Doc_Type: "Invoice",
      Doc_ID: W12_DEMO_INV,
      Action: "Post",
      After: JSON.stringify({ Status: "Posted", Total_Amount: 8820 }),
      Reason: "請款過帳",
      Actor: "U001",
      Actor_Name: "管理者甲",
      Role: "Admin",
      At: POSTED,
    },
    {
      Audit_ID: "FA-W12-0002",
      Doc_Type: "Receipt",
      Doc_ID: W12_DEMO_RCP,
      Action: "Post",
      After: JSON.stringify({
        Amount: 3000,
        Evidence_Ref: "BANK-20261125-01",
        AR_ID: W12_DEMO_AR,
      }),
      Reason: "部分收款銷帳 3,000",
      Actor: "U001",
      Actor_Name: "管理者甲",
      Role: "Admin",
      At: POSTED,
    },
  ];

  return {
    orders,
    orderDetails,
    stockReservations,
    shipments,
    shipmentDetails,
    deliveryLogs: [],
    stockMoves: [],
    invoices,
    invoiceDetails,
    arItems,
    receipts,
    allocations,
    financeAudits,
  };
}

const W12_ORDER_IDS = new Set([
  W12_ORDER_ID,
  W12_DEMO_ORDER,
  W12_DRAFT_ORDER,
  W12_READY_ORDER,
]);
const W12_SHIP_IDS = new Set([
  W12_SHIPMENT_ID,
  W12_DEMO_SHIP,
  W12_DRAFT_SHIP,
  W12_READY_SHIP,
]);

function mergeSlice<T extends {
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  stockMoves: StockMove[];
  products: Product[];
  invoices?: Invoice[];
  invoiceDetails?: InvoiceDetail[];
  arItems?: ARItem[];
  receipts?: Receipt[];
  allocations?: Allocation[];
  financeAudits?: FinanceAudit[];
}>(state: T, slice: Week12SeedSlice): T {
  const clearedReserves = state.stockReservations
    .filter((r) => !W12_ORDER_IDS.has(r.Order_ID))
    .map((r) =>
      r.Is_Active && (r.Product_ID === "P002" || r.Product_ID === "P011")
        ? {
            ...r,
            Is_Active: false,
            Released_At: r.Released_At ?? "2026-12-02T02:30:00.000Z",
            Consume_Reason: r.Consume_Reason ?? ("cancel_release" as const),
          }
        : r,
    );

  return {
    ...state,
    products: applyWeek12OnHand(state.products),
    orders: [
      ...state.orders.filter((o) => !W12_ORDER_IDS.has(o.Order_ID)),
      ...slice.orders,
    ],
    orderDetails: [
      ...state.orderDetails.filter((d) => !W12_ORDER_IDS.has(d.Order_ID)),
      ...slice.orderDetails,
    ],
    stockReservations: [...clearedReserves, ...slice.stockReservations],
    shipments: [
      ...state.shipments.filter((s) => !W12_SHIP_IDS.has(s.Shipment_ID)),
      ...slice.shipments,
    ],
    shipmentDetails: [
      ...state.shipmentDetails.filter((d) => !W12_SHIP_IDS.has(d.Shipment_ID)),
      ...slice.shipmentDetails,
    ],
    deliveryLogs: [
      ...state.deliveryLogs.filter((l) => !W12_SHIP_IDS.has(l.Shipment_ID)),
      ...slice.deliveryLogs,
    ],
    stockMoves: [
      ...state.stockMoves.filter(
        (m) => !String(m.Move_ID).startsWith("SM-W12-"),
      ),
      ...slice.stockMoves,
    ],
    invoices: slice.invoices,
    invoiceDetails: slice.invoiceDetails,
    arItems: slice.arItems,
    receipts: slice.receipts,
    allocations: slice.allocations,
    financeAudits: slice.financeAudits,
  };
}

/** CTA：載入課堂密度範例（8820／3000／5820） */
export function applyWeek12FinanceDemo<T extends {
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  stockMoves: StockMove[];
  products: Product[];
  invoices?: Invoice[];
  invoiceDetails?: InvoiceDetail[];
  arItems?: ARItem[];
  receipts?: Receipt[];
  allocations?: Allocation[];
  financeAudits?: FinanceAudit[];
}>(state: T): T {
  return mergeSlice(state, week12FinanceDemoSlice());
}

/** 驗收 T01 起點：財務空白 */
export function applyWeek12FinanceLab<T extends {
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
  deliveryLogs: DeliveryStatusLog[];
  stockMoves: StockMove[];
  products: Product[];
  invoices?: Invoice[];
  invoiceDetails?: InvoiceDetail[];
  arItems?: ARItem[];
  receipts?: Receipt[];
  allocations?: Allocation[];
  financeAudits?: FinanceAudit[];
}>(state: T): T {
  return mergeSlice(state, week12FinanceLabSlice());
}

export { W12_BUSINESS_DATE, W12_DUE_DATE, W12_PAYMENT_TERMS };
