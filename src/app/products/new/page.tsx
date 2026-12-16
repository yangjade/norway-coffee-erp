"use client";

import Link from "next/link";
import { ProductForm } from "@/components/ProductForm";
import { PageHeader } from "@/components/Notice";

export default function NewProductPage() {
  return (
    <div className="space-y-5 animate-rise">
      <PageHeader
        title="新增商品"
        description="可指定 Product_ID（如 P001）與期初庫存；Admin 可定 List_Price／Cost；Staff 新增後牌價預設 0。"
        actions={
          <Link
            href="/products/"
            className="text-sm text-[var(--brand)] underline-offset-2 hover:underline"
          >
            返回列表
          </Link>
        }
      />
      <div className="surface-panel border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
        <ProductForm mode="create" />
      </div>
    </div>
  );
}
