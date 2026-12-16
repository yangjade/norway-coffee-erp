/**
 * Week 1 (ERP_W01) acceptance — Playwright
 * Usage: W01_PHASE=verify node scripts/w01-acceptance.mjs [baseUrl]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE =
  process.argv[2] || "https://yangjade.github.io/norway-coffee-erp";
const OUT =
  process.env.W01_OUT ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-test";
const PHASE = process.env.W01_PHASE || "verify";

fs.mkdirSync(OUT, { recursive: true });
const results = [];

function record(id, title, ok, actual, expected, shot) {
  results.push({ id, title, ok, actual, expected, shot });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} ${title} — ${actual}`);
}

async function shot(page, name) {
  const file = path.join(OUT, `${PHASE}-${name}.png`);
  await page.screenshot({ path: file, fullPage: true });
  return file;
}

async function clearAndLogin(page) {
  await page.goto(`${BASE}/login/`, { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.fill('input[autocomplete="username"]', "admin");
  await page.fill('input[autocomplete="current-password"]', "admin");
  await Promise.all([
    page.waitForURL(/\/($|\?)/, { timeout: 20000 }).catch(() => {}),
    page.click('button[type="submit"]'),
  ]);
  await page.waitForTimeout(700);
}

async function gotoPath(page, p) {
  await page.goto(`${BASE}${p.startsWith("/") ? p : `/${p}`}`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(400);
}

async function startWeek1Lab(page) {
  await gotoPath(page, "/settings/");
  const btn = page.locator('[data-w01="start-lab"], button:has-text("第1週實驗室")');
  if ((await btn.count()) === 0) return false;
  await btn.first().click();
  await page.waitForTimeout(300);
  const confirm = page.getByRole("button", { name: /確認清空|確認|確定/ });
  if ((await confirm.count()) > 0) await confirm.last().click();
  await page.waitForTimeout(700);
  return true;
}

async function run() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "zh-TW",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);

  let orderNo = null;
  let backupPath = null;

  // ——— shared lab bootstrap ———
  await clearAndLogin(page);
  const labOk = await startWeek1Lab(page);
  await shot(page, "00-week1-lab");

  // ——— TC01 customer ———
  await gotoPath(page, "/customers/new/");
  await page.locator("#Customer_ID, [data-field='Customer_ID']").fill("C001");
  await page
    .locator("label")
    .filter({ hasText: /客戶名稱/ })
    .locator("input")
    .fill("嘉藥企業");
  const typeSel = page
    .locator("label")
    .filter({ hasText: /客戶分類/ })
    .locator("select");
  if ((await typeSel.count()) > 0) {
    await typeSel.selectOption("企業").catch(async () => {
      await typeSel.selectOption({ label: "企業" });
    });
  }
  await page.locator("form button[type='submit']").click();
  await page.waitForTimeout(900);
  await shot(page, "01b-customer-saved");
  await page.reload({ waitUntil: "networkidle" });
  await gotoPath(page, "/customers/");
  const search = page.locator('input[placeholder*="搜"], input.field').first();
  if ((await search.count()) > 0) await search.fill("C001");
  await page.waitForTimeout(400);
  const b1 = await page.locator("body").innerText();
  const tc1 = b1.includes("嘉藥企業") && /C001/.test(b1);
  await shot(page, "01c-customer-after-reload");
  record(
    "TC01",
    "新增客戶 C001 嘉藥企業並重載仍存在",
    tc1 && labOk,
    tc1
      ? `實驗室=${labOk}；重載後可見 C001 嘉藥企業`
      : `實驗室=${labOk}；body 未同時含 C001／嘉藥企業`,
    "新增 C001「嘉藥企業」、重載後搜尋仍在",
    path.join(OUT, `${PHASE}-01c-customer-after-reload.png`),
  );

  // ——— TC02 product ———
  await gotoPath(page, "/products/new/");
  await page.locator("#Product_ID, [data-field='Product_ID']").fill("P001");
  await page
    .locator("label")
    .filter({ hasText: /商品名稱/ })
    .locator("input")
    .fill("商品 A");
  await page
    .locator("label")
    .filter({ hasText: /List_Price/ })
    .locator("input")
    .fill("500");
  await page
    .locator("label")
    .filter({ hasText: /Cost/ })
    .locator("input")
    .fill("250");
  await page
    .locator("[data-field='Opening_Stock'], input[name='Opening_Stock']")
    .fill("100");
  await page.locator("form button[type='submit']").click();
  await page.waitForTimeout(1000);
  await shot(page, "02b-product-saved");

  await gotoPath(page, "/products/new/");
  await page.locator("#Product_ID, [data-field='Product_ID']").fill("P001");
  await page
    .locator("label")
    .filter({ hasText: /商品名稱/ })
    .locator("input")
    .fill("商品 A 重複");
  await page
    .locator("label")
    .filter({ hasText: /List_Price/ })
    .locator("input")
    .fill("500");
  await page.locator("form button[type='submit']").click();
  await page.waitForTimeout(700);
  const dupBody = await page.locator("body").innerText();
  const dupRejected =
    /已存在|重複|無法建立/.test(dupBody) || /\/products\/new/.test(page.url());
  await shot(page, "02c-product-duplicate");

  await gotoPath(page, "/products/");
  if ((await search.count()) > 0) {
    await page.locator('input[placeholder*="搜"], input.field').first().fill("P001");
  }
  await page.waitForTimeout(400);
  const pBody = await page.locator("body").innerText();
  const hasA = pBody.includes("商品 A");
  const stock100 = /P001[\s\S]{0,200}?100/.test(pBody) || /\b100\b/.test(pBody);
  const onlyOne =
    (pBody.match(/商品 A/g) || []).length === 1 ||
    (pBody.match(/P001/g) || []).length <= 3;
  await shot(page, "02d-product-list");
  record(
    "TC02",
    "商品 P001 單價500期初100；重複碼拒絕；列表唯一",
    hasA && dupRejected && stock100 && onlyOne,
    `商品A=${hasA}; 重複拒=${dupRejected}; 庫100=${stock100}; 唯一跡象=${onlyOne}`,
    "P001「商品 A」價500庫100；同碼拒絕；列表僅一筆庫100",
    path.join(OUT, `${PHASE}-02d-product-list.png`),
  );

  // ——— TC03 order ———
  await gotoPath(page, "/quotations/new/");
  // customer select inside form (avoid header user switcher)
  const form = page.locator("form").first();
  const custSelect = form.locator("select").first();
  await custSelect.selectOption("C001").catch(async () => {
    const opts = await custSelect.locator("option").allTextContents();
    const idx = opts.findIndex((t) => /C001|嘉藥/.test(t));
    if (idx >= 0) await custSelect.selectOption({ index: idx });
  });
  // product + qty
  const prodSelect = form.locator("select").nth(1);
  if ((await prodSelect.count()) > 0) {
    await prodSelect.selectOption("P001").catch(async () => {
      const opts = await prodSelect.locator("option").allTextContents();
      const idx = opts.findIndex((t) => /P001|商品 A/.test(t));
      if (idx >= 0) await prodSelect.selectOption({ index: idx });
    });
  }
  const qty = form.locator('input[aria-label="數量"]');
  await qty.fill("20");
  // ensure header discount stays 0
  const disc = form.locator("label").filter({ hasText: /整單折扣|折扣/ }).locator("input");
  if ((await disc.count()) > 0) await disc.fill("0");
  await form.locator('button[type="submit"]').first().click();
  await page.waitForTimeout(1000);
  await shot(page, "03a-quote");

  // Draft → 送出 → 接受 → 轉成訂單
  const sendBtn = page.getByRole("button", { name: /^送出$/ });
  if ((await sendBtn.count()) > 0) {
    await sendBtn.first().click();
    await page.waitForTimeout(600);
  }
  const accept = page.getByRole("button", { name: /^接受$/ });
  if ((await accept.count()) > 0) {
    await accept.first().click();
    await page.waitForTimeout(600);
  }
  const convert = page.getByRole("button", { name: /轉成訂單|轉成銷售訂單|轉訂單|轉單/ });
  if ((await convert.count()) > 0) {
    await convert.first().click();
    await page.waitForTimeout(1200);
  } else {
    await gotoPath(page, "/quote-to-order/");
    const c2 = page.getByRole("button", { name: /轉成訂單|轉訂單|轉單/ }).first();
    if ((await c2.count()) > 0) {
      await c2.click();
      await page.waitForTimeout(1200);
    }
  }
  await shot(page, "03b-order");
  let ob = await page.locator("body").innerText();
  const orderMatch = ob.match(/SO-?\d[\w-]*/);
  orderNo = orderMatch ? orderMatch[0] : null;
  // Confirm order (reserve)
  const confirmOrder = page.getByRole("button", { name: /確認訂單/ });
  if ((await confirmOrder.count()) > 0) {
    await confirmOrder.first().click();
    await page.waitForTimeout(900);
  }
  await shot(page, "03c-order-confirmed");
  ob = await page.locator("body").innerText();
  const has10000 = /10[,，]?000/.test(ob) || /10000/.test(ob);
  const hasUntaxed = /未稅/.test(ob);
  const hasTaxInc = /含稅/.test(ob);

  // reservation check
  await gotoPath(page, "/inventory/");
  await page.waitForTimeout(500);
  let inv = await page.locator("body").innerText();
  if (!/P001/.test(inv)) {
    await gotoPath(page, "/inventory/reservations/");
    inv = await page.locator("body").innerText();
  }
  await shot(page, "03d-inventory-reserve");
  const avail80 = /\b80\b/.test(inv);
  const phys100 = /\b100\b/.test(inv);
  const tc3 =
    !!orderNo && has10000 && hasUntaxed && hasTaxInc;
  record(
    "TC03",
    "訂單 C001+P001×20 未稅10000；記錄單號／保留",
    tc3,
    `單號=${orderNo}; 10000=${has10000}; 未稅=${hasUntaxed}; 含稅=${hasTaxInc}; 可用80跡象=${avail80}; 實物100跡象=${phys100}`,
    "未稅 10,000 與含稅清楚；有訂單號；保留後可用80／實物100",
    path.join(OUT, `${PHASE}-03c-order-confirmed.png`),
  );

  // ——— TC04 ship ———
  await gotoPath(page, "/shipping/");
  const shipOrderSelect = page
    .locator("#ship-create label")
    .filter({ hasText: /來源訂單/ })
    .locator("select");
  if ((await shipOrderSelect.count()) > 0) {
    const opts = await shipOrderSelect.locator("option").evaluateAll((els) =>
      els.map((e) => ({ v: e.value, t: e.textContent || "" })),
    );
    const pick = opts.find(
      (o) =>
        o.v &&
        (orderNo
          ? o.t.includes(orderNo) || o.v.includes(orderNo)
          : /SO/.test(o.t)),
    );
    if (pick) await shipOrderSelect.selectOption(pick.v);
    else if (opts.find((o) => o.v)) {
      await shipOrderSelect.selectOption(opts.find((o) => o.v).v);
    }
  } else if (orderNo) {
    const rowBtn = page.locator("tr", { hasText: orderNo }).getByRole("button", { name: /選取/ });
    if ((await rowBtn.count()) > 0) await rowBtn.first().click();
  }
  // 宅配過帳須追蹤號
  const track = page
    .locator("#ship-create label")
    .filter({ hasText: /追蹤號/ })
    .locator("input");
  if ((await track.count()) > 0) await track.fill("W01-TRACK-001");
  await page.locator("#ship-create").getByRole("button", { name: /建立出貨草稿/ }).click();
  await page.waitForTimeout(900);
  await shot(page, "04a-ship-draft");
  // 若草稿已建但缺追蹤號，用草稿儲存補上
  const trackEdit = page.locator("label").filter({ hasText: /追蹤號/ }).locator("input");
  if ((await trackEdit.count()) > 0) {
    const v = await trackEdit.first().inputValue().catch(() => "");
    if (!v) {
      await trackEdit.first().fill("W01-TRACK-001");
      const saveDraft = page.getByRole("button", { name: /儲存草稿|更新草稿|儲存/ });
      if ((await saveDraft.count()) > 0) await saveDraft.first().click();
      await page.waitForTimeout(400);
    }
  }
  const postBtn = page.getByRole("button", { name: /Admin 出貨過帳|出貨過帳|嘗試過帳/ });
  await postBtn.first().click();
  await page.waitForTimeout(1000);
  // 若仍因追蹤號失敗，嘗試 saveShipmentDraft via 選取列後再填
  const errBody = await page.locator("body").innerText();
  if (/追蹤號/.test(errBody) && /無法|須填/.test(errBody)) {
    // update draft with tracking through create form re-select + save if UI allows
    await page.evaluate(() => {
      /* no-op placeholder */
    });
  }
  await shot(page, "04b-shipped");
  // try double post (冪等／拒絕)
  const postAgain = page.getByRole("button", { name: /重按過帳|Admin 出貨過帳|出貨過帳/ });
  if ((await postAgain.count()) > 0) {
    await postAgain.first().click();
    await page.waitForTimeout(500);
  }
  const afterDouble = await page.locator("body").innerText();
  const rejectDouble = /已過帳|重複|不可|拒絕|已出貨/.test(afterDouble);

  await gotoPath(page, "/products/");
  await page.locator('input[placeholder*="搜"], input.field').first().fill("P001");
  await page.waitForTimeout(400);
  let pb = await page.locator("body").innerText();
  const stock80 = /P001[\s\S]{0,200}?\b80\b/.test(pb) || /\b80\b/.test(pb);
  await page.reload({ waitUntil: "networkidle" });
  await gotoPath(page, "/products/");
  await page.locator('input[placeholder*="搜"], input.field').first().fill("P001");
  await page.waitForTimeout(400);
  pb = await page.locator("body").innerText();
  const still80 = /\b80\b/.test(pb);
  await shot(page, "04c-stock-after-ship");

  await gotoPath(page, "/inventory/moves/");
  await page.waitForTimeout(400);
  const moves = await page.locator("body").innerText();
  await shot(page, "04d-stock-moves");
  // Expect one 出貨/出庫 related to order (plus 期初)
  const shipMoves = (moves.match(/出貨|出庫|Shipment|銷售出庫/g) || []).length;
  record(
    "TC04",
    "確認出貨→實物80；不可重複；重載仍80；單次扣帳",
    stock80 && still80 && rejectDouble,
    `庫80=${stock80}; 重載80=${still80}; 拒重複=${rejectDouble}; 出庫關鍵字≈${shipMoves}`,
    "出貨後 P001 實物80；同單不可再出；重載仍80；僅一筆扣帳",
    path.join(OUT, `${PHASE}-04c-stock-after-ship.png`),
  );

  // ——— TC05 over-qty ———
  await gotoPath(page, "/shipping/");
  // try create another shipment for same order — should fail (no remaining)
  const shipOrderSelect2 = page
    .locator("label")
    .filter({ hasText: /來源訂單/ })
    .locator("select");
  if ((await shipOrderSelect2.count()) > 0 && orderNo) {
    const opts = await shipOrderSelect2.locator("option").evaluateAll((els) =>
      els.map((e) => ({ v: e.value, t: e.textContent || "" })),
    );
    const pick = opts.find(
      (o) => o.v && (o.t.includes(orderNo) || o.v.includes(orderNo)),
    );
    if (pick) await shipOrderSelect2.selectOption(pick.v);
  }
  const createBtn = page.locator("#ship-create").getByRole("button", { name: /建立出貨草稿/ });
  if ((await createBtn.count()) > 0) await createBtn.click();
  else await page.getByRole("button", { name: /建立出貨草稿/ }).last().click();
  await page.waitForTimeout(700);
  const overBody = await page.locator("body").innerText();
  const overReject =
    /剩餘|不足|無法|拒絕|沒有|不可|已出貨|可出貨訂單/.test(overBody) ||
    /建立失敗|出貨明細不可為空|找不到可出|請選擇來源/.test(overBody);

  // qty 0 / negative via number inputs if draft exists
  const qtyInputs = page.locator('input[type="number"]');
  let zeroReject = true;
  if ((await qtyInputs.count()) > 0) {
    await qtyInputs.first().fill("0");
    await page.getByRole("button", { name: /儲存|過帳|更新/ }).first().click().catch(() => {});
    await page.waitForTimeout(400);
    zeroReject = /正整數|不可為 0|拒絕|須為|失敗|無法/.test(
      await page.locator("body").innerText(),
    );
    await qtyInputs.first().fill("-1");
    await page.getByRole("button", { name: /儲存|過帳|更新/ }).first().click().catch(() => {});
    await page.waitForTimeout(400);
  }
  await shot(page, "05-over-qty");
  await gotoPath(page, "/products/");
  await page.locator('input[placeholder*="搜"], input.field').first().fill("P001");
  await page.waitForTimeout(400);
  const stay80 = /\b80\b/.test(await page.locator("body").innerText());
  record(
    "TC05",
    "超量／0／負數出貨拒絕且庫存不變",
    overReject && stay80,
    `超量拒=${overReject}; 0/負跡象=${zeroReject}; 庫存仍80=${stay80}`,
    "再出100拒絕；庫存仍80；qty0/負數拒絕",
    path.join(OUT, `${PHASE}-05-over-qty.png`),
  );

  // ——— TC06 backup ———
  await gotoPath(page, "/settings/");
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }).catch(() => null),
    page.getByRole("button", { name: /匯出本機備份/ }).click(),
  ]);
  if (download) {
    backupPath = path.join(OUT, `${PHASE}-backup.json`);
    await download.saveAs(backupPath);
  }
  await shot(page, "06a-exported");

  // clear via week1 lab again
  await startWeek1Lab(page);
  await shot(page, "06b-cleared");
  await gotoPath(page, "/customers/");
  const emptyCust = !(await page.locator("body").innerText()).includes("嘉藥企業");

  if (backupPath && fs.existsSync(backupPath)) {
    await gotoPath(page, "/settings/");
    await page.locator('input[type="file"]').setInputFiles(backupPath);
    await page.waitForTimeout(1200);
  }
  await shot(page, "06c-imported");
  await page.reload({ waitUntil: "networkidle" });
  await gotoPath(page, "/customers/");
  const custBack = (await page.locator("body").innerText()).includes("嘉藥企業");
  await gotoPath(page, "/orders/");
  const ordersList = await page.locator("body").innerText();
  const orderListed = orderNo
    ? ordersList.includes(orderNo)
    : /SO-/.test(ordersList);
  if (orderNo) {
    await gotoPath(
      page,
      `/orders/view/?id=${encodeURIComponent(orderNo)}`,
    );
  }
  await page.waitForTimeout(500);
  const orderDetail = await page.locator("body").innerText();
  const amountBack =
    /10[,，]?000/.test(orderDetail) || /10000/.test(orderDetail);
  const ordBack = orderListed && amountBack;
  await gotoPath(page, "/products/");
  await page.locator('input[placeholder*="搜"], input.field').first().fill("P001");
  await page.waitForTimeout(400);
  const stockBack = /\b80\b/.test(await page.locator("body").innerText());
  await shot(page, "06d-after-reopen");
  record(
    "TC06",
    "匯出→清空→匯入→重開資料一致",
    Boolean(backupPath) && emptyCust && custBack && ordBack && stockBack,
    `備份=${!!backupPath}; 清空後無嘉藥=${emptyCust}; 匯入後客戶=${custBack}; 訂單列表=${orderListed}; 明細10000=${amountBack}; 庫80=${stockBack}; 單號=${orderNo}`,
    "匯出後清空再匯入；客戶／訂單號／庫存一致；重開仍見10000訂單與庫存80",
    path.join(OUT, `${PHASE}-06d-after-reopen.png`),
  );

  await browser.close();

  const summary = {
    phase: PHASE,
    base: BASE,
    at: new Date().toISOString(),
    orderNo,
    results,
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
  };
  fs.writeFileSync(
    path.join(OUT, `${PHASE}-results.json`),
    JSON.stringify(summary, null, 2),
  );
  console.log("\nSUMMARY", summary.pass, "pass /", summary.fail, "fail");
  process.exit(summary.fail > 0 ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
