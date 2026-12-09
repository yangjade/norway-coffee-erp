import {
  W11_ORDER_DV,
  W11_ORDER_EX,
  W11_ORDER_IT,
  W11_ORDER_READY,
  W11_ORDER_SOB,
} from "./week11-shipping-seed";
import { W12_ORDER_ID } from "./week12-finance-seed";

/** 靜態匯出預先產生的訂單路徑（≥100，含種子 ID，Pages 可直連） */
export function orderStaticIds(max = 150): string[] {
  const numbered = Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    return `SO${String(n).padStart(3, "0")}`;
  });
  const dated = Array.from({ length: 40 }, (_, i) => {
    const n = i + 1;
    return `SO-20261209-${String(n).padStart(3, "0")}`;
  });
  const datedNov = Array.from({ length: 30 }, (_, i) => {
    const n = i + 1;
    return `SO-20261118-${String(n).padStart(3, "0")}`;
  });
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
  return Array.from(new Set([...numbered, ...dated, ...datedNov, ...extras]));
}
