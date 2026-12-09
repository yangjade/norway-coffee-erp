/** 靜態匯出預先產生的商品路徑（≥100） */
export function productStaticIds(max = 150): string[] {
  return Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    return `P${String(n).padStart(3, "0")}`;
  });
}

/** 靜態匯出預先產生的報價路徑（≥100，含課堂種子） */
export function quoteStaticIds(max = 150): string[] {
  const numbered = Array.from({ length: max }, (_, i) => {
    const n = i + 1;
    return `Q${String(n).padStart(3, "0")}`;
  });
  const extras = [
    "QT-20261118-001",
    "QT-20261118-002",
    "QW8-EXP",
    ...Array.from({ length: 40 }, (_, i) => {
      const n = i + 1;
      return `QT-20261209-${String(n).padStart(3, "0")}`;
    }),
  ];
  return Array.from(new Set([...numbered, ...extras]));
}
