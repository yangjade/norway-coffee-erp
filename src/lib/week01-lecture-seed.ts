/**
 * 第1週／課間練習3：投影片 5–10 完整交易結果（首次開啟即可見）
 * - C001 嘉藥企業／王小明／月結30天
 * - P001 商品A @500／件；期初 100 → 出貨 20 → 現有 80
 * - SO-001：C001+P001×20 未稅 10,000；已確認＋已出貨一次
 * - 庫存異動：期初 +100、出貨 −20
 * - 其他示範資料不得再占用 P001
 */
import type {
  Customer,
  Product,
  SalesOrder,
  SalesOrderDetail,
  Shipment,
  ShipmentDetail,
  StockMove,
  StockReservation,
} from "./types";
import { WAREHOUSE_ID } from "./types";

export const W01_ORDER_ID = "SO-001";
export const W01_DETAIL_ID = "D-W01-001";
export const W01_SHIP_ID = "SH-W01-001";
export const W01_RESERVE_ID = "RV-W01-001";
export const W01_MOVE_OPEN = "M-W01-OPEN";
export const W01_MOVE_SHIP = "M-W01-SHIP";
export const W01_BUSINESS_DATE = "2026-12-16";

const TAX_RATE = 0.05;
const QTY = 20;
const UNIT_PRICE = 500;
const SUBTOTAL = QTY * UNIT_PRICE; // 10000
const TAX = Math.round(SUBTOTAL * TAX_RATE);
const TOTAL = SUBTOTAL + TAX;

export const W01_C001: Customer = {
  Customer_ID: "C001",
  Customer_Name: "嘉藥企業",
  Customer_Type: "企業",
  Phone: "06-2000-0101",
  Email: "buyer@cnyu-demo.tw",
  Payment_Terms: "月結30天",
  Credit_Limit: 50000,
  Is_Active: true,
  Notes: "課間練習3／第1週驗收；投影片示範客戶",
  Contact: "王小明",
  Created_At: "2026-09-01T02:00:00.000Z",
  Updated_At: "2026-12-16T02:00:00.000Z",
};

export const W01_P001_BASE: Omit<Product, "On_Hand"> = {
  Product_ID: "P001",
  Product_Name: "商品A",
  Category: "咖啡豆",
  Unit: "件",
  List_Price: 500,
  Cost: 250,
  Is_Active: true,
  Description:
    "課間練習3：期初100→訂20出貨後庫存80；示範單據勿再占用本 SKU",
};

type W01Slice = {
  customers: Customer[];
  products: Product[];
  orders: SalesOrder[];
  orderDetails: SalesOrderDetail[];
  stockMoves: StockMove[];
  stockReservations: StockReservation[];
  shipments: Shipment[];
  shipmentDetails: ShipmentDetail[];
};

function upsertBy<T>(
  list: T[],
  key: keyof T & string,
  id: string,
  row: T,
): T[] {
  const i = list.findIndex((x) => String((x as Record<string, unknown>)[key]) === id);
  if (i >= 0) {
    const next = list.slice();
    next[i] = { ...list[i], ...row };
    return next;
  }
  return [...list, row];
}

function stripOtherP001Usage<T extends { Product_ID?: string }>(rows: T[]): T[] {
  return rows.filter((r) => r.Product_ID !== "P001");
}

