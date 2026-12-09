/** 千分位（zh-TW）；金額一律整數顯示 */
export function formatTwd(amount: number): string {
  return new Intl.NumberFormat("zh-TW", {
    style: "decimal",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatQty(qty: number): string {
  return new Intl.NumberFormat("zh-TW", {
    maximumFractionDigits: 2,
  }).format(qty);
}
