export type Role = "Admin" | "Staff";

/** 第 8 週訂單狀態（講義）：Draft → Confirmed → Cancelled */
export type OrderStatus = "Draft" | "Confirmed" | "Cancelled";

/** 客戶分類（本週枚舉） */
export type CustomerType = "零售" | "批發" | "企業";

/** 付款條件（本週枚舉） */
export type PaymentTerms = "現結" | "月結30天";

/** 報價狀態（第 7 週） */
export type QuoteStatus =
  | "Draft"
  | "Sent"
  | "Accepted"
  | "Rejected"
  | "Expired";

/** 咖啡產業商品分類 */
export type ProductCategory =
  | "咖啡豆"
  | "濾掛"
  | "飲品"
  | "甜點"
  | "飲品原料"
  | "禮盒";

export interface Customer {
  Customer_ID: string;
  Customer_Name: string;
  Customer_Type: CustomerType;
  Phone: string;
  Email: string;
  Payment_Terms: PaymentTerms;
  Credit_Limit: number;
  Is_Active: boolean;
  Notes: string;
  /** 相容舊樣本／顯示用聯絡人（選填） */
  Contact?: string;
  Created_At?: string;
  Updated_At?: string;
}

/**
 * 產品主檔（第 7 週）
 * List_Price＝目前參考售價；Cost＝內部成本；
 * Quotation_Detail.Unit_Price＝報價當下快照（不可回寫）。
 */
export interface Product {
  Product_ID: string;
  Product_Name: string;
  Category: string;
  Unit: string;
  List_Price: number;
  Cost: number;
  /** 現有庫存快取（＝已過帳實體異動加總；第 10 週單倉 WH01） */
  On_Hand: number;
  /** 安全庫存警示門檻（非負整數；不從可用量再扣） */
  Safety_Stock?: number;
  /** 盤點短少等異常：暫停新保留／一般出庫 */
  Hold_Allocation?: boolean;
  Is_Active: boolean;
  Description: string;
  Created_At?: string;
  Updated_At?: string;
}

export interface SalesOrder {
  Order_ID: string;
  Order_Date: string;
  Customer_ID: string;
  Order_Status: OrderStatus;
  /** 來源報價（第 8 週轉單） */
  Quote_ID?: string;
  /** 客戶期望交貨日 */
  Requested_Date: string;
  /** 公司承諾交貨日 */
  Promised_Date: string;
  /** 承諾晚於期望時之改期同意 */
  Delivery_Agreed: boolean;
  Delivery_Agree_Note?: string;
  Ship_To_Name?: string;
  Ship_To_Address?: string;
  Payment_Terms_Snapshot?: string;
  Notes?: string;
  Subtotal: number;
  Tax_Rate: number;
  Tax_Amount: number;
  Total_Amount: number;
  /**
   * 相容舊欄位：單一日交期（讀取時可映射到 Promised_Date）
   * @deprecated 請用 Requested_Date / Promised_Date
   */
  Delivery_Date?: string;
  /** 第 10／11 週：出貨才扣庫（確認訂單不扣） */
  Stock_Deducted?: boolean;
  Cancel_Reason?: string;
  Reopen_Reason?: string;
}

export interface SalesOrderDetail {
  Detail_ID: string;
  Order_ID: string;
  Product_ID: string;
  Product_Name_Snapshot: string;
  Unit_Snapshot: string;
  Qty: number;
  /** 成交單價快照（鎖定） */
  Unit_Price: number;
  /** 折扣率 0–100 */
  Discount_Rate: number;
  /** 折後未稅額（整數） */
  Line_Amount: number;
  /** 第 11 週：累計已出貨量（過帳後更新） */
  Shipped_Qty?: number;
  /** @deprecated 舊乘數折扣；遷移用 */
  Discount?: number;
  Subtotal?: number;
}

export interface OrderAuditEntry {
  Audit_ID: string;
  Order_ID: string;
  At: string;
  User_ID: string;
  User_Name: string;
  Action: string;
  Reason?: string;
  Before?: string;
  After?: string;
}

export interface Quotation {
  Quote_ID: string;
  Customer_ID: string;
  Quote_Date: string;
  Valid_Until: string;
  Status: QuoteStatus;
  Discount_Amount: number;
  Tax_Rate: number;
  Subtotal: number;
  Tax_Amount: number;
  Total: number;
  Notes?: string;
  Created_At?: string;
  Updated_At?: string;
}

export interface QuotationDetail {
  Quote_ID: string;
  Line_No: number;
  Product_ID: string;
  Product_Name_Snapshot: string;
  Qty: number;
  /** 報價當時單價快照（≠ 主檔 List_Price） */
  Unit_Price: number;
  /** 折扣率 0–100（第 8 週轉單帶入） */
  Discount_Rate?: number;
  Line_Amount: number;
  Unit_Snapshot?: string;
}

export interface AppUser {
  User_ID: string;
  User_Name: string;
  Role: Role;
  Is_Active: boolean;
}

