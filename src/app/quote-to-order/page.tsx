"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Notice, PageHeader } from "@/components/Notice";
import { PageToolbar } from "@/components/OverflowMenu";
import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import { orderAlreadyFromQuote } from "@/lib/order-rules";
import { addDays, statusLabel, todayLocalDate } from "@/lib/quotation-rules";
import { orderHref } from "@/lib/paths";

export default function QuoteToOrderPage() {
  const router = useRouter();
  const {
    quotations,
    quotationDetails,
    orders,
    customers,
    products,
    convertAcceptedQuote,
    customerName,
    hydrated,
  } = useApp();
  const [flash, setFlash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const asOf = todayLocalDate();

  const candidates = useMemo(
    () =>
      [...quotations].sort((a, b) => b.Quote_Date.localeCompare(a.Quote_Date)),
    [quotations],
  );

  function handleConvert(quoteId: string) {
    setFlash(null);
    setError(null);
    const requested = addDays(asOf, 5);
    const result = convertAcceptedQuote(quoteId, {
      asOfDate: asOf,
      requestedDate: requested,
      promisedDate: requested,
    });
    if (!result.ok || !result.order) {
      setError(result.message ?? "轉單失敗");
      return;
    }
    setFlash(result.message ?? "已轉單");
    router.push(orderHref(result.order.Order_ID));
  }

  if (!hydrated) {
    return (
      <div className="space-y-4">
        <PageHeader title="報價轉訂單" />
        <Notice kind="info">載入中…</Notice>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-rise" data-simplify="quote-to-order-v19">
      <PageHeader
        title="報價轉訂單"
        description="已接受且未逾期的報價可轉成草稿訂單"
        actions={
          <PageToolbar
            primary={
              <Link href="/quotations/new/" className="btn-primary text-sm">
                新增報價
              </Link>
            }
            secondary={[
              { id: "orders", label: "訂單列表", href: "/orders/" },
              { id: "quotes", label: "報價列表", href: "/quotations/" },
            ]}
          />
        }
      />

      {flash && <Notice kind="info">{flash}</Notice>}
      {error && (
        <Notice kind="error" title="無法轉單">
          {error}
        </Notice>
      )}

      <div className="table-shell">
        <table>
          <thead>
            <tr>
              <th>報價單</th>
              <th>客戶</th>
              <th>有效至</th>
              <th>狀態</th>
              <th>總額</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {candidates.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[var(--muted)]">
                  尚無報價
                </td>
              </tr>
            ) : (
              candidates.map((q) => {
                const linked = orderAlreadyFromQuote(orders, q.Quote_ID);
                const expired = q.Valid_Until < asOf || q.Status === "Expired";
                const cust = customers.find((c) => c.Customer_ID === q.Customer_ID);
                const lines = quotationDetails.filter((d) => d.Quote_ID === q.Quote_ID);
                const inactive = lines.some((d) => {
                  const p = products.find((x) => x.Product_ID === d.Product_ID);
                  return !p?.Is_Active;
                });
                const can =
                  q.Status === "Accepted" &&
                  !expired &&
                  !!cust?.Is_Active &&
                  !inactive;
                return (
                  <tr key={q.Quote_ID}>
                    <td>
                      <Link
                        href={`/quotations/${q.Quote_ID}/`}
                        className="font-mono text-xs text-[var(--brand)] underline"
                      >
                        {q.Quote_ID}
                      </Link>
                    </td>
                    <td>{customerName(q.Customer_ID)}</td>
                    <td className="tabular-nums">{q.Valid_Until}</td>
                    <td>
                      {statusLabel(q.Status)}
                      {expired ? " · 已逾期" : ""}
                    </td>
                    <td className="tabular-nums">NT$ {formatTwd(q.Total)}</td>
                    <td>
                      {linked ? (
                        <Link
                          href={orderHref(linked.Order_ID)}
                          className="btn-ghost px-2 py-1 text-xs"
                        >
                          開啟原訂單
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className="btn-primary text-xs"
                          disabled={!can}
                          onClick={() => handleConvert(q.Quote_ID)}
                        >
                          轉成訂單
                        </button>
                      )}
                      {!linked && !can && (
                        <span className="ml-2 text-xs text-[var(--danger)]">
                          {q.Status !== "Accepted"
                            ? "尚未接受"
                            : expired
                              ? "已逾期不可轉"
                              : inactive
                                ? "停用商品"
                                : "客戶停用"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
