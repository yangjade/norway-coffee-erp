/**
 * 第 12 週獨立後付教學副本（挪威的咖啡）
 * 金額對齊老師：未稅 8400＋稅 420＝8820；庫存起點 P002 11/0/11、P011 7/0/7
 * 不覆寫原 SO-B「匯款後出貨」歷史。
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

/** 合併／覆寫產品現有量至出貨後起點（請款收款全程不改庫存） */
export function applyWeek12OnHand(products: Product[]): Product[] {
  return products.map((p) => {
    if (p.Product_ID === "P002") return { ...p, On_Hand: 11 };
    if (p.Product_ID === "P011") return { ...p, On_Hand: 7 };
    return p;
  });
}

export function week12FinanceDemoSlice(): Week12SeedSlice {
  const orders: SalesOrder[] = [
    {
      Order_ID: W12_ORDER_ID,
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
      Notes:
        "W12 獨立後付副本：出貨後請款、到期 2026/12/09。虛構教學情境，非原 SO-B。",
    },
  ];

  const orderDetails: SalesOrderDetail[] = [
    {
      Detail_ID: W12_DETAIL_P002,
      Order_ID: W12_ORDER_ID,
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
      Detail_ID: W12_DETAIL_P011,
      Order_ID: W12_ORDER_ID,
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

  const stockReservations: StockReservation[] = [
    {
      Reserve_ID: W12_RES_P002,
      Order_ID: W12_ORDER_ID,
      Detail_ID: W12_DETAIL_P002,
      Product_ID: "P002",
      Warehouse_ID: WAREHOUSE_ID,
      Qty: 15,
      Is_Active: false,
      Created_At: CREATED,
      Released_At: POSTED,
      Consume_Reason: "shipment",
      Consumed_By_Shipment_ID: W12_SHIPMENT_ID,
      Consumed_At: POSTED,
    },
    {
      Reserve_ID: W12_RES_P011,
      Order_ID: W12_ORDER_ID,
      Detail_ID: W12_DETAIL_P011,
      Product_ID: "P011",
      Warehouse_ID: WAREHOUSE_ID,
      Qty: 1,
      Is_Active: false,
      Created_At: CREATED,
      Released_At: POSTED,
      Consume_Reason: "shipment",
      Consumed_By_Shipment_ID: W12_SHIPMENT_ID,
      Consumed_At: POSTED,
    },
  ];

  const shipments: Shipment[] = [
    {
      Shipment_ID: W12_SHIPMENT_ID,
      Order_ID: W12_ORDER_ID,
      Warehouse_ID: WAREHOUSE_ID,
      Shipment_Date: "2026-12-02",
      Recipient: "峽灣門市收貨",
      Address_Snapshot: "台北市挪威咖啡示範路 12 號",
      Delivery_Method: "宅配",
      Carrier: "教學物流",
      Tracking_No: "DEMO-W12-TRACK",
      Shipment_Status: "Posted",
      Delivery_Status: "Delivered",
      Posted_At: POSTED,
      Posted_By: "U001",
      Delivered_At: POSTED,
      Receipt_Note: "已送達（物流≠收款）",
      Notes: "W12 完整已過帳出貨，可供請款",
      Created_At: CREATED,
      Created_By: "U002",
    },
  ];

  const shipmentDetails: ShipmentDetail[] = [
    {
      Shipment_ID: W12_SHIPMENT_ID,
      Line_No: 1,
      Order_Line: W12_DETAIL_P002,
      Product_ID: "P002",
      Reservation_ID: W12_RES_P002,
      Product_Name_Snapshot: "日曬耶加雪菲",
      Unit_Snapshot: "包",
      Ship_Qty: 15,
    },
    {
      Shipment_ID: W12_SHIPMENT_ID,
      Line_No: 2,
      Order_Line: W12_DETAIL_P011,
      Product_ID: "P011",
      Reservation_ID: W12_RES_P011,
      Product_Name_Snapshot: "峽灣小罐精品粉",
      Unit_Snapshot: "罐",
      Ship_Qty: 1,
    },
  ];

  const deliveryLogs: DeliveryStatusLog[] = [
    {
      Log_ID: "DL-W12-001",
      Shipment_ID: W12_SHIPMENT_ID,
      From_Status: "Pending",
      To_Status: "InTransit",
      Reason: "交運",
      At: "2026-12-02T04:00:00.000Z",
      By_User_ID: "U001",
      By_User_Name: "管理員",
    },
    {
      Log_ID: "DL-W12-002",
      Shipment_ID: W12_SHIPMENT_ID,
      From_Status: "InTransit",
      To_Status: "Delivered",
      Reason: "送達（不代表已收款）",
      At: POSTED,
      By_User_ID: "U001",
      By_User_Name: "管理員",
    },
  ];

  const stockMoves: StockMove[] = [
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
  ];

  return {
    orders,
    orderDetails,
    stockReservations,
    shipments,
    shipmentDetails,
    deliveryLogs,
    stockMoves,
    invoices: [],
    invoiceDetails: [],
    arItems: [],
    receipts: [],
    allocations: [],
    financeAudits: [],
  };
}

/** 把 W12 切片併入現有狀態（同 ID 覆寫；庫存調至 11/0/11、7/0/7） */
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
  const slice = week12FinanceDemoSlice();
  const stripOrder = (id: string) => id !== W12_ORDER_ID;
  const stripShip = (id: string) => id !== W12_SHIPMENT_ID;

  // W12 起點要求 P002／P011 保留量為 0；解除其他單對兩品的有效保留（不改其歷史出貨）
  const clearedReserves = state.stockReservations
    .filter((r) => stripOrder(r.Order_ID))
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
      ...state.orders.filter((o) => stripOrder(o.Order_ID)),
      ...slice.orders,
    ],
    orderDetails: [
      ...state.orderDetails.filter((d) => stripOrder(d.Order_ID)),
      ...slice.orderDetails,
    ],
    stockReservations: [...clearedReserves, ...slice.stockReservations],
    shipments: [
      ...state.shipments.filter((s) => stripShip(s.Shipment_ID)),
      ...slice.shipments,
    ],
    shipmentDetails: [
      ...state.shipmentDetails.filter((d) => stripShip(d.Shipment_ID)),
      ...slice.shipmentDetails,
    ],
    deliveryLogs: [
      ...state.deliveryLogs.filter((l) => stripShip(l.Shipment_ID)),
      ...slice.deliveryLogs,
    ],
    stockMoves: [
      ...state.stockMoves.filter(
        (m) =>
          m.Source_Doc_ID !== W12_SHIPMENT_ID &&
          !String(m.Move_ID).startsWith("SM-W12-"),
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

export { W12_BUSINESS_DATE, W12_DUE_DATE, W12_PAYMENT_TERMS };
