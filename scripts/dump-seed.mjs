/**
 * Dump demo seed JSON for standalone pack (no browser).
 * Mirrors cloneSeed(): sample-data + week11 shipping demo.
 */
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// Use tsx via dynamic spawn is easier
import { spawnSync } from "node:child_process";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "standalone", "seed.json");

const runner = `
import { writeFileSync } from "fs";
import {
  customers as seedCustomers,
  products as seedProducts,
  orderDetails as seedOrderDetails,
  initialOrders,
  initialQuotations,
  initialQuotationDetails,
  initialStockMoves,
  initialReceivables,
  initialPayments,
  initialUsers,
} from "../src/lib/sample-data.ts";
import { applyWeek11ShippingDemo } from "../src/lib/week11-shipping-seed.ts";
import { applyWeek01LectureDemo } from "../src/lib/week01-lecture-seed.ts";
import { emptyReturnBook } from "../src/lib/return-rules.ts";

function ensureOrderShape(o) {
  return { ...o, Stock_Deducted: o.Stock_Deducted ?? false };
}
function ensureDetailShape(d) {
  return { ...d, Shipped_Qty: d.Shipped_Qty ?? 0 };
}

const base = {
  users: initialUsers.map((u) => ({ ...u })),
  orders: initialOrders.map((o) => ensureOrderShape({ ...o })),
  orderDetails: seedOrderDetails.map((d) => ensureDetailShape({ ...d })),
  customers: seedCustomers.map((c) => ({ ...c })),
  products: seedProducts.map((p) => ({ ...p })),
  quotations: initialQuotations.map((q) => ({ ...q })),
  quotationDetails: initialQuotationDetails.map((d) => ({ ...d })),
  stockMoves: initialStockMoves.map((m) => ({ ...m })),
  stockReservations: [],
  shipments: [],
  shipmentDetails: [],
  deliveryLogs: [],
  receivables: initialReceivables.map((r) => ({ ...r })),
  payments: initialPayments.map((p) => ({ ...p })),
  invoices: [],
  invoiceDetails: [],
  arItems: [],
  receipts: [],
  allocations: [],
  financeAudits: [],
  returnBook: emptyReturnBook(),
  orderAudits: [],
  currentUserId: "U001",
  labMode: null,
  version: 9,
};

const seeded = applyWeek01LectureDemo(applyWeek11ShippingDemo(base));
const p001 = seeded.products.find((p) => p.Product_ID === "P001");
const c001 = seeded.customers.find((c) => c.Customer_ID === "C001");
const so = seeded.orders.find((o) => o.Order_ID === "SO-001");
const p001Orders = seeded.orderDetails.filter((d) => d.Product_ID === "P001");
const p001Moves = seeded.stockMoves.filter((m) => m.Product_ID === "P001");
console.log(JSON.stringify({
  c001: { name: c001?.Customer_Name, contact: c001?.Contact, terms: c001?.Payment_Terms },
  p001: { name: p001?.Product_Name, price: p001?.List_Price, stock: p001?.On_Hand, unit: p001?.Unit },
  so001: so && { status: so.Order_Status, subtotal: so.Subtotal, tax: so.Tax_Amount, total: so.Total_Amount, deducted: so.Stock_Deducted },
  p001OrderLines: p001Orders.length,
  p001Moves: p001Moves.map((m) => ({ id: m.Move_ID, qty: m.Qty, reason: m.Reason || m.Move_Type })),
  customers: seeded.customers.length,
  products: seeded.products.length,
  orders: seeded.orders.length,
  shipments: (seeded.shipments||[]).length,
}, null, 2));
writeFileSync(${JSON.stringify(out)}, JSON.stringify(seeded));
console.log("wrote", ${JSON.stringify(out)}, Buffer.byteLength(JSON.stringify(seeded)));
`;

const tmp = path.join(root, "scripts", "_dump-seed-tmp.mts");
fs.writeFileSync(tmp, runner);
const r = spawnSync("npx", ["--yes", "tsx", tmp], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 50 * 1024 * 1024,
});
console.log(r.stdout);
if (r.stderr) console.error(r.stderr);
fs.unlinkSync(tmp);
process.exit(r.status ?? 1);
