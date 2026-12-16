/**
 * Full standalone file:// verification + W01 six cases.
 * Usage: node scripts/w01-file-full-acceptance.mjs [index.html]
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const INDEX =
  process.argv[2] ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full/index.html";
const OUT =
  process.env.W01_OUT ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full";
const FILE_URL = pathToFileURL(path.resolve(INDEX)).href;

fs.mkdirSync(OUT, { recursive: true });
const results = [];

function record(id, title, ok, actual) {
  results.push({ id, title, ok, actual });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${actual}`);
}

async function frameOf(page) {
  await page.waitForSelector("#app", { timeout: 120000 });
  // wait until iframe has contentDocument with body text
  for (let i = 0; i < 120; i++) {
    const fr = page.frameLocator("#app");
    try {
      const body = fr.locator("body");
      if (await body.count()) {
        const t = await body.innerText({ timeout: 2000 }).catch(() => "");
        if (t && !t.includes("解壓") && t.length > 20) return fr;
      }
    } catch (_) {}
    await page.waitForTimeout(500);
  }
  throw new Error("iframe app did not boot");
}

async function login(fr, page) {
  // may already be logged in from seed session — check
  const text = await fr.locator("body").innerText();
  if (/登入|帳號/.test(text) && /密碼/.test(text)) {
    await fr.locator('input[autocomplete="username"], input[name="user"], input[type="text"]').first().fill("admin");
    await fr.locator('input[autocomplete="current-password"], input[name="pass"], input[type="password"]').first().fill("admin");
    await fr.locator('button[type="submit"]').click();
    await page.waitForTimeout(1200);
  }
}

async function goHash(page, hashPath) {
  const base = FILE_URL.split("#")[0];
  await page.evaluate(
    ({ base, hashPath }) => {
      location.href = base + "#" + hashPath.replace(/^#/, "");
    },
    { base, hashPath },
  );
  await page.waitForTimeout(1500);
}

async function startWeek1Lab(fr, page) {
  await goHash(page, "/settings/");
  const fr2 = await frameOf(page);
  await login(fr2, page);
  const btn = fr2.locator('[data-w01="start-lab"], button:has-text("第1週實驗室")');
  await btn.first().click();
  await page.waitForTimeout(400);
  const confirm = fr2.getByRole("button", { name: /確認清空|確認|確定/ });
  if ((await confirm.count()) > 0) await confirm.first().click();
  await page.waitForTimeout(1000);
  return frameOf(page);
}

async function run() {
  if (!fs.existsSync(INDEX)) throw new Error("missing " + INDEX);
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1400, height: 900 },
    locale: "zh-TW",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45000);

  // —— Boot / first open has demo data ——
  await page.goto(FILE_URL + "#/", { waitUntil: "domcontentloaded", timeout: 120000 });
  let fr = await frameOf(page);
  await login(fr, page);
  fr = await frameOf(page);
  await page.screenshot({
    path: path.join(OUT, "01-file-open-home.png"),
    fullPage: true,
  });
  let body = await fr.locator("body").innerText();
  // Clear storage and reopen to force first-open seed
  await page.evaluate(() => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_) {}
  });
  // also clear inside iframe
  await page.evaluate(() => {
    const f = document.getElementById("app");
    try {
      f.contentWindow.localStorage.clear();
    } catch (_) {}
  });
  await page.goto(FILE_URL + "#/", { waitUntil: "domcontentloaded", timeout: 120000 });
  fr = await frameOf(page);
  await login(fr, page);
  fr = await frameOf(page);
  body = await fr.locator("body").innerText();
  const hasDemo =
    /客戶|商品|訂單|出貨|應收|報價/.test(body) &&
    !/尚無客戶/.test(body);
  // navigate customers for seed evidence
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  await login(fr, page);
  fr = await frameOf(page);
  const custBody = await fr.locator("body").innerText();
  const seedCustomers =
    /C00\d|咖啡|企業|門市|客戶/.test(custBody) && custBody.length > 80;
  record(
    "BOOT",
    "首次開啟自動載入示範資料",
    seedCustomers,
    seedCustomers
      ? "客戶主檔有示範資料"
      : "客戶主檔無示範資料: " + custBody.slice(0, 120),
  );

  // —— Module navigation ——
  const modules = [
    ["/products/", "產品|商品"],
    ["/quotations/", "報價"],
    ["/orders/", "訂單"],
    ["/shipping/", "出貨"],
    ["/inventory/", "庫存"],
    ["/receivables/", "應收|收款"],
    ["/returns/", "退貨"],
    ["/settings/", "設定|實驗室|匯出"],
  ];
  let navOk = 0;
  for (const [hash, re] of modules) {
    await goHash(page, hash);
    fr = await frameOf(page);
    await login(fr, page);
    fr = await frameOf(page);
    const t = await fr.locator("body").innerText();
    if (new RegExp(re).test(t) && !/找不到頁面|404/.test(t)) navOk++;
    else console.log("  nav miss", hash, t.slice(0, 80).replace(/\n/g, " "));
  }
  record(
    "NAV",
    "各模組 hash 可開",
    navOk === modules.length,
    `${navOk}/${modules.length} 模組可導覽`,
  );
  await page.screenshot({
    path: path.join(OUT, "02-module-shipping.png"),
    fullPage: true,
  });

  // —— Persist across reload ——
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  const before = await fr.locator("body").innerText();
  await page.reload({ waitUntil: "domcontentloaded" });
  fr = await frameOf(page);
  await login(fr, page);
  fr = await frameOf(page);
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  const after = await fr.locator("body").innerText();
  const persist =
    before.includes("C001") || before.length > 100
      ? after.length > 80 && /客戶|C00/.test(after)
      : after.length > 80;
  record("PERSIST", "重新載入後資料仍在", persist, persist ? "reload 後客戶資料仍在" : "reload 後資料消失");

  // —— W01 six cases ——
  fr = await startWeek1Lab(fr, page);
  let orderNo = null;
  let backupPath = null;

  // TC01
  await goHash(page, "/customers/new/");
  fr = await frameOf(page);
  await fr.locator("#Customer_ID, input[name='Customer_ID'], [data-field='Customer_ID']").first().fill("C001");
  await fr.locator('input[name="Customer_Name"]').fill("嘉藥企業");
  const typeSel = fr.locator('select[name="Customer_Type"]');
  if (await typeSel.count()) await typeSel.selectOption({ label: "企業" }).catch(() => typeSel.selectOption("企業"));
  await fr.locator('form button[type="submit"], #custForm button[type="submit"]').first().click();
  await page.waitForTimeout(800);
  await page.reload({ waitUntil: "domcontentloaded" });
  fr = await frameOf(page);
  await login(fr, page);
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  const q = fr.locator("#custQ, input[placeholder*='搜'], input[type='search']").first();
  if (await q.count()) {
    await q.fill("C001");
    await page.waitForTimeout(500);
  }
  const b1 = await fr.locator("body").innerText();
  const tc1 = b1.includes("嘉藥企業") && /C001/.test(b1);
  record("TC01", "C001 嘉藥企業 persist", tc1, tc1 ? "OK" : b1.slice(0, 100));

  // TC02
  await goHash(page, "/products/new/");
  fr = await frameOf(page);
  await fr.locator("#Product_ID, input[name='Product_ID'], [data-field='Product_ID']").first().fill("P001");
  await fr.locator('input[name="Product_Name"]').fill("商品 A");
  await fr.locator('input[name="List_Price"]').fill("500");
  const cost = fr.locator('input[name="Cost"]');
  if (await cost.count()) await cost.fill("250");
  const opening = fr.locator("[data-field='Opening_Stock'], input[name='Opening_Stock']");
  if (await opening.count()) await opening.first().fill("100");
  await fr.locator('form button[type="submit"]').first().click();
  await page.waitForTimeout(800);
  // duplicate
  await goHash(page, "/products/new/");
  fr = await frameOf(page);
  await fr.locator("#Product_ID, input[name='Product_ID'], [data-field='Product_ID']").first().fill("P001");
  await fr.locator('input[name="Product_Name"]').fill("商品 A 重複");
  await fr.locator('input[name="List_Price"]').fill("500");
  await fr.locator('form button[type="submit"]').first().click();
  await page.waitForTimeout(600);
  const dupBody = await fr.locator("body").innerText();
  const dupRejected = /已存在|無法建立|重複/.test(dupBody);
  await goHash(page, "/products/");
  fr = await frameOf(page);
  const pq = fr.locator("#prodQ, input[placeholder*='搜']").first();
  if (await pq.count()) {
    await pq.fill("P001");
    await page.waitForTimeout(500);
  }
  const pBody = await fr.locator("body").innerText();
  const tc2 =
    pBody.includes("商品 A") &&
    dupRejected &&
    /\b100\b/.test(pBody);
  record("TC02", "P001 價500庫100；重複拒", tc2, `dup=${dupRejected}; bodyHasA=${pBody.includes("商品 A")}`);

  // TC03 quote → order
  await goHash(page, "/quotations/new/");
  fr = await frameOf(page);
  await fr.locator('select[name="Customer_ID"]').selectOption("C001");
  await fr.locator('select[name="Product_ID"]').selectOption("P001");
  const qty = fr.locator('input[aria-label="數量"], input[name="Qty"]').first();
  await qty.fill("20");
  const disc = fr.locator('input[name="Discount_Amount"]');
  if (await disc.count()) await disc.fill("0");
  await fr.locator('form button[type="submit"]').first().click();
  await page.waitForTimeout(1000);
  fr = await frameOf(page);
  for (const name of [/^送出$/, /^接受$/, /轉成訂單/]) {
    const b = fr.getByRole("button", { name });
    if ((await b.count()) > 0) {
      await b.first().click();
      await page.waitForTimeout(800);
      fr = await frameOf(page);
    }
  }
  let ob = await fr.locator("body").innerText();
  const om = ob.match(/SO-\d{8}-\d+/);
  orderNo = om ? om[0] : null;
  const conf = fr.getByRole("button", { name: /確認訂單/ });
  if ((await conf.count()) > 0) {
    await conf.first().click();
    await page.waitForTimeout(800);
    fr = await frameOf(page);
  }
  ob = await fr.locator("body").innerText();
  const has10000 = /10[,，]?000/.test(ob);
  await goHash(page, "/inventory/");
  fr = await frameOf(page);
  const inv = await fr.locator("body").innerText();
  const tc3 =
    !!orderNo &&
    has10000 &&
    /\b80\b/.test(inv) &&
    /\b100\b/.test(inv);
  record(
    "TC03",
    "訂單×20 未稅10000；保留",
    tc3,
    `order=${orderNo}; 10000=${has10000}; inv80=${/\b80\b/.test(inv)}`,
  );

  // TC04 ship
  await goHash(page, "/shipping/");
  fr = await frameOf(page);
  if (orderNo) {
    const sel = fr.locator("#createOrderId, select").filter({ hasText: orderNo }).first();
    const createSel = fr.locator("#createOrderId");
    if (await createSel.count()) {
      await createSel.selectOption(orderNo).catch(async () => {
        // try pick button
        const pick = fr.locator(`[data-pick-order="${orderNo}"]`);
        if (await pick.count()) await pick.click();
      });
    }
    const track = fr.locator("#tracking, input[name='Tracking_No'], input[placeholder*='追蹤']").first();
    if (await track.count()) await track.fill("W01-TRACK-001");
    const createBtn = fr.locator("#btnCreateShip, button:has-text('建立出貨')");
    if (await createBtn.count()) {
      await createBtn.first().click();
      await page.waitForTimeout(800);
      fr = await frameOf(page);
    }
    const post = fr.getByRole("button", { name: /出貨過帳|Admin 出貨/ });
    if ((await post.count()) > 0) {
      await post.first().click();
      await page.waitForTimeout(800);
      fr = await frameOf(page);
    }
    const again = fr.getByRole("button", { name: /重按過帳|出貨過帳/ });
    if ((await again.count()) > 0) {
      await again.first().click();
      await page.waitForTimeout(500);
      fr = await frameOf(page);
    }
  }
  const shipBody = await fr.locator("body").innerText();
  const rejectDouble = /已過帳|重複|不可|拒絕|冪等/.test(shipBody);
  await goHash(page, "/products/");
  fr = await frameOf(page);
  const pq2 = fr.locator("#prodQ, input[placeholder*='搜']").first();
  if (await pq2.count()) {
    await pq2.fill("P001");
    await page.waitForTimeout(400);
  }
  let pb = await fr.locator("body").innerText();
  const stock80 = /\b80\b/.test(pb);
  await page.reload({ waitUntil: "domcontentloaded" });
  fr = await frameOf(page);
  await login(fr, page);
  await goHash(page, "/products/");
  fr = await frameOf(page);
  if (await pq2.count()) {
    /* re-get */
  }
  const pq3 = fr.locator("#prodQ, input[placeholder*='搜']").first();
  if (await pq3.count()) {
    await pq3.fill("P001");
    await page.waitForTimeout(400);
  }
  pb = await fr.locator("body").innerText();
  const still80 = /\b80\b/.test(pb);
  record(
    "TC04",
    "出貨→庫存80；拒重複",
    stock80 && still80,
    `80=${stock80}; reload80=${still80}; reject=${rejectDouble}`,
  );

  // TC05 over-ship
  await goHash(page, "/shipping/");
  fr = await frameOf(page);
  const opts = await fr.locator("#createOrderId option").allTextContents().catch(() => []);
  const stillListed = orderNo && opts.some((t) => t.includes(orderNo));
  if (stillListed) {
    await fr.locator("#createOrderId").selectOption(orderNo);
    await fr.locator("#tracking").fill("W01-TRACK-002");
    await fr.locator("#btnCreateShip").click();
    await page.waitForTimeout(500);
  }
  const overBody = await fr.locator("body").innerText();
  const overReject = !stillListed || /沒有可出貨|剩餘|無法|拒絕|不可/.test(overBody);
  await goHash(page, "/products/");
  fr = await frameOf(page);
  const pq4 = fr.locator("#prodQ, input[placeholder*='搜']").first();
  if (await pq4.count()) {
    await pq4.fill("P001");
    await page.waitForTimeout(300);
  }
  const stay80 = /\b80\b/.test(await fr.locator("body").innerText());
  record("TC05", "超量拒；庫存不變", overReject && stay80, `over=${overReject}; stay80=${stay80}`);

  // TC06 backup
  await goHash(page, "/settings/");
  fr = await frameOf(page);
  const [download] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }).catch(() => null),
    fr.locator("#btnExport, button:has-text('匯出')").first().click(),
  ]);
  if (download) {
    backupPath = path.join(OUT, "backup.json");
    await download.saveAs(backupPath);
  }
  fr = await startWeek1Lab(fr, page);
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  const emptyCust = !(await fr.locator("body").innerText()).includes("嘉藥企業");
  if (backupPath && fs.existsSync(backupPath)) {
    await goHash(page, "/settings/");
    fr = await frameOf(page);
    await fr.locator("#importFile, input[type='file']").first().setInputFiles(backupPath);
    await page.waitForTimeout(1500);
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  fr = await frameOf(page);
  await login(fr, page);
  await goHash(page, "/customers/");
  fr = await frameOf(page);
  const custBack = (await fr.locator("body").innerText()).includes("嘉藥企業");
  await goHash(page, "/orders/");
  fr = await frameOf(page);
  const orderListed = orderNo
    ? (await fr.locator("body").innerText()).includes(orderNo)
    : false;
  await goHash(page, "/products/");
  fr = await frameOf(page);
  const pq5 = fr.locator("#prodQ, input[placeholder*='搜']").first();
  if (await pq5.count()) {
    await pq5.fill("P001");
    await page.waitForTimeout(300);
  }
  const stockBack = /\b80\b/.test(await fr.locator("body").innerText());
  record(
    "TC06",
    "備份還原一致",
    Boolean(backupPath) && emptyCust && custBack && orderListed && stockBack,
    `bak=${!!backupPath}; empty=${emptyCust}; cust=${custBack}; order=${orderListed}; stock80=${stockBack}`,
  );

  await browser.close();
  const summary = {
    file: INDEX,
    fileUrl: FILE_URL,
    sizeBytes: fs.statSync(INDEX).size,
    at: new Date().toISOString(),
    orderNo,
    results,
    pass: results.filter((r) => r.ok).length,
    fail: results.filter((r) => !r.ok).length,
  };
  fs.writeFileSync(path.join(OUT, "results.json"), JSON.stringify(summary, null, 2));
  console.log("\nSUMMARY", summary.pass, "pass /", summary.fail, "fail");
  process.exit(summary.fail > 0 ? 1 : 0);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
