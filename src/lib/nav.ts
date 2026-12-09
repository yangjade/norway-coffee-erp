export type NavItem = {
  href: string;
  label: string;
  adminOnly?: boolean;
  hint?: string;
};

export type NavGroup = {
  id: string;
  label: string;
  /** 預設收合（「更多」） */
  collapsed?: boolean;
  items: NavItem[];
};

/**
 * 側欄：主要五項展開；其餘收進「更多」
 * 訂單、出貨、應收與收款、退貨與售後、報表
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    id: "primary",
    label: "營運",
    items: [
      { href: "/orders", label: "訂單" },
      { href: "/shipping", label: "出貨" },
      { href: "/receivables", label: "應收與收款" },
      { href: "/returns", label: "退貨與售後" },
      { href: "/#reports", label: "報表" },
    ],
  },
  {
    id: "more",
    label: "更多",
    collapsed: true,
    items: [
      { href: "/", label: "主頁總覽" },
      { href: "/products", label: "產品主檔" },
      { href: "/products/pricing", label: "價格設定" },
      { href: "/customers", label: "客戶主檔" },
      { href: "/quotations", label: "報價單" },
      { href: "/orders/history", label: "歷史訂單" },
      { href: "/quote-to-order", label: "報價轉訂單" },
      { href: "/inventory", label: "庫存查詢與設定" },
      { href: "/inventory/documents", label: "庫存單據" },
      { href: "/inventory/moves", label: "庫存異動紀錄" },
      { href: "/inventory/reservations", label: "訂單保留紀錄" },
      { href: "/settings", label: "設定", adminOnly: true },
    ],
  },
];

export const APP_VERSION = "v1.9";
export const APP_VERSION_NOTE = "商業版面精簡 · 行動 RWD";

export const BREADCRUMB_LABELS: Record<string, string> = {
  "": "主頁",
  customers: "客戶主檔",
  products: "產品主檔",
  pricing: "價格設定",
  quotations: "報價單",
  orders: "訂單",
  history: "歷史訂單",
  "quote-to-order": "報價轉訂單",
  inventory: "庫存查詢與設定",
  documents: "庫存單據",
  moves: "異動紀錄",
  reservations: "訂單保留",
  shipping: "出貨",
  receivables: "應收與收款",
  returns: "退貨與售後",
  settings: "設定",
  login: "登入",
  new: "新增",
  edit: "編輯",
};

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/" || pathname === "";
  if (href.includes("#")) {
    const base = href.split("#")[0] || "/";
    return pathname === base || pathname === `${base}/` || pathname === "/";
  }
  const base = href.split("#")[0];
  if (base === "/orders") {
    return (
      (pathname === "/orders" || pathname === "/orders/") &&
      !pathname.includes("/history")
    );
  }
  if (base === "/inventory") {
    return (
      (pathname === "/inventory" ||
        pathname === "/inventory/" ||
        pathname.startsWith("/inventory?")) &&
      !pathname.includes("/documents") &&
      !pathname.includes("/moves") &&
      !pathname.includes("/reservations")
    );
  }
  return pathname === base || pathname.startsWith(`${base}/`);
}

export function buildBreadcrumbs(
  pathname: string,
): { href: string; label: string }[] {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/") {
    return [{ href: "/", label: "主頁" }];
  }
  const parts = clean.split("/").filter(Boolean);
  const crumbs: { href: string; label: string }[] = [
    { href: "/", label: "主頁" },
  ];
  let acc = "";
  for (const part of parts) {
    acc += `/${part}`;
    const known = BREADCRUMB_LABELS[part];
    crumbs.push({
      href: `${acc}/`,
      label: known ?? part,
    });
  }
  return crumbs;
}
