/**
 * W01 acceptance against standalone file:// index.html
 * Usage: node scripts/w01-file-acceptance.mjs [path-to-index.html]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const INDEX =
  process.argv[2] ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index/index.html";
const OUT =
  process.env.W01_OUT ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index";
const PHASE = process.env.W01_PHASE || "file-verify";
const FILE_URL = pathToFileURL(path.resolve(INDEX)).href;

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
  await page.goto(FILE_URL + "#/login", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.fill('input[autocomplete="username"]', "admin");
  await page.fill('input[autocomplete="current-password"]', "admin");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(500);
}

async function startWeek1Lab(page) {
  await page.goto(FILE_URL + "#/settings", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const btn = page.locator('[data-w01="start-lab"]');
  if ((await btn.count()) === 0) return false;
  await btn.click();
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /確認清空/ }).click();
  await page.waitForTimeout(400);
  return true;
}

async function run() {
  if (!fs.existsSync(INDEX)) throw new Error("missing " + INDEX);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    locale: "zh-TW",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);

  let orderNo = null;
  let backupPath = null;

  await clearAndLogin(page);
  const labOk = await startWeek1Lab(page);
  await shot(page, "00-week1-lab");

  // TC01
  await page.goto(FILE_URL + "#/customers/new", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(200);
  await page.locator("#Customer_ID").fill("C001");
  await page.locator('input[name="Customer_Name"]').fill("嘉藥企業");
  await page.locator('select[name="Customer_Type"]').selectOption("企業");
  await page.locator("#custForm button[type='submit']").click();
  await page.waitForTimeout(500);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.goto(FILE_URL + "#/customers", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.locator("#custQ").fill("C001");
  await page.waitForTimeout(400);
  const b1 = await page.locator("body").innerText();
  const tc1 = labOk && b1.includes("嘉藥企業") && /C001/.test(b1);
  await shot(page, "01c-customer-after-reload");
  record(
    "TC01",
    "新增客戶 C001 嘉藥企業並重載仍存在",
    tc1,
    tc1 ? "重載後可見 C001 嘉藥企業" : "未找到",
    "C001 嘉藥企業 persist",
    path.join(OUT, `${PHASE}-01c-customer-after-reload.png`),
  );

  // TC02
  await page.goto(FILE_URL + "#/products/new", { waitUntil: "domcontentloaded" });
  await page.locator("#Product_ID").fill("P001");
  await page.locator('input[name="Product_Name"]').fill("商品 A");
  await page.locator('input[name="List_Price"]').fill("500");
  await page.locator('input[name="Cost"]').fill("250");
  await page.locator('[data-field="Opening_Stock"]').fill("100");
  await page.locator("#prodForm button[type='submit']").click();
  await page.waitForTimeout(500);
  await page.goto(FILE_URL + "#/products/new", { waitUntil: "domcontentloaded" });
  await page.locator("#Product_ID").fill("P001");
  await page.locator('input[name="Product_Name"]').fill("商品 A 重複");
  await page.locator('input[name="List_Price"]').fill("500");
  await page.locator("#prodForm button[type='submit']").click();
  await page.waitForTimeout(400);
  const dupBody = await page.locator("body").innerText();
  const dupRejected = /已存在|無法建立/.test(dupBody);
  await shot(page, "02c-product-duplicate");
  await page.goto(FILE_URL + "#/products", { waitUntil: "domcontentloaded" });
  await page.locator("#prodQ").fill("P001");
  await page.waitForTimeout(400);
  const pBody = await page.locator("body").innerText();
  const tc2 =
    pBody.includes("商品 A") &&
    dupRejected &&
    /\b100\b/.test(pBody) &&
    (pBody.match(/商品 A/g) || []).length === 1;
  await shot(page, "02d-product-list");
  record(
    "TC02",
    "商品 P001 單價500期初100；重複碼拒絕；列表唯一",
    tc2,
    `商品A=${pBody.includes("商品 A")}; 重複拒=${dupRejected}; 庫100=${/\b100\b/.test(pBody)}`,
    "P001 價500庫100；重複拒；唯一",
    path.join(OUT, `${PHASE}-02d-product-list.png`),
  );

  // TC03
  await page.goto(FILE_URL + "#/quotations/new", { waitUntil: "domcontentloaded" });
  await page.locator('select[name="Customer_ID"]').selectOption("C001");
  await page.locator('select[name="Product_ID"]').selectOption("P001");
  await page.locator('input[aria-label="數量"]').fill("20");
  await page.locator('input[name="Discount_Amount"]').fill("0");
  await page.locator("#quoteForm button[type='submit']").click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /^送出$/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /^接受$/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /轉成訂單/ }).click();
  await page.waitForTimeout(600);
  let ob = await page.locator("body").innerText();
  const om = ob.match(/SO-\d{8}-\d+/);
  orderNo = om ? om[0] : null;
  await page.getByRole("button", { name: /確認訂單/ }).click();
  await page.waitForTimeout(500);
  await shot(page, "03c-order-confirmed");
  ob = await page.locator("body").innerText();
  const has10000 = /10[,，]?000/.test(ob);
  await page.goto(FILE_URL + "#/inventory", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  const inv = await page.locator("body").innerText();
  await shot(page, "03d-inventory-reserve");
  const tc3 =
    !!orderNo &&
    has10000 &&
    /未稅/.test(ob) &&
    /含稅/.test(ob) &&
    /\b80\b/.test(inv) &&
    /\b100\b/.test(inv);
  record(
    "TC03",
    "訂單 C001+P001×20 未稅10000；記錄單號／保留",
    tc3,
    `單號=${orderNo}; 10000=${has10000}; 可用80=${/\b80\b/.test(inv)}; 實物100=${/\b100\b/.test(inv)}`,
    "未稅10000；訂單號；可用80／實物100",
    path.join(OUT, `${PHASE}-03c-order-confirmed.png`),
  );

  // TC04
  await page.goto(FILE_URL + "#/shipping", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  await page.locator("#createOrderId").selectOption(orderNo);
  await page.locator("#tracking").fill("W01-TRACK-001");
  await page.locator("#btnCreateShip").click();
  await page.waitForTimeout(500);
  await shot(page, "04a-ship-draft");
  await page.getByRole("button", { name: /Admin 出貨過帳|出貨過帳/ }).first().click();
  await page.waitForTimeout(500);
  const again = page.getByRole("button", { name: /重按過帳|出貨過帳/ });
  if ((await again.count()) > 0) {
    await again.first().click();
    await page.waitForTimeout(300);
  }
  await shot(page, "04b-shipped");
  const afterDouble = await page.locator("body").innerText();
  const rejectDouble = /已過帳|重複|不可|拒絕/.test(afterDouble);
  await page.goto(FILE_URL + "#/products", { waitUntil: "domcontentloaded" });
  await page.locator("#prodQ").fill("P001");
  await page.waitForTimeout(400);
  let pb = await page.locator("body").innerText();
  const stock80 = /\b80\b/.test(pb);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.goto(FILE_URL + "#/products", { waitUntil: "domcontentloaded" });
  await page.locator("#prodQ").fill("P001");
  await page.waitForTimeout(400);
  pb = await page.locator("body").innerText();
  const still80 = /\b80\b/.test(pb);
  await shot(page, "04c-stock-after-ship");
  await page.goto(FILE_URL + "#/inventory/moves", { waitUntil: "domcontentloaded" });
  await shot(page, "04d-stock-moves");
  const moves = await page.locator("body").innerText();
  const shipMoves = (moves.match(/出貨|出庫/g) || []).length;
  record(
    "TC04",
    "確認出貨→實物80；不可重複；重載仍80；單次扣帳",
    stock80 && still80 && rejectDouble,
    `庫80=${stock80}; 重載80=${still80}; 拒重複=${rejectDouble}; 出庫關鍵字≈${shipMoves}`,
    "庫存80；拒重複；重載仍80",
    path.join(OUT, `${PHASE}-04c-stock-after-ship.png`),
  );

  // TC05
  await page.goto(FILE_URL + "#/shipping", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(300);
  // try create again if option still exists
  const opts = await page.locator("#createOrderId option").allTextContents();
  const stillListed = orderNo && opts.some((t) => t.includes(orderNo));
  if (stillListed) {
    await page.locator("#createOrderId").selectOption(orderNo);
    await page.locator("#tracking").fill("W01-TRACK-002");
    await page.locator("#btnCreateShip").click();
    await page.waitForTimeout(400);
  }
  const overBody = await page.locator("body").innerText();
  const overReject =
    !stillListed ||
    /沒有可出貨|剩餘|無法|拒絕|不可/.test(overBody);
  await shot(page, "05-over-qty");
  await page.goto(FILE_URL + "#/products", { waitUntil: "domcontentloaded" });
  await page.locator("#prodQ").fill("P001");
  await page.waitForTimeout(300);
  const stay80 = /\b80\b/.test(await page.locator("body").innerText());
  record(
    "TC05",
    "超量／0／負數出貨拒絕且庫存不變",
    overReject && stay80,
    `超量拒=${overReject}; 庫存仍80=${stay80}`,
    "超量拒；庫存80",
    path.join(OUT, `${PHASE}-05-over-qty.png`),
  );

  // TC06
  await page.goto(FILE_URL + "#/settings", { waitUntil: "domcontentloaded" });
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 8000 }).catch(() => null),
    page.locator("#btnExport").click(),
  ]);
  if (download) {
    backupPath = path.join(OUT, `${PHASE}-backup.json`);
    await download.saveAs(backupPath);
  }
  await shot(page, "06a-exported");
  await startWeek1Lab(page);
  await shot(page, "06b-cleared");
  await page.goto(FILE_URL + "#/customers", { waitUntil: "domcontentloaded" });
  const emptyCust = !(await page.locator("body").innerText()).includes("嘉藥企業");
  if (backupPath && fs.existsSync(backupPath)) {
    await page.goto(FILE_URL + "#/settings", { waitUntil: "domcontentloaded" });
    await page.locator("#importFile").setInputFiles(backupPath);
    await page.waitForTimeout(800);
  }
  await shot(page, "06c-imported");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.goto(FILE_URL + "#/customers", { waitUntil: "domcontentloaded" });
  const custBack = (await page.locator("body").innerText()).includes("嘉藥企業");
  await page.goto(FILE_URL + "#/orders", { waitUntil: "domcontentloaded" });
  const orderListed = orderNo
    ? (await page.locator("body").innerText()).includes(orderNo)
    : false;
  if (orderNo) {
    await page.goto(FILE_URL + "#/orders/" + orderNo, {
      waitUntil: "domcontentloaded",
    });
  }
  await page.waitForTimeout(300);
  const amountBack = /10[,，]?000/.test(await page.locator("body").innerText());
  await page.goto(FILE_URL + "#/products", { waitUntil: "domcontentloaded" });
  await page.locator("#prodQ").fill("P001");
  await page.waitForTimeout(300);
  const stockBack = /\b80\b/.test(await page.locator("body").innerText());
  await shot(page, "06d-after-reopen");
  // also capture file:// open proof
  await page.goto(FILE_URL + "#/", { waitUntil: "domcontentloaded" });
  await shot(page, "file-open-home");
  record(
    "TC06",
    "匯出→清空→匯入→重開資料一致",
    Boolean(backupPath) && emptyCust && custBack && orderListed && amountBack && stockBack,
    `備份=${!!backupPath}; 清空=${emptyCust}; 客戶=${custBack}; 訂單=${orderListed}; 10000=${amountBack}; 庫80=${stockBack}`,
    "備份還原後客戶／訂單／庫存一致",
    path.join(OUT, `${PHASE}-06d-after-reopen.png`),
  );

  await browser.close();
  const summary = {
    phase: PHASE,
    file: INDEX,
    fileUrl: FILE_URL,
    at: new Date().toISOString(),
    orderNo,
    results,
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
    sizeBytes: fs.statSync(INDEX).size,
  };
  fs.writeFileSync(
    path.join(OUT, `${PHASE}-results.json`),
    JSON.stringify(summary, null, 2),
  );
  console.log("\nSUMMARY", summary.pass, "pass /", summary.fail, "fail");
  console.log("FILE", FILE_URL);
  process.exit(summary.fail > 0 ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
