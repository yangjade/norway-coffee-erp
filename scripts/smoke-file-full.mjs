import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import path from "node:path";
import fs from "node:fs";

const INDEX =
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full/index.html";
const OUT =
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full";
const url = pathToFileURL(INDEX).href;

fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
page.on("console", (m) => {
  const t = m.text();
  if (
    m.type() === "error" ||
    t.includes("blob:null") ||
    t.includes("Not allowed to load local resource: blob")
  ) {
    errors.push(m.type() + ":" + t.slice(0, 200));
  }
});
page.on("pageerror", (e) => errors.push("PE:" + String(e.message).slice(0, 200)));

await page.goto(url + "#/login", { waitUntil: "domcontentloaded" });
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(400);
await page.fill('input[autocomplete="username"]', "admin");
await page.fill('input[autocomplete="current-password"]', "admin");
await page.click('button[type="submit"]');
await page.waitForTimeout(800);

let body = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, "01-file-open-home.png"), fullPage: true });

// customers seed
await page.evaluate(() => {
  location.hash = "#/customers";
});
await page.waitForTimeout(500);
const custBody = await page.locator("body").innerText();
await page.screenshot({ path: path.join(OUT, "02-customers-seed.png"), fullPage: true });

const seedCheck = await page.evaluate(() => {
  const raw = localStorage.getItem("norway-coffee-erp-file-full-v1");
  const j = JSON.parse(raw);
  const c = j.customers.find((x) => x.Customer_ID === "C001");
  const p = j.products.find((x) => x.Product_ID === "P001");
  return {
    custCount: j.customers.length,
    prodCount: j.products.length,
    orderCount: j.orders.length,
    shipCount: (j.shipments || []).length,
    c001: {
      name: c.Customer_Name,
      contact: c.Contact,
      terms: c.Payment_Terms,
    },
    p001: {
      name: p.Product_Name,
      price: p.List_Price,
      stock: p.On_Hand,
      unit: p.Unit,
    },
    p001InOrders: j.orderDetails.some((d) => d.Product_ID === "P001"),
    p001InMoves: (j.stockMoves || []).some((m) => m.Product_ID === "P001"),
  };
});

// navigate modules
const mods = [
  "#/products",
  "#/orders",
  "#/shipping",
  "#/inventory",
  "#/receivables",
  "#/returns",
  "#/reports",
  "#/settings",
];
let navOk = 0;
for (const h of mods) {
  await page.evaluate((hh) => {
    location.hash = hh;
  }, h);
  await page.waitForTimeout(350);
  const t = await page.locator("body").innerText();
  if (t.length > 40 && !/找不到頁面/.test(t)) navOk++;
}

// persist reload
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(500);
if (/登入/.test(await page.locator("body").innerText())) {
  await page.fill('input[autocomplete="username"]', "admin");
  await page.fill('input[autocomplete="current-password"]', "admin");
  await page.click('button[type="submit"]');
  await page.waitForTimeout(500);
}
await page.evaluate(() => {
  location.hash = "#/customers";
});
await page.waitForTimeout(400);
const afterReload = await page.locator("body").innerText();
const persist = afterReload.includes("嘉藥企業");

console.log(
  JSON.stringify(
    {
      size: fs.statSync(INDEX).size,
      bodyHome: body.slice(0, 200).replace(/\n/g, " | "),
      custHasJiaYao: custBody.includes("嘉藥企業"),
      seedCheck,
      navOk,
      navTotal: mods.length,
      persist,
      errors: errors.slice(0, 10),
      hasBlobErr: errors.some((e) => e.includes("blob")),
    },
    null,
    2,
  ),
);

await browser.close();

const pass =
  seedCheck.p001.stock === 100 &&
  seedCheck.p001.price === 500 &&
  seedCheck.p001.name === "商品A" &&
  seedCheck.c001.name === "嘉藥企業" &&
  seedCheck.c001.contact === "王小明" &&
  seedCheck.c001.terms === "月結30天" &&
  !seedCheck.p001InOrders &&
  !seedCheck.p001InMoves &&
  navOk === mods.length &&
  persist &&
  !errors.some((e) => e.includes("blob:null"));
process.exit(pass ? 0 : 1);
