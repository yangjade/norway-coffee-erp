import {
  W11_ORDER_DV,
  W11_ORDER_EX,
  W11_ORDER_IT,
  W11_ORDER_READY,
  W11_ORDER_SOB,
} from "./week11-shipping-seed";
import { W12_ORDER_ID } from "./week12-finance-seed";

/** 靜態匯出預先產生的訂單路徑（種子／舊連結；新單請走 /orders/view/?id=） */
export function orderStaticIds(max = 150): string[] {
  const numbered = Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    return `SO${String(n).padStart(3, "0")}`;
  });
  const dated = Array.from({ length: 80 }, (_, i) => {
    const n = i + 1;
    return `SO-20261209-${String(n).padStart(3, "0")}`;
  });
  const datedNov = Array.from({ length: 80 }, (_, i) => {
    const n = i + 1;
    return `SO-20261118-${String(n).padStart(3, "0")}`;
  });
  // 滾動近 14 天日期前綴，降低「今日新單」直連舊路徑 404 機率
  const rolling: string[] = [];
  const now = new Date();
  for (let d = 0; d < 14; d++) {
    const dt = new Date(now);
    dt.setDate(now.getDate() - d);
    const ymd = dt.toISOString().slice(0, 10).replace(/-/g, "");
    for (let n = 1; n <= 60; n++) {
      rolling.push(`SO-${ymd}-${String(n).padStart(3, "0")}`);
    }
  }
  const extras = [
    W11_ORDER_READY,
    W11_ORDER_SOB,
    W11_ORDER_IT,
    W11_ORDER_DV,
    W11_ORDER_EX,
    W12_ORDER_ID,
    "SO-W13-A",
    "SO-W13-B",
    "SO-W13-C",
    "SO-W13-Q",
  ];
  return Array.from(
    new Set([...numbered, ...dated, ...datedNov, ...rolling, ...extras]),
  );
}
