import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const INDEX =
  process.argv[2] ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full/index.html";
const OUT =
  process.env.W01_OUT ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full";
const isHttp = INDEX.startsWith("http");
const url = isHttp ? INDEX.replace(/\/$/, "") + "/" : pathToFileURL(path.resolve(INDEX)).href;

fs.mkdirSync(OUT, { recursive: true });
const tag = process.env.W01_PHASE || (isHttp ? "live" : "file");

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 120)));

await page.goto(isHttp ? url : url + "#/login", {
  waitUntil: "domcontentloaded",
  timeout: 120000,
});
await page.evaluate(() => {
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch (_) {}
});
await page.reload({ waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(1500);

// login if needed
const body0 = await page.locator("body").innerText();
if (/登入|帳號/.test(body0) || /password|密碼/i.test(body0)) {
  const user = page.locator('input[autocomplete="username"], input[name="user"], input[type="text"]').first();
  const pass = page.locator('input[autocomplete="current-password"], input[type="password"]').first();
  if (await user.count()) {
    await user.fill("admin");
    await pass.fill("admin");
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1500);
  }
}

async function go(hash) {
  if (isHttp) {
    const base = url.replace(/\/$/, "");
    // live uses path routing with basePath
    const pathPart = hash.replace(/^#/, "") || "/";
    await page.goto(base + pathPart, { waitUntil: "domcontentloaded", timeout: 60000 });
  } else {
    await page.evaluate((h) => {
      location.hash = h;
    }, hash);
  }
  await page.waitForTimeout(900);
}

const results = [];
function rec(id, ok, actual) {
  results.push({ id, ok, actual });
  console.log(`${ok ? "PASS" : "FAIL"} ${id} — ${actual}`);
}

await go(isHttp ? "/orders/" : "#/orders");
let t = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, `${tag}-orders.png`), fullPage: true });
rec(
  "SO-001",
  /SO-001/.test(t) && (/10[,，]?000/.test(t) || /10[,，]?500/.test(t) || /Confirmed|已確認/.test(t)),
  t.includes("SO-001") ? "訂單列表有 SO-001" : t.slice(0, 120),
);

if (isHttp) {
  await go("/orders/view/?id=" + encodeURIComponent("SO-001"));
} else {
  await go("#/orders/SO-001");
}
t = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, `${tag}-order-detail.png`), fullPage: true });
rec(
  "ORDER-DETAIL",
  /SO-001/.test(t) && /10[,，]?000/.test(t) && /Confirmed|已確認/.test(t),
  `detail has order+10000+confirmed=${/Confirmed|已確認/.test(t)}`,
);

await go(isHttp ? "/products/" : "#/products");
t = await page.locator("body").innerText();
const prodQ = page.locator("#prodQ, input[placeholder*='搜']").first();
if (await prodQ.count()) {
  await prodQ.fill("P001");
  await page.waitForTimeout(400);
  t = await page.locator("body").innerText();
}
await page.screenshot({ path: path.join(OUT, `${tag}-p001-stock.png`), fullPage: true });
rec("P001-80", /商品A/.test(t) && /\b80\b/.test(t), `商品A+80=${/商品A/.test(t) && /\b80\b/.test(t)}`);

await go(isHttp ? "/inventory/moves/" : "#/inventory/moves");
t = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, `${tag}-stock-moves.png`), fullPage: true });
rec(
  "MOVES",
  (/期初/.test(t) || /\+?100/.test(t)) && (/出貨|出庫/.test(t) || /-20/.test(t)),
  `moves text has open/ship markers`,
);

await go(isHttp ? "/shipping/" : "#/shipping");
t = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, `${tag}-shipping.png`), fullPage: true });
rec("SHIP", /SH-W01-001|Posted|已過帳|出貨/.test(t), "出貨頁可見示範出貨");

await go(isHttp ? "/customers/" : "#/customers");
t = await page.locator("body").innerText();
rec("C001", /嘉藥企業/.test(t) && /月結30天/.test(t), "客戶嘉藥企業／月結30天");

// persist
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
if (/登入|密碼/.test(await page.locator("body").innerText())) {
  await page.locator('input[autocomplete="username"], input[type="text"]').first().fill("admin");
  await page.locator('input[type="password"]').first().fill("admin");
  await page.locator('button[type="submit"]').click();
  await page.waitForTimeout(1000);
}
await go(isHttp ? "/orders/" : "#/orders");
t = await page.locator("body").innerText();
rec("PERSIST", /SO-001/.test(t), "重載後仍見 SO-001");

const seed = await page.evaluate(() => {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
  const raw =
    localStorage.getItem("norway-coffee-erp-file-full-v1") ||
    localStorage.getItem("norway-coffee-erp-demo-v9");
  if (!raw) return { keys, ok: false };
  const j = JSON.parse(raw);
  const p = (j.products || []).find((x) => x.Product_ID === "P001");
  const o = (j.orders || []).find((x) => x.Order_ID === "SO-001");
  return {
    ok: true,
    keys,
    stock: p?.On_Hand,
    subtotal: o?.Subtotal,
    status: o?.Order_Status,
  };
});
rec("STORAGE", seed.ok && seed.stock === 80 && seed.subtotal === 10000, JSON.stringify(seed));

console.log("\nSUMMARY", results.filter((r) => r.ok).length, "/", results.length);
fs.writeFileSync(
  path.join(OUT, `${tag}-slides-results.json`),
  JSON.stringify({ url, results, errors, seed }, null, 2),
);
await browser.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
