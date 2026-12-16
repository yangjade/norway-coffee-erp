"use client";

import { ClassroomSim } from "@/components/ClassroomSim";
import { Notice, PageHeader } from "@/components/Notice";

export default function AcceptancePage() {
  return (
    <div
      className="space-y-6 animate-rise"
      data-prod-feel="acceptance-module"
      data-week8-marker="week8-official-20261118"
      data-week10-marker="week10-inventory-20261118"
      data-week11-marker="week11-shipping-20261125"
      data-week12-marker="week12-invoice-ar-20261202"
      data-week13-marker="week13-returns-20261209"
    >
      <PageHeader
        title="驗收總覽"
        description="客戶／訂單／庫存／出貨／發票應收／退貨。一次重置即可課堂演示。"
      />
      <Notice kind="info">
        <div className="flex flex-wrap gap-3 text-sm">
          <a className="text-[var(--brand)] underline" href="#t01">
            T01–T12 客戶
          </a>
          <a className="text-[var(--brand)] underline" href="#s01">
            S01–S13 訂單
          </a>
          <a className="text-[var(--brand)] underline" href="#i01">
            I01–I17 庫存
          </a>
          <a className="text-[var(--brand)] underline" href="#sh01">
            T01–T12 出貨
          </a>
          <a className="text-[var(--brand)] underline" href="#w12">
            T01–T12 發票應收
          </a>
          <a className="text-[var(--brand)] underline" href="#w13">
            T01–T12 退貨逆物流
          </a>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          第12週：請款草稿→Admin 建 AR→收款銷帳；已出貨≠已收款。本機 storage v9。
        </p>
      </Notice>
      <ClassroomSim embedded />
    </div>
  );
}
