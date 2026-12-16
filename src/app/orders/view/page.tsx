"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import OrderDetailClient from "@/components/OrderDetailClient";
import { Notice, PageHeader } from "@/components/Notice";

function OrderViewInner() {
  const sp = useSearchParams();
  const orderId = (sp.get("id") || "").trim();
  if (!orderId) {
    return (
      <div className="mx-auto max-w-xl space-y-4 animate-rise">
        <PageHeader title="訂單詳情" />
        <Notice kind="empty" title="缺少訂單編號" showHomeLink>
          請從訂單列表開啟，或在網址加上 <code>?id=SO-…</code>。
        </Notice>
      </div>
    );
  }
  return <OrderDetailClient orderId={orderId} />;
}

/** 任意新單號皆可開（gh-pages 靜態匯出不依賴預建 SO 路徑） */
export default function OrderViewPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <PageHeader title="訂單詳情" />
          <Notice kind="info">載入中…</Notice>
        </div>
      }
    >
      <OrderViewInner />
    </Suspense>
  );
}
