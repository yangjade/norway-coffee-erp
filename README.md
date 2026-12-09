# 挪威的咖啡｜配銷 ERP

可操作教學系統（角色權限＋首頁 KPI＋客戶／商品／報價／報價轉訂單／訂單／**出貨**／庫存／應收）。企業情境為**挪威的咖啡**（Nordic specialty coffee）。

靜態匯出（`output: "export"`）→ `out/`，部署至 **GitHub Pages**：https://yangjade.github.io/norway-coffee-erp/

## 本機啟動

```bash
npm install
npm run dev
```

開啟：http://127.0.0.1:43123

靜態預覽：

```bash
npm run build
npm run preview:static
```

專案頁 basePath：

```bash
BASE_PATH=/norway-coffee-erp npm run build
npm run preview:static
```

## 模組摘要

| 週次 | 模組 | 能力 |
|------|------|------|
| 5–6 | 客戶／訂單 | 主檔 CRUD、狀態、KPI |
| 7 | 商品／報價 | 牌價、快照單價、狀態流、搜尋篩選、列印 |
| **8** | **報價轉訂單** | Accepted → Sales_Order＋明細；quote↔order；停用客戶／商品不可轉 |
| **10** | **庫存** | Product.On_Hand；出貨扣庫／取消還原；Admin 手動調整；異動紀錄 |
| **11** | **出貨** | 揀貨清單、On_Hand 檢核、確認出貨（同訂單扣庫＋應收）；可取消出貨 |
| **12** | **應收** | 出貨產生 AR；登記收款；未收餘額（非營所稅） |
| **13** | **退貨與售後** | 已請款出貨提出退貨 → 核准 → 退回物流 → 收貨檢驗 → 合格入庫／待處置隔離 → 應收調整 → 分次退款 → 結案；A／B／C 收款情境對帳 |

資料：`localStorage` 鍵 `norway-coffee-erp-demo-v9`（退貨資料存在同一鍵的 `returnBook` 欄位；舊版會自動遷移）。

## 第 13 週：退貨與售後（`/returns/`）

- **載入第13週範例**：建立 A（未收款）、B（已收 3,000）、C（已收 8,820）三張獨立請款 8,820，及待審核、運送中、員工草稿與已結案退貨。
- **流程**：員工建立／送審 → 管理者核准（庫存不變）→ 登錄退回物流 → 簽收到倉（待驗區）→ 檢驗（合格＋待處置＝實收；實收≠核准列差異）→ 管理者確認、合格入可售庫存 → 過帳應收調整 → 模擬退款（不得超過待退款）→ 待處置核准處理 → 結案。
- **金額**：以原請款單價、折扣、稅率快照計算；2 包 × 600 × 90%＝1,080＋稅 54＝1,134。
- **驗收**：`/acceptance/#w13` 一鍵跑 T01–T12。
- 程式：`src/lib/return-rules.ts`（規則）、`src/lib/week13-returns-seed.ts`（範例）、`src/app/returns/page.tsx`。

## 建議點擊路徑

報價 Q003（Accepted）→ 轉成訂單 → **出貨**揀貨確認 → 庫存 On_Hand 下降 → 應收出現 → 登記收款。

## 部署

`.github/workflows/deploy-github-pages.yml`：push `main` 後 build `out/`。亦可將 `out/` 推到 `gh-pages` 分支。

## 技術

Next.js 15 + TypeScript + Tailwind。靜態匯出，無伺服器 API。