/** 套用／修復投影片 5–10 結果；可對舊 localStorage migration 呼叫 */
export function applyWeek01LectureDemo<T extends W01Slice>(state: T): T {
  const customers = upsertBy(state.customers, "Customer_ID", "C001", {
    ...W01_C001,
  });

  // 移除其他單據對 P001 的占用，再寫入 W01 完整鏈
  let orderDetails = stripOtherP001Usage(state.orderDetails).filter(
    (d) => d.Order_ID !== W01_ORDER_ID && d.Detail_ID !== W01_DETAIL_ID,
  );
  let stockMoves = stripOtherP001Usage(state.stockMoves).filter(
    (m) => m.Move_ID !== W01_MOVE_OPEN && m.Move_ID !== W01_MOVE_SHIP,
  );
  let stockReservations = (state.stockReservations || []).filter(
    (r) =>
      r.Product_ID !== "P001" &&
      r.Reserve_ID !== W01_RESERVE_ID &&
      r.Order_ID !== W01_ORDER_ID,
  );
  let shipmentDetails = stripOtherP001Usage(
    state.shipmentDetails || [],
  ).filter((d) => d.Shipment_ID !== W01_SHIP_ID);
  let shipments = (state.shipments || []).filter(
    (s) => s.Shipment_ID !== W01_SHIP_ID && s.Order_ID !== W01_ORDER_ID,
  );
  let orders = (state.orders || []).filter((o) => o.Order_ID !== W01_ORDER_ID);

  const order: SalesOrder = {
    Order_ID: W01_ORDER_ID,
    Order_Date: W01_BUSINESS_DATE,
    Customer_ID: "C001",
    Order_Status: "Confirmed",
    Requested_Date: W01_BUSINESS_DATE,
    Promised_Date: W01_BUSINESS_DATE,
    Delivery_Agreed: true,
    Ship_To_Name: "嘉藥企業",
    Ship_To_Address: "台南市嘉藥路 1 號（課間練習收貨）",
    Payment_Terms_Snapshot: "月結30天",
    Notes: "投影片 5–10：C001+P001×20 未稅 10,000；已確認並出貨",
    Subtotal: SUBTOTAL,
    Tax_Rate: TAX_RATE,
    Tax_Amount: TAX,
    Total_Amount: TOTAL,
    Stock_Deducted: true,
  };
  orders = [...orders, order];

  const detail: SalesOrderDetail = {
    Detail_ID: W01_DETAIL_ID,
    Order_ID: W01_ORDER_ID,
    Product_ID: "P001",
    Product_Name_Snapshot: "商品A",
    Unit_Snapshot: "件",
    Qty: QTY,
    Unit_Price: UNIT_PRICE,
    Discount_Rate: 0,
    Line_Amount: SUBTOTAL,
    Shipped_Qty: QTY,
  };
  orderDetails = [...orderDetails, detail];

  const reservation: StockReservation = {
    Reserve_ID: W01_RESERVE_ID,
    Order_ID: W01_ORDER_ID,
    Detail_ID: W01_DETAIL_ID,
    Product_ID: "P001",
    Warehouse_ID: WAREHOUSE_ID,
    Qty: QTY,
    Is_Active: false,
    Created_At: `${W01_BUSINESS_DATE}T01:00:00.000Z`,
    Consume_Reason: "shipment",
    Consumed_By_Shipment_ID: W01_SHIP_ID,
    Consumed_At: `${W01_BUSINESS_DATE}T03:00:00.000Z`,
  };
  stockReservations = [...stockReservations, reservation];

  const shipment: Shipment = {
    Shipment_ID: W01_SHIP_ID,
    Order_ID: W01_ORDER_ID,
    Warehouse_ID: WAREHOUSE_ID,
    Shipment_Date: W01_BUSINESS_DATE,
    Recipient: "王小明／嘉藥企業",
    Address_Snapshot: "台南市嘉藥路 1 號（課間練習收貨）",
    Delivery_Method: "宅配",
    Carrier: "黑貓宅急便",
    Tracking_No: "W01-TRACK-001",
    Shipment_Status: "Posted",
    Delivery_Status: "InTransit",
    Posted_At: `${W01_BUSINESS_DATE}T03:00:00.000Z`,
    Posted_By: "管理者甲",
    Notes: "課間練習：僅出貨一次；重出／超量應拒絕",
    Created_At: `${W01_BUSINESS_DATE}T02:00:00.000Z`,
    Created_By: "U001",
  };
  shipments = [...shipments, shipment];

  const shipDetail: ShipmentDetail = {
    Shipment_ID: W01_SHIP_ID,
    Line_No: 1,
    Order_Line: W01_DETAIL_ID,
    Product_ID: "P001",
    Reservation_ID: W01_RESERVE_ID,
    Product_Name_Snapshot: "商品A",
    Unit_Snapshot: "件",
    Ship_Qty: QTY,
  };
  shipmentDetails = [...shipmentDetails, shipDetail];

  const openMove: StockMove = {
    Move_ID: W01_MOVE_OPEN,
    Product_ID: "P001",
    Warehouse_ID: WAREHOUSE_ID,
    Move_Type: "期初",
    Qty: 100,
    Status: "Posted",
    Source_Doc_ID: "OP-P001",
    Reason: "期初",
    Move_Date: W01_BUSINESS_DATE,
    Posted_At: `${W01_BUSINESS_DATE}T00:30:00.000Z`,
    Note: "P001 商品A 期初庫存 +100",
  };
  const shipMove: StockMove = {
    Move_ID: W01_MOVE_SHIP,
    Product_ID: "P001",
    Warehouse_ID: WAREHOUSE_ID,
    Move_Type: "出貨扣庫",
    Qty: -QTY,
    Status: "Posted",
    Source_Doc_ID: W01_SHIP_ID,
    Source_Line_No: 1,
    Reason: "出貨扣庫",
    Ref_Order_ID: W01_ORDER_ID,
    Move_Date: W01_BUSINESS_DATE,
    Posted_At: `${W01_BUSINESS_DATE}T03:00:00.000Z`,
    Note: `出貨 ${W01_SHIP_ID} 扣帳 −${QTY}`,
  };
  stockMoves = [...stockMoves, openMove, shipMove];

  // P001 現有量固定 80（期初100−出貨20）；勿被其他異動改寫
  let products = state.products.map((p) =>
    p.Product_ID === "P001"
      ? { ...p, ...W01_P001_BASE, On_Hand: 80 }
      : p,
  );
  if (!products.some((p) => p.Product_ID === "P001")) {
    products = [...products, { ...W01_P001_BASE, On_Hand: 80 }];
  }

  return {
    ...state,
    customers,
    products,
    orders,
    orderDetails,
    stockMoves,
    stockReservations,
    shipments,
    shipmentDetails,
  };
}