/** Staff 可寫入的客戶欄位 */
export type CustomerStaffWritable = Pick<
  Customer,
  "Customer_Name" | "Customer_Type" | "Phone" | "Email" | "Notes" | "Contact"
>;

/** Admin 可額外寫入的信控／啟用欄位（表單可傳字串額度，由規則層解析） */
export type CustomerAdminWritable = {
  Payment_Terms: PaymentTerms;
  Credit_Limit: number | string;
  Is_Active: boolean;
};

export type CustomerCreateInput = CustomerStaffWritable &
  Partial<CustomerAdminWritable> & {
    /** 選填；空白則自動流水號。第1週驗收可指定 C001 */
    Customer_ID?: string;
  };

export type CustomerUpdateInput = Partial<
  CustomerStaffWritable & CustomerAdminWritable
>;

/** Staff 產品：可新增；修改僅名稱／說明 */
export type ProductStaffWritable = Pick<
  Product,
  "Product_Name" | "Description" | "Category" | "Unit"
>;

export type ProductAdminWritable = {
  List_Price: number | string;
  Cost: number | string;
  Is_Active: boolean;
};

export type ProductCreateInput = ProductStaffWritable &
  Partial<ProductAdminWritable> & {
    /** 選填；空白則自動流水號。第1週驗收可指定 P001 */
    Product_ID?: string;
    /** 選填期初現有量（建立時過帳「期初」異動） */
    Opening_Stock?: number | string;
  };

export type ProductUpdateInput = Partial<
  ProductStaffWritable & ProductAdminWritable
>;

export type QuotationDetailInput = {
  Product_ID: string;
  Qty: number;
  /** Admin 可覆寫；Staff 建立時強制用 List_Price */
  Unit_Price?: number;
  Discount_Rate?: number;
};

export type QuotationCreateInput = {
  Customer_ID: string;
  Quote_Date: string;
  Valid_Until: string;
  Discount_Amount?: number | string;
  Notes?: string;
  lines: QuotationDetailInput[];
};

export type QuotationUpdateInput = {
  Quote_Date?: string;
  Valid_Until?: string;
  Discount_Amount?: number | string;
  Notes?: string;
  lines?: QuotationDetailInput[];
};

/** 單一教學倉 */
export const WAREHOUSE_ID = "WH01" as const;
export type WarehouseId = typeof WAREHOUSE_ID;

/** 庫存異動類型（第 10／11 週） */
export type StockMoveType =
  | "期初"
  | "入庫"
  | "出庫"
  | "盤點調整"
  | "更正"
  | "出貨扣庫"
  | "Sales_Shipment"
  | "取消還原"
  | "手動調整"
  | "退貨入庫";

/** 第 11 週：出貨單過帳狀態 */
export type ShipmentStatus = "Draft" | "Posted" | "Cancelled";

/** 第 11 週：物流狀態（與過帳／收款分開） */
export type DeliveryStatus =
  | "Pending"
  | "InTransit"
  | "Delivered"
  | "Exception";

/** 第 11 週：履約狀態（由已出貨量推算） */
export type FulfillmentStatus = "Unshipped" | "Shipped";

export type DeliveryMethod = "宅配" | "自取";

/** 出貨表頭 Shipment */
export interface Shipment {
  Shipment_ID: string;
  Order_ID: string;
  Warehouse_ID: WarehouseId;
  /** 實際離倉日 */
  Shipment_Date: string;
  Recipient: string;
  Address_Snapshot: string;
  Delivery_Method: DeliveryMethod;
  Carrier?: string;
  Tracking_No?: string;
  Shipment_Status: ShipmentStatus;
  Delivery_Status: DeliveryStatus;
  Posted_At?: string;
  Posted_By?: string;
  Notes?: string;
  Delivered_At?: string;
  Receipt_Note?: string;
  Exception_Note?: string;
  Exception_At?: string;
  Exception_By?: string;
  Created_At: string;
  Created_By: string;
  Updated_At?: string;
}

/** 出貨明細 Shipment_Detail */
export interface ShipmentDetail {
  Shipment_ID: string;
  Line_No: number;
  /** 對應訂單明細 Detail_ID */
  Order_Line: string;
  Product_ID: string;
  Reservation_ID: string;
  Product_Name_Snapshot: string;
  Unit_Snapshot: string;
  Ship_Qty: number;
}

/** 物流狀態歷程 */
export interface DeliveryStatusLog {
  Log_ID: string;
  Shipment_ID: string;
  From_Status: DeliveryStatus;
  To_Status: DeliveryStatus;
  Reason?: string;
  Tracking_No_Before?: string;
  Tracking_No_After?: string;
  At: string;
  By_User_ID: string;
  By_User_Name: string;
}

/** @deprecated 相容舊 Reason 欄位 */
export type StockMoveReason = StockMoveType;

export type StockMoveStatus = "Draft" | "Posted";

export type StockAlert = "正常" | "低庫存" | "缺貨";

