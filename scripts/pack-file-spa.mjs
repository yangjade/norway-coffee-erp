/**
 * Pack Next static export → one file:// HTML.
 * NO blob URLs. Inline <script>/<style> only; fonts as data: URI.
 * Same-document mount (no document.write) so hooks/VFS stay alive.
 *
 * node scripts/pack-file-spa.mjs [outDir] [destHtml]
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const outDir = path.resolve(process.argv[2] || path.join(ROOT, "out"));
const dest =
  process.argv[3] ||
  "/cursor/stores/bc-6d98469b-d42e-4643-9ca4-061a71053cef/media/w01-index-full/index.html";

function walk(dir, base = "", out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "." || ent.name === "..") continue;
    if (ent.name.startsWith(".") && ent.name !== ".nojekyll") continue;
    const rel = path.join(base, ent.name);
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, rel, out);
    else out.push({ rel: rel.replace(/\\/g, "/"), full });
  }
  return out;
}

function mimeOf(p) {
  const ext = path.extname(p).toLowerCase();
  return (
    {
      ".html": "text/html; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".json": "application/json",
      ".txt": "text/plain; charset=utf-8",
      ".svg": "image/svg+xml",
      ".ico": "image/x-icon",
      ".woff": "font/woff",
      ".woff2": "font/woff2",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
    }[ext] || "application/octet-stream"
  );
}

const files = walk(outDir).filter(
  (f) => !f.rel.endsWith(".marker") && f.rel !== ".nojekyll",
);
const index = [];
const parts = [];
let offset = 0;
for (const f of files) {
  const buf = fs.readFileSync(f.full);
  const key = "/" + f.rel.replace(/\\/g, "/");
  index.push([key, offset, buf.length, mimeOf(key)]);
  parts.push(buf);
  offset += buf.length;
}
const meta = Buffer.from(JSON.stringify({ v: 4, index }), "utf8");
const payload = Buffer.concat([
  Buffer.from(String(meta.length).padStart(8, "0")),
  meta,
  ...parts,
]);
const gz = zlib.gzipSync(payload, { level: 9 });
const b64 = gz.toString("base64");

const runtime = `
(function () {
  "use strict";
  var B64 = ${JSON.stringify(b64)};
  var vfs = null;
  var textCache = Object.create(null);
  var dataCache = Object.create(null);
  var hooksOn = false;
  var mounting = false;

  function b64ToU8(s) {
    var bin = atob(s);
    var u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8;
  }
  function u8ToB64(u8) {
    var CHUNK = 0x8000, s = "";
    for (var i = 0; i < u8.length; i += CHUNK) {
      s += String.fromCharCode.apply(null, u8.subarray(i, i + CHUNK));
    }
    return btoa(s);
  }
  function dec(u8) { return new TextDecoder("utf-8").decode(u8); }
  function pathExt(p) {
    var i = p.lastIndexOf(".");
    return i >= 0 ? p.slice(i) : "";
  }
  function stripBase(pathname) {
    var p = pathname || "/";
    if (p.indexOf("/norway-coffee-erp/") === 0) p = p.slice("/norway-coffee-erp".length);
    else if (p === "/norway-coffee-erp") p = "/";
    if (p.charAt(0) !== "/") p = "/" + p;
    return p;
  }
  function candidates(pathname, search) {
    var p = stripBase(pathname);
    var out = [], add = function (x) { if (x && out.indexOf(x) < 0) out.push(x); };
    add(p);
    if (p.slice(-1) === "/") { add(p + "index.html"); add(p + "index.txt"); }
    else { add(p + ".html"); add(p + "/index.html"); add(p + "/index.txt"); add(p + ".txt"); }
    if (search && search.indexOf("_rsc") >= 0) add(p.replace(/\\/?$/, "/") + "index.txt");
    return out;
  }
  function lookup(pathname, search) {
    if (!vfs) return null;
    var list = candidates(pathname, search || "");
    for (var i = 0; i < list.length; i++) {
      if (vfs[list[i]]) return Object.assign({ path: list[i] }, vfs[list[i]]);
    }
    var p = stripBase(pathname), m;
    if ((m = /^\\/customers\\/([^/]+)\\/?$/.exec(p)) && m[1] !== "new") {
      for (var k in vfs) if (/^\\/customers\\/C\\d+\\/index\\.html$/.test(k)) return Object.assign({ path: k }, vfs[k]);
    }
    if ((m = /^\\/products\\/([^/]+)\\/?$/.exec(p)) && m[1] !== "new" && m[1] !== "pricing") {
      for (var k2 in vfs) if (/^\\/products\\/P\\d+\\/index\\.html$/.test(k2)) return Object.assign({ path: k2 }, vfs[k2]);
    }
    if ((m = /^\\/quotations\\/([^/]+)\\/?$/.exec(p)) && m[1] !== "new") {
      for (var k3 in vfs) if (/^\\/quotations\\/.+\\/index\\.html$/.test(k3) && k3.indexOf("/new/") < 0)
        return Object.assign({ path: k3 }, vfs[k3]);
    }
    if ((m = /^\\/orders\\/([^/]+)\\/?$/.exec(p)) && m[1] !== "view" && m[1] !== "history") {
      if (vfs["/orders/view/index.html"])
        return Object.assign({ path: "/orders/view/index.html" }, vfs["/orders/view/index.html"]);
    }
    if (vfs["/404.html"]) return Object.assign({ path: "/404.html" }, vfs["/404.html"]);
    return null;
  }
  function asText(entry) {
    if (!entry) return "";
    if (textCache[entry.path] != null) return textCache[entry.path];
    return (textCache[entry.path] = dec(entry.u8));
  }
  function asDataUri(entry) {
    if (!entry) return "";
    if (dataCache[entry.path]) return dataCache[entry.path];
    var mime = (entry.mime || "application/octet-stream").split(";")[0];
    return (dataCache[entry.path] = "data:" + mime + ";base64," + u8ToB64(entry.u8));
  }
  function resolveAsset(url, baseDir) {
    if (!url || url.indexOf("data:") === 0 || url.indexOf("blob:") === 0) return null;
    if (url.charAt(0) === "#") return null;
    try {
      var abs = (url.indexOf("file:") === 0 || url.indexOf("http:") === 0 || url.indexOf("https:") === 0)
        ? new URL(url)
        : new URL(url, "https://virtual.local" + (baseDir || "/"));
      return lookup(abs.pathname, abs.search);
    } catch (e) { return null; }
  }
  function rewriteCssText(css) {
    // 直接拿掉 @font-face，避免任何 file:///_next 字型請求
    var out = css.replace(/@font-face\\s*\\{[^}]*\\}/gi, "/* font stripped for file:// */");
    out = out.replace(/url\\(([^)]+)\\)/g, function (_, raw) {
      var u = raw.trim().replace(/^['"]|['"]$/g, "");
      if (u.indexOf("data:") === 0) return "url(" + raw + ")";
      if (/\\/(norway-coffee-erp\\/)?_next\\//.test(u) || /\\.woff2?(\\?|$)/i.test(u)) {
        var hit = resolveAsset(u, "/");
        if (hit) return "url(" + JSON.stringify(asDataUri(hit)) + ")";
        return "url(data:application/octet-stream;base64,)";
      }
      var hit2 = resolveAsset(u, "/");
      if (!hit2) return "url(data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7)";
      return "url(" + JSON.stringify(asDataUri(hit2)) + ")";
    });
    return out;
  }

  function installHooks() {
    if (hooksOn) return;
    hooksOn = true;

    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      try {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.indexOf("data:") === 0) return origFetch(input, init);
        var abs = new URL(url, "https://virtual.local/");
        var hit = lookup(abs.pathname, abs.search);
        if (hit) {
          return Promise.resolve(new Response(hit.u8.slice(0), {
            status: 200,
            headers: { "Content-Type": hit.mime, "Cache-Control": "no-store" }
          }));
        }
      } catch (e) {}
      return origFetch(input, init).catch(function () {
        return new Response("missing", { status: 404 });
      });
    };

    // webpack: script.src = chunk → INLINE text only (never blob / never real src)
    var sdesc = Object.getOwnPropertyDescriptor(HTMLScriptElement.prototype, "src");
    if (sdesc && sdesc.set) {
      Object.defineProperty(HTMLScriptElement.prototype, "src", {
        configurable: true,
        enumerable: true,
        get: function () { return this.getAttribute("data-nc-src") || ""; },
        set: function (v) {
          var url = String(v || "");
          this.setAttribute("data-nc-src", url);
          var hit = resolveAsset(url, "/");
          if (!hit) return; // 忽略無法解析的外部腳本，切勿寫入 file:// src
          var code = asText(hit);
          if (this.parentNode) {
            var c = document.createElement("script");
            c.setAttribute("data-nc-app", "1");
            c.setAttribute("data-nc", hit.path);
            c.text = code;
            this.parentNode.replaceChild(c, this);
          } else {
            this.text = code;
          }
        }
      });
    }

    var ldesc = Object.getOwnPropertyDescriptor(HTMLLinkElement.prototype, "href");
    if (ldesc && ldesc.set) {
      Object.defineProperty(HTMLLinkElement.prototype, "href", {
        configurable: true,
        enumerable: true,
        get: function () { return this.getAttribute("data-nc-href") || ""; },
        set: function (v) {
          this.setAttribute("data-nc-href", String(v));
          var url = String(v || "");
          // 字型 preload／stylesheet 一律不指向 file:///_next
          if (/\\.woff2?(\\?|$)/i.test(url) || /font/i.test(this.rel || "") || /font/i.test(this.getAttribute("as") || "")) {
            var fh = resolveAsset(url, "/");
            if (fh) {
              try { ldesc.set.call(this, asDataUri(fh)); } catch (e) {}
            }
            // 否則保持不設 src，避免 CORS
            return;
          }
          var hit = resolveAsset(url, "/");
          if (hit && /\\.css(\\?|$)/i.test(hit.path)) {
            var st = document.createElement("style");
            st.setAttribute("data-nc-app", "1");
            st.setAttribute("data-nc", hit.path);
            st.textContent = rewriteCssText(asText(hit));
            (document.head || document.documentElement).appendChild(st);
            return;
          }
          if (hit && (/favicon|\\.ico/i.test(hit.path) || /image\\//.test(hit.mime))) {
            try { ldesc.set.call(this, asDataUri(hit)); } catch (e) {}
            return;
          }
          // 忽略其他絕對路徑
        }
      });
    }

    var origPush = history.pushState.bind(history);
    var origReplace = history.replaceState.bind(history);
    function syncHash(url) {
      try {
        var u = new URL(String(url), "https://virtual.local/");
        var p = stripBase(u.pathname);
        if (p.slice(-1) !== "/" && !pathExt(p)) p += "/";
        var want = "#" + p + (u.search || "");
        if ((location.hash || "#/") !== want) {
          origReplace(history.state, "", location.href.split("#")[0] + want);
        }
      } catch (e) {}
    }
    history.pushState = function (state, title, url) {
      var r = origPush(state, title, url);
      if (url != null) syncHash(url);
      return r;
    };
    history.replaceState = function (state, title, url) {
      var r = origReplace(state, title, url);
      if (url != null) syncHash(url);
      return r;
    };

    // 阻止 Next 在 file:// 上 hard-navigate 到 /_next 或 /norway-coffee-erp（會變空白頁）
    function normalizeAppPath(url) {
      try {
        var u = new URL(String(url), "https://virtual.local" + stripBase(location.pathname));
        var p = stripBase(u.pathname);
        if (p.indexOf("/_next/") === 0) return null;
        if (p.slice(-1) !== "/" && !pathExt(p)) p += "/";
        return "#" + p + (u.search || "");
      } catch (e) { return null; }
    }
    function blockHardNav(url) {
      var abs;
      try { abs = new URL(String(url), location.href); } catch (e) { return false; }
      if (abs.protocol !== "file:") return false;
      var our = location.pathname;
      if (abs.pathname === our) return false; // same file, ok (hash)
      var hash = normalizeAppPath(abs.pathname + abs.search);
      if (hash) {
        history.replaceState(history.state, "", location.href.split("#")[0] + hash);
        return true;
      }
      return true; // block unknown
    }
    var locAssign = Location.prototype.assign;
    var locReplace = Location.prototype.replace;
    Location.prototype.assign = function (url) {
      if (blockHardNav(url)) return;
      return locAssign.call(this, url);
    };
    Location.prototype.replace = function (url) {
      if (blockHardNav(url)) return;
      return locReplace.call(this, url);
    };
    try {
      var hrefDesc = Object.getOwnPropertyDescriptor(Location.prototype, "href");
      if (hrefDesc && hrefDesc.set) {
        Object.defineProperty(Location.prototype, "href", {
          configurable: true,
          enumerable: true,
          get: hrefDesc.get,
          set: function (v) {
            if (blockHardNav(v)) return;
            hrefDesc.set.call(this, v);
          }
        });
      }
    } catch (e) {}

    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href") || "";
      if (!href || href.charAt(0) === "#" || href.indexOf("mailto:") === 0) return;
      try {
        var u = new URL(href, location.href);
        if (u.protocol === "file:" && u.pathname !== location.pathname) {
          e.preventDefault();
          e.stopPropagation();
          var hash = normalizeAppPath(u.pathname + u.search);
          if (hash) history.replaceState(history.state, "", location.href.split("#")[0] + hash);
        }
      } catch (err) {}
    }, true);
  }

  function routePagePath() {
    var h = (location.hash || "#/").replace(/^#/, "");
    if (h.charAt(0) !== "/") h = "/" + h;
    var u = new URL("https://virtual.local" + h);
    var p = u.pathname;
    if (p.slice(-1) !== "/" && !pathExt(p)) p += "/";
    var hit = lookup(p, u.search);
    if (hit) return hit.path;
    if (vfs["/index.html"]) return "/index.html";
    return null;
  }

  function clearAppDom() {
    document.querySelectorAll("[data-nc-app]").forEach(function (n) { n.remove(); });
    // wipe body except keep nothing — full replace
    document.body.innerHTML = "";
    // drop next leftover head tags from prior mount
    Array.prototype.slice.call(document.head.children).forEach(function (n) {
      if (n.getAttribute && n.getAttribute("data-nc-boot") === "1") return;
      if (n.tagName === "META" && n.getAttribute("charset")) return;
      if (n.tagName === "TITLE" && n.getAttribute("data-nc-boot") === "1") return;
      if (n.getAttribute && n.getAttribute("data-nc-boot") === "1") return;
      // remove previous app styles/scripts we marked
      if (n.getAttribute && n.getAttribute("data-nc-app") === "1") n.remove();
    });
  }

  function mount() {
    if (mounting) return;
    mounting = true;
    try {
      var pagePath = routePagePath();
      if (!pagePath) throw new Error("no page");
      var entry = vfs[pagePath];
      var html = asText(entry).replace(/\\/norway-coffee-erp\\/_next\\//g, "/_next/");
      var baseDir = pagePath.replace(/[^/]+$/, "");
      var parser = new DOMParser();
      var doc = parser.parseFromString(html, "text/html");

      clearAppDom();
      document.title = (doc.title || "挪威的咖啡｜配銷 ERP") + " · 單檔";

      // stylesheets → <style>
      doc.querySelectorAll('link[rel="stylesheet"], link[rel="Stylesheet"]').forEach(function (link) {
        var href = link.getAttribute("href") || "";
        var hit = resolveAsset(href, baseDir);
        if (!hit) return;
        var st = document.createElement("style");
        st.setAttribute("data-nc-app", "1");
        st.setAttribute("data-nc", hit.path);
        st.textContent = rewriteCssText(asText(hit));
        document.head.appendChild(st);
      });
      // drop preloads / next font links — already ignored
      // favicon
      var icon = doc.querySelector('link[rel="icon"], link[rel="shortcut icon"]');
      if (icon) {
        var ih = resolveAsset(icon.getAttribute("href") || "", baseDir);
        if (ih) {
          var li = document.createElement("link");
          li.setAttribute("data-nc-app", "1");
          li.rel = "icon";
          li.href = asDataUri(ih);
          document.head.appendChild(li);
        }
      }

      // body HTML without scripts
      var bodyClone = doc.body.cloneNode(true);
      bodyClone.querySelectorAll("script").forEach(function (s) { s.remove(); });
      document.body.setAttribute("class", doc.body.getAttribute("class") || "");
      document.body.innerHTML = bodyClone.innerHTML;

      // Execute scripts in document order (head then body), ALL inlined
      var scripts = Array.prototype.slice.call(doc.querySelectorAll("script"));
      scripts.forEach(function (old) {
        var s = document.createElement("script");
        s.setAttribute("data-nc-app", "1");
        var src = old.getAttribute("src");
        if (src) {
          var hit = resolveAsset(src, baseDir);
          if (!hit) return;
          s.setAttribute("data-nc", hit.path);
          s.text = asText(hit);
        } else {
          s.text = old.textContent || "";
        }
        // ignore nomodule polyfills if not needed — still include
        document.body.appendChild(s);
      });
    } catch (e) {
      console.error(e);
      document.body.innerHTML = "<pre style='padding:2rem'>掛載失敗：" + (e && e.message ? e.message : e) + "</pre>";
    } finally {
      mounting = false;
    }
  }

  async function inflateFromB64() {
    var gz = b64ToU8(B64);
    var ds = new DecompressionStream("gzip");
    var ab = await new Response(new Blob([gz]).stream().pipeThrough(ds)).arrayBuffer();
    var buf = new Uint8Array(ab);
    var metaLen = parseInt(dec(buf.slice(0, 8)), 10);
    var meta = JSON.parse(dec(buf.slice(8, 8 + metaLen)));
    var body = buf.slice(8 + metaLen);
    vfs = Object.create(null);
    textCache = Object.create(null);
    dataCache = Object.create(null);
    meta.index.forEach(function (row) {
      vfs[row[0]] = { u8: body.slice(row[1], row[1] + row[2]), mime: row[3] };
    });
  }

  async function main() {
    var boot = document.getElementById("boot");
    try {
      if (boot) boot.textContent = "解壓完整 ERP（全內嵌 script/style，無 blob）…";
      await inflateFromB64();
      installHooks();
      // 僅首次用 hash 選頁；勿在 hashchange 重掛（會清空已 hydrate 的 React）
      if (!location.hash) {
        try {
          history.replaceState(null, "", location.href.split("#")[0] + "#/");
        } catch (e) {}
      }
      mount();
    } catch (e) {
      console.error(e);
      if (boot) boot.textContent = "載入失敗：" + (e && e.message ? e.message : e);
    }
  }
  main();
})();
`;

const html = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover"/>
<title data-nc-boot="1">挪威的咖啡｜配銷 ERP（單檔 file://）</title>
<style data-nc-boot="1">
html,body{margin:0;min-height:100%;background:#eef1ec;color:#3d4a42;font-family:ui-sans-serif,system-ui,sans-serif}
#boot{display:flex;align-items:center;justify-content:center;min-height:100vh;font-size:14px}
</style>
</head>
<body>
<div id="boot">準備完整單檔 ERP（全內嵌）…</div>
<script data-nc-boot="1">
${runtime}
</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, html, "utf8");
const repoDest = path.join(ROOT, "standalone", "index.html");
fs.mkdirSync(path.dirname(repoDest), { recursive: true });
fs.writeFileSync(repoDest, html, "utf8");
console.log(
  JSON.stringify(
    {
      dest,
      repoDest,
      bytes: Buffer.byteLength(html),
      files: files.length,
      gz: gz.length,
    },
    null,
    2,
  ),
);
