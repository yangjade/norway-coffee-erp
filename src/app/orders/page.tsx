"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Notice, PageHeader } from "@/components/Notice";
import { PageToolbar } from "@/components/OverflowMenu";
import { PaginationBar } from "@/components/PaginationBar";
import { StatusBadge } from "@/components/StatusBadge";
import { useToast } from "@/components/ToastProvider";
import { useApp } from "@/lib/app-context";
import { downloadCsv, rowsToCsv } from "@/lib/csv";
import { formatTwd } from "@/lib/format";
import { DEFAULT_PAGE_SIZE, paginate } from "@/lib/list-utils";
import { isLateDelivery, ORDER_STATUSES, statusLabelZh } from "@/lib/order-rules";
import type { OrderStatus } from "@/lib/types";
import { orderHref } from "@/lib/paths";

export default function OrdersPage() {
  const { orders, customers, customerName, simLoadError } = useApp();
  const { pushToast } = useToast();
  const [q, setQ] = useState("");
  const [customerId, setCustomerId] = useState("all");
  const [status, setStatus] = useState<"all" | OrderStatus>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const customerOptions = useMemo(
    () =>
      [...customers].sort((a, b) =>
        a.Customer_ID.localeCompare(b.Customer_ID),
      ),
    [customers],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return [...orders]
      .filter((o) => {
        if (status !== "all" && o.Order_Status !== status) return false;
        if (customerId !== "all" && o.Customer_ID !== customerId) return false;
        if (dateFrom && o.Order_Date < dateFrom) return false;
        if (dateTo && o.Order_Date > dateTo) return false;
        if (!needle) return true;
        return (
          o.Order_ID.toLowerCase().includes(needle) ||
          (o.Quote_ID || "").toLowerCase().includes(needle) ||
          customerName(o.Customer_ID).toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => b.Order_Date.localeCompare(a.Order_Date));
  }, [orders, q, status, customerId, dateFrom, dateTo, customerName]);

  const { pageRows, page: safePage, pageCount, total } = paginate(
    filtered,
    page,
    DEFAULT_PAGE_SIZE,
  );

  function clearFilters() {
    setQ("");
    setCustomerId("all");
    setStatus("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  }

  function exportCsv() {
    const csv = rowsToCsv(
      ["訂單編號", "客戶", "訂單日期", "狀態", "含稅總額", "來源報價"],
      filtered.map((o) => [
        o.Order_ID,
        customerName(o.Customer_ID),
        o.Order_Date,
        statusLabelZh(o.Order_Status),
        o.Total_Amount,
        o.Quote_ID || "",
      ]),
    );
    downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, csv);
    pushToast({ tone: "success", message: `已匯出 CSV（${filtered.length} 筆）` });
  }

  return (
    <div className="space-y-5 animate-rise" data-simplify="orders-v19">
      <PageHeader
        title="訂單"
        description="草稿 → 已確認 → 已取消"
        actions={
          <PageToolbar
            primary={
              <Link href="/quote-to-order/" className="btn-primary text-sm">
                報價轉單
              </Link>
            }
            secondary={[
              { id: "csv", label: "匯出 CSV", onSelect: exportCsv },
              { id: "quotes", label: "報價列表", href: "/quotations/" },
              { id: "history", label: "歷史訂單", href: "/orders/history/" },
            ]}
          />
        }
      />

      {simLoadError ? (
        <Notice kind="error" title="載入失敗">
          請至設定匯入備份，或重設為預設資料。
        </Notice>
      ) : (
        <>
          <div className="filter-bar panel !items-end gap-3 px-4 py-3">
            <label className="block min-w-[10rem] flex-1 space-y-1">
              <span className="text-[11px] text-[var(--muted)]">搜尋</span>
              <input
                className="field w-full"
                placeholder="訂單編號、客戶、報價"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[var(--muted)]">狀態</span>
              <select
                className="field"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as "all" | OrderStatus);
                  setPage(1);
                }}
              >
                <option value="all">全部</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {statusLabelZh(s)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="btn-ghost text-xs"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              {filtersOpen ? "收合進階" : "進階篩選"}
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={clearFilters}>
              清除
            </button>
          </div>

          {filtersOpen && (
            <div className="filter-bar panel !items-end gap-3 px-4 py-3">
              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--muted)]">客戶</span>
                <select
                  className="field min-w-[9rem]"
                  value={customerId}
                  onChange={(e) => {
                    setCustomerId(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">全部客戶</option>
                  {customerOptions.map((c) => (
                    <option key={c.Customer_ID} value={c.Customer_ID}>
                      {c.Customer_Name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--muted)]">日期起</span>
                <input
                  type="date"
                  className="field"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--muted)]">迄</span>
                <input
                  type="date"
                  className="field"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
            </div>
          )}

          <p className="text-sm text-[var(--muted)]">
            共 <span className="font-medium text-[var(--ink)]">{total}</span> 筆
          </p>

          <div className="table-shell table-dense">
            <table>
              <thead>
                <tr>
                  <th>訂單編號</th>
                  <th>客戶</th>
                  <th>訂單日期</th>
                  <th>狀態</th>
                  <th>含稅總額</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                      沒有符合條件的訂單
                    </td>
                  </tr>
                ) : (
                  pageRows.map((o) => {
                    const late = isLateDelivery(o);
                    return (
                      <tr key={o.Order_ID}>
                        <td>
                          <Link
                            href={orderHref(o.Order_ID)}
                            className="font-mono text-xs text-[var(--brand)] underline"
                          >
                            {o.Order_ID}
                          </Link>
                          {late && (
                            <span className="ml-1 text-[10px] text-[var(--danger)]">
                              晚交
                            </span>
                          )}
                        </td>
                        <td>{customerName(o.Customer_ID)}</td>
                        <td className="tabular-nums">{o.Order_Date}</td>
                        <td>
                          <StatusBadge status={o.Order_Status} />
                        </td>
                        <td className="tabular-nums">
                          NT$ {formatTwd(o.Total_Amount)}
                        </td>
                        <td>
                          <Link
                            href={orderHref(o.Order_ID)}
                            className="btn-ghost px-2 py-1 text-xs"
                          >
                            詳情
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <PaginationBar
            page={safePage}
            pageCount={pageCount}
            total={total}
            pageSize={DEFAULT_PAGE_SIZE}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
