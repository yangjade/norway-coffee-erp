/**
 * Build a working fully-inlined file:// SPA with full demo seed.
 * Base: slim-backup.html (proven file://). Inject seed + extra modules.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const slim = fs.readFileSync(path.join(root, "standalone", "slim-backup.html"), "utf8");
const seed = JSON.parse(
  fs.readFileSync(path.join(root, "standalone", "seed.json"), "utf8"),
);

// Normalize live seed field names → standalone SPA (Reservation_ID / Order_Line)
seed.stockReservations = (seed.stockReservations || []).map((r) => ({
  ...r,
  Reservation_ID: r.Reservation_ID || r.Reserve_ID,
  Order_Line: r.Order_Line || r.Detail_ID,
}));
seed.stockMoves = (seed.stockMoves || []).map((m) => ({
  ...m,
  Move_Type: m.Move_Type || m.Reason,
  Status: m.Status || "Posted",
}));

// Ensure lecture invariants (slides 5–10)
const c001 = seed.customers.find((c) => c.Customer_ID === "C001");
const p001 = seed.products.find((p) => p.Product_ID === "P001");
const so001 = seed.orders.find((o) => o.Order_ID === "SO-001");
if (!c001 || c001.Customer_Name !== "嘉藥企業") throw new Error("C001 seed bad");
if (!p001 || p001.On_Hand !== 80 || p001.List_Price !== 500)
  throw new Error("P001 seed bad (expect On_Hand 80 after ship)");
if (!so001 || so001.Subtotal !== 10000 || so001.Order_Status !== "Confirmed")
  throw new Error("SO-001 seed bad");
const p001Lines = seed.orderDetails.filter((d) => d.Product_ID === "P001");
if (p001Lines.length !== 1 || p001Lines[0].Order_ID !== "SO-001")
  throw new Error("P001 must only appear on SO-001");

const seedLiteral = JSON.stringify(seed);

let html = slim;

html = html.replace(
  'const STORAGE_KEY = "norway-coffee-erp-standalone-w01-v1";',
  `const STORAGE_KEY = "norway-coffee-erp-file-full-v1";
const DEMO_SEED = ${seedLiteral};
function cloneDemo(){
  return JSON.parse(JSON.stringify(DEMO_SEED));
}
function isBlankBusiness(s){
  return !s || (
    Array.isArray(s.customers) && s.customers.length===0 &&
    Array.isArray(s.products) && s.products.length===0 &&
    Array.isArray(s.orders) && s.orders.length===0 &&
    Array.isArray(s.quotations) && s.quotations.length===0
  );
}`,
);

html = html.replace(
  `function emptyState(){
  return {
    version:1, labMode:null, currentUserId:"U001",
    users: USERS.map(u=>({...u})),
    customers:[], products:[], quotations:[], quotationDetails:[],
    orders:[], orderDetails:[],
    stockMoves:[], stockReservations:[],
    shipments:[], shipmentDetails:[],
  };
}
function load(){
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw) return emptyState();
    const p=JSON.parse(raw);
    if(!p||typeof p!=="object") return emptyState();
    const e=emptyState();
    for(const k of Object.keys(e)){ if(Array.isArray(e[k]) && Array.isArray(p[k])) e[k]=p[k]; }
    if(p.labMode==="w01") e.labMode="w01";
    if(typeof p.currentUserId==="string") e.currentUserId=p.currentUserId;
    if(Array.isArray(p.users)&&p.users.length) e.users=p.users;
    return e;
  }catch{ return emptyState(); }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  document.getElementById("persistHint").textContent="資料已同步 · 已儲存於本機";
}
let state=load();`,
  `function emptyState(){
  return {
    version:9, labMode:null, currentUserId:"U001",
    users: USERS.map(u=>({...u})),
    customers:[], products:[], quotations:[], quotationDetails:[],
    orders:[], orderDetails:[],
    stockMoves:[], stockReservations:[],
    shipments:[], shipmentDetails:[],
    deliveryLogs:[], receivables:[], payments:[],
    invoices:[], invoiceDetails:[], arItems:[], receipts:[], allocations:[],
    financeAudits:[], returnBook:{returns:[], returnLines:[], inspections:[], dispositions:[], creditNotes:[], refunds:[], audits:[]},
    orderAudits:[],
  };
}
function ensureW01Lecture(s){
  // 舊 storage migration：upsert 投影片 5–10（SO-001／P001=80）
  if(!s || s.labMode==="w01") return s;
  const demo=cloneDemo();
  const pick=(arr,key,id)=>demo[arr].find(x=>x[key]===id);
  s.customers=s.customers.filter(c=>c.Customer_ID!=="C001");
  s.customers.push(pick("customers","Customer_ID","C001"));
  s.products=s.products.map(p=>p.Product_ID==="P001"?pick("products","Product_ID","P001"):p);
  if(!s.products.some(p=>p.Product_ID==="P001")) s.products.push(pick("products","Product_ID","P001"));
  // strip other P001 usage then add W01 chain from demo
  s.orderDetails=(s.orderDetails||[]).filter(d=>d.Product_ID!=="P001" && d.Order_ID!=="SO-001");
  s.orders=(s.orders||[]).filter(o=>o.Order_ID!=="SO-001");
  s.stockMoves=(s.stockMoves||[]).filter(m=>m.Product_ID!=="P001");
  s.stockReservations=(s.stockReservations||[]).filter(r=>r.Product_ID!=="P001" && r.Order_ID!=="SO-001");
  s.shipments=(s.shipments||[]).filter(x=>x.Order_ID!=="SO-001" && x.Shipment_ID!=="SH-W01-001");
  s.shipmentDetails=(s.shipmentDetails||[]).filter(d=>d.Product_ID!=="P001" && d.Shipment_ID!=="SH-W01-001");
  s.orders.push(pick("orders","Order_ID","SO-001"));
  s.orderDetails.push(...demo.orderDetails.filter(d=>d.Order_ID==="SO-001"));
  s.stockMoves.push(...demo.stockMoves.filter(m=>m.Product_ID==="P001"));
  s.stockReservations.push(...demo.stockReservations.filter(r=>r.Order_ID==="SO-001"));
  s.shipments.push(...demo.shipments.filter(x=>x.Order_ID==="SO-001"));
  s.shipmentDetails.push(...demo.shipmentDetails.filter(d=>d.Shipment_ID==="SH-W01-001"));
  return s;
}
function load(){
  try{
    const raw=localStorage.getItem(STORAGE_KEY);
    if(!raw){
      const demo=cloneDemo();
      demo.labMode=null;
      return demo;
    }
    const p=JSON.parse(raw);
    if(!p||typeof p!=="object") return cloneDemo();
    // 空白且非第1週實驗室 → 自動載入完整示範
    if(p.labMode!=="w01" && isBlankBusiness(p)) return cloneDemo();
    const e=emptyState();
    for(const k of Object.keys(e)){
      if(Array.isArray(e[k]) && Array.isArray(p[k])) e[k]=p[k];
      else if(k==="returnBook" && p.returnBook && typeof p.returnBook==="object") e.returnBook=p.returnBook;
    }
    if(p.labMode==="w01") e.labMode="w01";
    if(typeof p.currentUserId==="string") e.currentUserId=p.currentUserId;
    if(Array.isArray(p.users)&&p.users.length) e.users=p.users;
    return ensureW01Lecture(e);
  }catch{ return cloneDemo(); }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const hint=document.getElementById("persistHint");
  if(hint) hint.textContent="資料已同步 · 已儲存於本機 · file://";
}
let state=load();
save(); // 首次開啟即持久化示範，之後重開不重置`,
);

html = html.replace(
  `function startWeek1Lab(){
  const users=state.users.map(u=>({...u}));
  const uid=state.currentUserId;
  state=emptyState();
  state.users=users;
  state.currentUserId=uid;
  state.labMode="w01";
  save();
  toast("已清空為第1週實驗室（僅保留登入帳號）。","success");
  route();
}`,
  `function startWeek1Lab(){
  const users=state.users.map(u=>({...u}));
  const uid=state.currentUserId;
  state=emptyState();
  state.users=users;
  state.currentUserId=uid;
  state.labMode="w01";
  save();
  toast("已清空為第1週實驗室（僅保留登入帳號）。","success");
  route();
}
function loadDemoData(){
  const uid=state.currentUserId||"U001";
  state=cloneDemo();
  state.currentUserId=uid;
  state.labMode=null;
  save();
  toast("已載入完整示範資料（P001 庫存維持 100，供課間練習）。","success");
  route();
}`,
);

html = html.replace(
  `const NAV=[
  {href:"#/", label:"主頁總覽"},
  {href:"#/customers", label:"客戶主檔"},
  {href:"#/products", label:"產品主檔"},
  {href:"#/quotations", label:"報價單"},
  {href:"#/orders", label:"訂單"},
  {href:"#/shipping", label:"出貨"},
  {href:"#/inventory", label:"庫存查詢與設定"},
  {href:"#/inventory/moves", label:"庫存異動紀錄"},
  {href:"#/inventory/reservations", label:"訂單保留紀錄"},
  {href:"#/settings", label:"設定"},
];`,
  `const NAV=[
  {href:"#/orders", label:"訂單", group:"營運"},
  {href:"#/shipping", label:"出貨", group:"營運"},
  {href:"#/receivables", label:"應收與收款", group:"營運"},
  {href:"#/returns", label:"退貨與售後", group:"營運"},
  {href:"#/reports", label:"報表", group:"營運"},
  {href:"#/", label:"主頁總覽", group:"更多"},
  {href:"#/products", label:"產品主檔", group:"更多"},
  {href:"#/products/pricing", label:"價格設定", group:"更多"},
  {href:"#/customers", label:"客戶主檔", group:"更多"},
  {href:"#/quotations", label:"報價單", group:"更多"},
  {href:"#/orders/history", label:"歷史訂單", group:"更多"},
  {href:"#/quote-to-order", label:"報價轉訂單", group:"更多"},
  {href:"#/inventory", label:"庫存查詢與設定", group:"更多"},
  {href:"#/inventory/documents", label:"庫存單據", group:"更多"},
  {href:"#/inventory/moves", label:"庫存異動紀錄", group:"更多"},
  {href:"#/inventory/reservations", label:"訂單保留紀錄", group:"更多"},
  {href:"#/settings", label:"設定", group:"更多", adminOnly:true},
];`,
);

html = html.replace(
  `function renderNav(){
  const p=path();
  document.getElementById("nav").innerHTML =
    \`<div class="nav-sec">營運</div>\`+
    NAV.map(n=>{
      const active = n.href==="#/" ? (p==="/"||p==="") : p.startsWith(n.href.slice(1));
      return \`<a href="\${n.href}" class="\${active?"active":""}">\${n.label}</a>\`;
    }).join("");
  document.getElementById("userLabel").textContent=currentUser().User_Name+" · "+(isAdmin()?"系統管理者":"員工");
}`,
  `function renderNav(){
  const p=path();
  const groups=["營運","更多"];
  let html="";
  for(const g of groups){
    html+=\`<div class="nav-sec">\${g}</div>\`;
    html+=NAV.filter(n=>n.group===g && !(n.adminOnly && !isAdmin())).map(n=>{
      let active=false;
      if(n.href==="#/") active=(p==="/"||p==="");
      else if(n.href==="#/orders") active=(p==="/orders"||p==="/orders/");
      else if(n.href==="#/inventory") active=(p==="/inventory"||p==="/inventory/");
      else active=p===n.href.slice(1) || p.startsWith(n.href.slice(1)+"/") || p===n.href.slice(1).replace(/\\/$/,"");
      return \`<a href="\${n.href}" class="\${active?"active":""}">\${n.label}</a>\`;
    }).join("");
  }
  document.getElementById("nav").innerHTML=html;
  document.getElementById("userLabel").textContent=currentUser().User_Name+" · "+(isAdmin()?"系統管理者":"員工");
}`,
);

// Expand home description
html = html.replace(
  "挪威的咖啡經銷 ERP 本機單檔（W01 講義驗收）",
  "挪威的咖啡經銷 ERP 完整單檔（示範種子＋課間練習3／W01）",
);

// Add extra views before viewSettings
html = html.replace(
  "function viewSettings(){",
  `function viewReceivables(){
  const rows=state.receivables||[];
  const pays=state.payments||[];
  return pageHeader("應收與收款","示範應收／收款（本機單檔）")+
    \`<div class="table-shell"><table><thead><tr><th>應收</th><th>訂單</th><th>金額</th><th>已收</th><th>狀態</th></tr></thead><tbody>
    \${rows.length?rows.slice(0,80).map(r=>\`<tr><td class="mono">\${r.AR_ID||r.Receivable_ID||"—"}</td>
      <td class="mono">\${r.Order_ID||"—"}</td><td>NT$ \${fmt(r.Amount||r.Total_Amount||0)}</td>
      <td>NT$ \${fmt(r.Paid_Amount||r.Paid||0)}</td><td>\${r.Status||r.Receivable_Status||"—"}</td></tr>\`).join(""):
      \`<tr><td colspan="5" style="text-align:center;color:var(--muted)">尚無應收</td></tr>\`}
    </tbody></table></div>
    <h2 class="font-display" style="font-size:1rem;margin-top:1.25rem">收款紀錄</h2>
    <div class="table-shell"><table><thead><tr><th>收款</th><th>應收</th><th>金額</th><th>日期</th></tr></thead><tbody>
    \${pays.length?pays.slice(0,80).map(p=>\`<tr><td class="mono">\${p.Payment_ID||"—"}</td><td class="mono">\${p.AR_ID||"—"}</td>
      <td>NT$ \${fmt(p.Amount||0)}</td><td>\${p.Payment_Date||"—"}</td></tr>\`).join(""):
      \`<tr><td colspan="4" style="text-align:center;color:var(--muted)">尚無收款</td></tr>\`}
    </tbody></table></div>\`;
}
function viewReturns(){
  const book=state.returnBook||{};
  const rows=book.returns||[];
  return pageHeader("退貨與售後","示範退貨簿（本機單檔）")+
    \`<div class="table-shell"><table><thead><tr><th>退貨單</th><th>訂單</th><th>狀態</th><th>日期</th></tr></thead><tbody>
    \${rows.length?rows.map(r=>\`<tr><td class="mono">\${r.Return_ID||"—"}</td><td class="mono">\${r.Order_ID||"—"}</td>
      <td>\${r.Status||"—"}</td><td>\${r.Return_Date||r.Created_At||"—"}</td></tr>\`).join(""):
      \`<tr><td colspan="4" style="text-align:center;color:var(--muted)">尚無退貨（可於設定載入示範後由第13週流程產生）</td></tr>\`}
    </tbody></table></div>\`;
}
function viewReports(){
  const cust=state.customers.length, prod=state.products.length, ord=state.orders.length;
  const ship=(state.shipments||[]).filter(s=>s.Shipment_Status==="Posted").length;
  const ar=(state.receivables||[]).length;
  return pageHeader("報表","本機彙總")+
    \`<div class="panel"><div class="totals">
      <div class="row"><span>客戶數</span><span>\${cust}</span></div>
      <div class="row"><span>商品數</span><span>\${prod}</span></div>
      <div class="row"><span>訂單數</span><span>\${ord}</span></div>
      <div class="row"><span>已過帳出貨</span><span>\${ship}</span></div>
      <div class="row"><span>應收筆數</span><span>\${ar}</span></div>
      <div class="row"><span>P001 現有庫存</span><span>\${(state.products.find(p=>p.Product_ID==="P001")||{}).On_Hand ?? "—"}</span></div>
    </div></div>\`;
}
function viewPricing(){
  const rows=state.products.filter(p=>p.Is_Active);
  return pageHeader("價格設定","牌價一覽")+
    \`<div class="table-shell"><table><thead><tr><th>商品</th><th>名稱</th><th>單位</th><th>牌價</th><th>成本</th></tr></thead><tbody>
    \${rows.map(p=>\`<tr><td class="mono">\${p.Product_ID}</td><td>\${p.Product_Name}</td><td>\${p.Unit}</td>
      <td>NT$ \${fmt(p.List_Price)}</td><td>NT$ \${fmt(p.Cost)}</td></tr>\`).join("")}
    </tbody></table></div>\`;
}
function viewOrderHistory(){
  const rows=[...state.orders].sort((a,b)=>b.Order_Date.localeCompare(a.Order_Date));
  return pageHeader("歷史訂單","全部訂單")+
    \`<div class="table-shell"><table><thead><tr><th>訂單</th><th>客戶</th><th>日期</th><th>狀態</th><th>總額</th></tr></thead><tbody>
    \${rows.map(o=>\`<tr><td class="mono"><a href="#/orders/\${o.Order_ID}">\${o.Order_ID}</a></td>
      <td>\${customerName(o.Customer_ID)}</td><td>\${o.Order_Date}</td><td>\${o.Order_Status}</td>
      <td>NT$ \${fmt(o.Total_Amount)}</td></tr>\`).join("")}
    </tbody></table></div>\`;
}
function viewQuoteToOrder(){
  const accepted=state.quotations.filter(q=>q.Status==="Accepted");
  return pageHeader("報價轉訂單","已接受報價")+
    \`<div class="table-shell"><table><thead><tr><th>報價</th><th>客戶</th><th>總額</th><th></th></tr></thead><tbody>
    \${accepted.length?accepted.map(q=>\`<tr><td class="mono"><a href="#/quotations/\${q.Quote_ID}">\${q.Quote_ID}</a></td>
      <td>\${customerName(q.Customer_ID)}</td><td>NT$ \${fmt(q.Total_Amount||q.Total||0)}</td>
      <td><a class="btn-ghost" href="#/quotations/\${q.Quote_ID}">開啟</a></td></tr>\`).join(""):
      \`<tr><td colspan="4" style="text-align:center;color:var(--muted)">無已接受報價</td></tr>\`}
    </tbody></table></div>\`;
}
function viewDocuments(){
  const ships=state.shipments||[];
  return pageHeader("庫存單據","出貨單據一覽")+
    \`<div class="table-shell"><table><thead><tr><th>出貨單</th><th>訂單</th><th>狀態</th><th>追蹤號</th></tr></thead><tbody>
    \${ships.length?ships.map(s=>\`<tr><td class="mono">\${s.Shipment_ID}</td><td class="mono"><a href="#/orders/\${s.Order_ID}">\${s.Order_ID}</a></td>
      <td>\${s.Shipment_Status}</td><td>\${s.Tracking_No||"—"}</td></tr>\`).join(""):
      \`<tr><td colspan="4" style="text-align:center;color:var(--muted)">尚無出貨單據</td></tr>\`}
    </tbody></table></div>\`;
}
function viewSettings(){`,
);

// Settings: add load demo button
html = html.replace(
  `<button type="button" class="btn-primary" data-w01="start-lab" id="btnWeek1Lab">第1週實驗室（清空）</button>`,
  `<button type="button" class="btn-primary" data-w01="start-lab" id="btnWeek1Lab">第1週實驗室（清空）</button>
        <button type="button" class="btn-ghost" id="btnLoadDemo">載入完整示範資料</button>`,
);

html = html.replace(
  `document.getElementById("btnWeek1Confirm")&&document.getElementById("btnWeek1Confirm").addEventListener("click",()=>{
      document.getElementById("settingsDialog").classList.add("hidden");
      startWeek1Lab();
    });`,
  `document.getElementById("btnWeek1Confirm")&&document.getElementById("btnWeek1Confirm").addEventListener("click",()=>{
      document.getElementById("settingsDialog").classList.add("hidden");
      startWeek1Lab();
    });
    document.getElementById("btnLoadDemo")&&document.getElementById("btnLoadDemo").addEventListener("click",()=>loadDemoData());`,
);

// Router cases
html = html.replace(
  `else if(p==="/inventory/reservations"){ html=viewReservations(); }
  else if(p==="/settings"){ html=viewSettings(); }
  else { html=\`<div class="notice error">找不到頁面 \${p}</div><a href="#/">回主頁</a>\`; }`,
  `else if(p==="/inventory/reservations"){ html=viewReservations(); }
  else if(p==="/inventory/documents"){ html=viewDocuments(); }
  else if(p==="/receivables"){ html=viewReceivables(); }
  else if(p==="/returns"){ html=viewReturns(); }
  else if(p==="/products/pricing"){ html=viewPricing(); }
  else if(p==="/orders/history"){ html=viewOrderHistory(); }
  else if(p==="/quote-to-order"){ html=viewQuoteToOrder(); }
  else if(p==="/reports"){ html=viewReports(); }
  else if(p==="/settings"){ html=viewSettings(); }
  else { html=\`<div class="notice error">找不到頁面 \${p}</div><a href="#/">回主頁</a>\`; }`,
);

// Title / brand hint
html = html.replace(
  "挪威的咖啡·ERP 單檔",
  "挪威的咖啡·ERP 完整單檔",
);
html = html.replace(
  "<title>挪威的咖啡｜配銷 ERP（單檔）</title>",
  "<title>挪威的咖啡｜配銷 ERP（完整單檔 file://）</title>",
);

// Fix export to avoid depending on blob if blocked — use data URI
html = html.replace(
  `function exportBackup(){
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);
  a.download="norway-coffee-erp-backup-"+today()+".json";
  a.click();
  URL.revokeObjectURL(a.href);
  toast("已匯出本機備份 JSON","success");
}`,
  `function exportBackup(){
  const json=JSON.stringify(state,null,2);
  const a=document.createElement("a");
  a.href="data:application/json;charset=utf-8,"+encodeURIComponent(json);
  a.download="norway-coffee-erp-backup-"+today()+".json";
  a.click();
  toast("已匯出本機備份 JSON","success");
}`,
);

const dests = [
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full/index.html",
  path.join(root, "standalone", "index.html"),
];
for (const d of dests) {
  fs.mkdirSync(path.dirname(d), { recursive: true });
  fs.writeFileSync(d, html, "utf8");
}
console.log(
  JSON.stringify(
    {
      bytes: Buffer.byteLength(html),
      dests,
      c001: c001.Customer_Name,
      p001: {
        name: p001.Product_Name,
        price: p001.List_Price,
        stock: p001.On_Hand,
        unit: p001.Unit,
      },
      seed: {
        customers: seed.customers.length,
        products: seed.products.length,
        orders: seed.orders.length,
        shipments: (seed.shipments || []).length,
      },
    },
    null,
    2,
  ),
);
