"use client";

import { useApp } from "@/lib/app-context";
import { formatTwd } from "@/lib/format";
import { W13_DATASETS } from "@/lib/week13-returns-seed";
import { Pill, SectionTitle } from "./ReturnUi";

const EXPECTED: Record<string, { outstanding: number; refund: number }> = {
  A: { outstanding: 7686, refund: 0 },
  B: { outstanding: 4686, refund: 0 },
  C: { outstanding: 0, refund: 1134 },
};

export function ReturnScenarioBoard({ onSeed }: { onSeed: () => void }) {
  const app = useApp();
  const rows = W13_DATASETS.filter((d) => d.key !== "Q").map((d) => {
    const exists = app.arItems.some((a) => a.AR_ID === d.arId);
    const card = app.returnFinance(d.arId);
    return { d, exists, card };
  });
  const missing = rows.every((r) => !r.exists);
  const p002 = app.inventorySnap("P002");
  const quarantine = app.returnBook.inspections
    .filter((i) => i.Pending_Qty > 0)
    .reduce((s, i) => s + i.Pending_Qty, 0);
  const disposed = app.returnBook.dispositions.reduce((s, d) => s + d.Qty, 0);

  return (
    <div className="space-y-5">
      <section className="surface-panel space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <SectionTitle hint="三個獨立情境各自一張請款 8,820；同樣退回日曬耶加雪菲 2 包（600 九折、稅 5%）＝含稅 1,134。">
            三種收款情境對帳
          </SectionTitle>
          {missing && (
            <button type="button" className="btn-primary text-sm" onClick={onSeed}>
              載入第13週範例
            </button>
          )}
        </div>
        <div className="overflow-x-auto rounded-[var(--radius-sm)] border border-[var(--border-soft)]">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="bg-[var(--linen)]/60 text-[11px] text-[var(--muted)]">
                <th className="px-3 py-2 font-medium">情境</th>
                <th className="px-2 py-2 font-medium">原請款</th>
                <th className="px-2 py-2 font-medium">有效已收</th>
                <th className="px-2 py-2 font-medium">累計調整</th>
                <th className="px-2 py-2 font-medium">調整後應收</th>
                <th className="px-2 py-2 font-medium">待收</th>
                <th className="px-2 py-2 font-medium">應退</th>
                <th className="px-2 py-2 font-medium">已退</th>
                <th className="px-2 py-2 font-medium">待退款</th>
                <th className="px-3 py-2 font-medium">完成調整後預期</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ d, exists, card }) => {
                const exp = EXPECTED[d.key];
                const posted = card.credited > 0;
                const match = posted && card.outstanding === exp.outstanding && card.refundable === exp.refund;
                return (
                  <tr key={d.key} className="border-t border-[var(--border-soft)]">
                    <td className="px-3 py-2">
                      <span className="font-medium text-[var(--brand-deep)]">{d.label}</span>
                      <span className="block text-[11px] text-[var(--muted)]">
                        {app.customerName(d.customerId)} · {d.arId}
                      </span>
                    </td>
                    {exists ? (
                      <>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.original)}</td>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.paid)}</td>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.credited)}</td>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.adjusted)}</td>
                        <td className="px-2 py-2 font-medium tabular-nums">{formatTwd(card.outstanding)}</td>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.refundable)}</td>
                        <td className="px-2 py-2 tabular-nums">{formatTwd(card.refunded)}</td>
                        <td className="px-2 py-2 font-medium tabular-nums">{formatTwd(card.pendingRefund)}</td>
                      </>
                    ) : (
                      <td className="px-2 py-2 text-[var(--muted)]" colSpan={8}>
                        尚未載入
                      </td>
                    )}
                    <td className="px-3 py-2">
                      <span className="text-xs tabular-nums text-[var(--muted)]">
                        待收 {formatTwd(exp.outstanding)} · 應退 {formatTwd(exp.refund)}
                      </span>
                      <span className="mt-1 block">
                        {!posted ? <Pill tone="void">待過帳調整</Pill> : match ? <Pill tone="ok">相符</Pill> : <Pill tone="warn">不符</Pill>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 text-sm md:grid-cols-3">
          <div className="rounded-[var(--radius-sm)] bg-[var(--paper)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--muted)]">退貨額</p>
            <p className="mt-1 tabular-nums text-[var(--brand-deep)]">2 × 600 × 90%＝1,080；稅 54；含稅 1,134</p>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--paper)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--muted)]">調整後應收</p>
            <p className="mt-1 tabular-nums text-[var(--brand-deep)]">8,820－1,134＝7,686</p>
          </div>
          <div className="rounded-[var(--radius-sm)] bg-[var(--paper)] px-3 py-2.5">
            <p className="text-[11px] text-[var(--muted)]">待收／應退</p>
            <p className="mt-1 text-[var(--brand-deep)]">待收＝max(調整後－已收, 0)；應退＝max(已收－調整後, 0)</p>
          </div>
        </div>
      </section>

      <section className="surface-panel grid gap-4 p-4 sm:p-5 md:grid-cols-2">
        <div>
          <SectionTitle hint="合格品入庫才增加可售現有量；待處置品只進隔離紀錄。">日曬耶加雪菲庫存</SectionTitle>
          <div className="flex flex-wrap gap-3">
            {[
              ["現有量", p002?.On_Hand ?? 0],
              ["保留量", p002?.Reserved ?? 0],
              ["可用量", p002?.Available ?? 0],
              ["隔離待處置", Math.max(0, quarantine - disposed)],
            ].map(([k, v]) => (
              <div key={k} className="min-w-[5.5rem] rounded-[var(--radius-sm)] border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-2">
                <p className="text-[11px] text-[var(--muted)]">{k}</p>
                <p className="font-display text-xl tabular-nums text-[var(--brand-deep)]">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">退貨前 11／0／11；退回 2 包、1 包合格入庫後應為 12／0／12，另 1 包隔離。</p>
        </div>
        <div>
          <SectionTitle hint="純折讓：客戶保留商品，只減少應收，庫存完全不變。">純折讓試算（紙上流程）</SectionTitle>
          <dl className="space-y-1 text-sm">
            {[
              ["原請款／已收款", "8,820／3,000"],
              ["核准未稅減價＋稅", "200＋10＝210"],
              ["調整後應收", "8,610"],
              ["待收", "5,610"],
              ["庫存", "不變（不建立虛構收貨單）"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-[var(--border-soft)] py-1">
                <dt className="text-[var(--muted)]">{k}</dt>
                <dd className="tabular-nums text-[var(--brand-deep)]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}

const MATRIX: [string, boolean | string, boolean | string][] = [
  ["查詢退貨單據", true, true],
  ["新增、修改本人草稿及送審", true, true],
  ["登錄退回物流與檢驗草稿", true, true],
  ["核准／駁回、確認檢驗、入庫過帳", true, false],
  ["財務調整過帳、模擬退款確認", true, false],
  ["查詢紀錄時間軸", true, "唯讀"],
  ["修改或刪除已過帳紀錄", false, false],
];

export function ReturnPolicyPanel() {
  const mark = (v: boolean | string) =>
    typeof v === "string" ? (
      <span className="text-xs text-[var(--muted)]">{v}</span>
    ) : v ? (
      <span className="text-[var(--brand)]">✓</span>
    ) : (
      <span className="text-[var(--danger)]">✗</span>
    );
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="surface-panel p-4 sm:p-5">
        <SectionTitle hint="畫面停用之外，儲存端也會拒絕無權限的動作。">角色與操作權限</SectionTitle>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] text-[var(--muted)]">
              <th className="py-1.5 text-left font-medium">操作</th>
              <th className="w-20 py-1.5 font-medium">管理者</th>
              <th className="w-20 py-1.5 font-medium">員工</th>
            </tr>
          </thead>
          <tbody>
            {MATRIX.map(([op, a, s]) => (
              <tr key={op} className="border-t border-[var(--border-soft)]">
                <td className="py-2 text-[var(--brand-deep)]">{op}</td>
                <td className="py-2 text-center">{mark(a)}</td>
                <td className="py-2 text-center">{mark(s)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="surface-panel space-y-3 p-4 text-sm sm:p-5">
        <SectionTitle>作業規則</SectionTitle>
        <ul className="space-y-2 text-[var(--brand-deep)]">
          <li>只受理已過帳、已請款的原出貨；未出貨請走訂單取消，出貨未請款請走出貨更正。</li>
          <li>可申請量＝原已出貨－已完成退貨－其他有效申請占用；草稿不占用，駁回與取消釋放。</li>
          <li>核准不動庫存；簽收後進待驗區；合格量一次性入可售庫存，待處置量隔離。</li>
          <li>實收與核准不同時列差異待處理；合格＋待處置必須等於實收。</li>
          <li>金額以原請款單價、折扣與稅率快照計算；不回寫原訂單、出貨與收款。</li>
          <li>入庫、調整與退款各只過帳一次；重複點擊或重新整理後重試會被拒絕。</li>
          <li>結案條件：到倉、檢驗確認、合格品入庫、待處置有處理結果、調整已過帳且待退款為 0。</li>
        </ul>
        <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border)] px-3 py-2.5 text-xs text-[var(--muted)]">
          待公司確認：退貨期限與拆封條件、運費負擔、隔離品處置核准人、退款順序與門檻、真實發票折讓與稅額尾差。未確認前不把示範設定當成正式制度；本系統僅使用 DEMO 模擬憑證。
        </div>
      </section>
    </div>
  );
}