/** 庫存異動（第 10 週：草稿不過帳；過帳後才計入現有量） */
export interface StockMove {
  Move_ID: string;
  Product_ID: string;
  Warehouse_ID?: WarehouseId;
  Move_Type?: StockMoveType;
  /**
   * 有正負號數量：入庫／盤盈／期初為正；出庫／盤虧為負。
   * 草稿階段亦存簽署後數量（類型決定正負），不可為 0。
   */
  Qty: number;
  Status?: StockMoveStatus;
  Source_Doc_ID?: string;
  Source_Line_No?: number;
  Reason: StockMoveReason;
  Ref_Order_ID?: string;
  Move_Date: string;
  Posted_At?: string;
  Note?: string;
  Handled_By?: string;
  Reversal_Of?: string;
  /** 盤點：實盤量 */
  Counted_Qty?: number;
  /** 盤點：過帳前帳載現有量 */
  Book_On_Hand?: number;
}

/** 訂單保留紀錄（僅有效列計入保留量） */
export interface StockReservation {
  Reserve_ID: string;
  Order_ID: string;
  Detail_ID: string;
  Product_ID: string;
  Warehouse_ID: WarehouseId;
  Qty: number;
  Is_Active: boolean;
  Created_At: string;
  Released_At?: string;
  /** 第 11 週：出貨消耗 vs 取消釋放 */
  Consume_Reason?: "shipment" | "cancel_release";
  Consumed_By_Shipment_ID?: string;
  Consumed_At?: string;
}

/** 應收狀態（第 12 週；非營所稅） */
export type ReceivableStatus = "未收" | "部分收款" | "已結清" | "已作廢";

/** @deprecated 舊簡化應收；第 12 週請用 ARItem + Invoice */
export interface Receivable {
  AR_ID: string;
  Order_ID: string;
  Customer_ID: string;
  Invoice_Date: string;
  Amount: number;
  Paid_Amount: number;
  Status: ReceivableStatus;
  Notes?: string;
}

/** @deprecated 舊簡化收款；第 12 週請用 Receipt + Allocation */
export interface Payment {
  Payment_ID: string;
  AR_ID: string;
  Pay_Date: string;
  Amount: number;
  Note?: string;
}

/** 第 12 週：模擬發票／請款狀態（DEMO，非電子發票） */
export type InvoiceStatus = "Draft" | "Posted" | "Void";

/** 第 12 週：應收付款狀態（由有效銷帳推算） */
export type ARPayStatus = "Open" | "Partial" | "Paid" | "Void";

/** 第 12 週：收款單狀態 */
export type ReceiptStatus = "Draft" | "Posted" | "Void";

/** 模擬發票／請款憑證 Invoice（DEMO 前綴） */
export interface Invoice {
  Invoice_ID: string;
  Order_ID: string;
  Shipment_ID: string;
  Customer_ID: string;
  Currency: "TWD";
  Invoice_Date: string;
  Due_Date: string;
  Payment_Terms_Snapshot: string;
  Subtotal: number;
  Tax_Rate: number;
  Tax_Amount: number;
  Total_Amount: number;
  Status: InvoiceStatus;
  Notes?: string;
  Created_At: string;
  Created_By: string;
  Posted_At?: string;
  Posted_By?: string;
  Void_Reason?: string;
}

/** 請款明細（成交快照，不可由請款頁改價） */
export interface InvoiceDetail {
  Invoice_ID: string;
  Line_No: number;
  Product_ID: string;
  Product_Name_Snapshot: string;
  Unit_Snapshot: string;
  Qty: number;
  Unit_Price: number;
  Discount_Rate: number;
  Line_Amount: number;
  Order_Detail_ID?: string;
}

/** 應收帳款 AR_Item（一張 Posted Invoice 唯一一筆） */
export interface ARItem {
  AR_ID: string;
  Invoice_ID: string;
  Order_ID: string;
  Shipment_ID: string;
  Customer_ID: string;
  Currency: "TWD";
  Original_Amount: number;
  Due_Date: string;
  Invoice_Date: string;
  Status: ARPayStatus;
  Created_At: string;
}

/** 收款單 Receipt（模擬入帳證據，非銀行實際入帳） */
export interface Receipt {
  Receipt_ID: string;
  Customer_ID: string;
  Currency: "TWD";
  Receipt_Date: string;
  Amount: number;
  Evidence_Ref: string;
  Evidence_Note?: string;
  Status: ReceiptStatus;
  Notes?: string;
  Created_At: string;
  Created_By: string;
  Posted_At?: string;
  Posted_By?: string;
  Void_Reason?: string;
}

/** 銷帳分配 Allocation（本週每張收款一列，沖一張同客戶同幣別 AR） */
export interface Allocation {
  Receipt_ID: string;
  Line_No: number;
  AR_ID: string;
  Allocated_Amount: number;
}

/** 財務稽核 Finance_Audit */
export interface FinanceAudit {
  Audit_ID: string;
  Doc_Type: "Invoice" | "AR" | "Receipt" | "Allocation";
  Doc_ID: string;
  Action: string;
  Before?: string;
  After?: string;
  Reason?: string;
  Actor: string;
  Actor_Name: string;
  Role: Role;
  At: string;
}
