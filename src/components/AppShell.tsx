"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AuthGate, useLogout } from "@/components/AuthGate";
import { BrandMark, UserAvatar } from "@/components/BrandMark";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  CommandPalette,
  useCommandPaletteHotkey,
} from "@/components/CommandPalette";
import { useApp } from "@/lib/app-context";
import { APP_VERSION, APP_VERSION_NOTE, isNavActive, NAV_GROUPS } from "@/lib/nav";
import { roleLabel, roleShortLabel, roleWorkspaceTitle } from "@/lib/roles";

const BOTTOM_NAV = [
  { href: "/orders", label: "訂單" },
  { href: "/shipping", label: "出貨" },
  { href: "/receivables", label: "應收" },
  { href: "/returns", label: "退貨" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin =
    pathname === "/login" ||
    pathname === "/login/" ||
    pathname.startsWith("/login/");

  return (
    <AuthGate>
      {isLogin ? children : <AppChrome>{children}</AppChrome>}
    </AuthGate>
  );
}

function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    currentUser,
    users,
    switchUser,
    persistLabel,
    hydrated,
    lastSavedAt,
  } = useApp();
  const logout = useLogout();
  const [switchMsg, setSwitchMsg] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const prevSaved = useRef<number | null>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountMenuId = useId();
  const isAdmin = currentUser.Role === "Admin";

  useCommandPaletteHotkey(setCmdOpen);

  useEffect(() => {
    setSideOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.classList.toggle("nav-drawer-open", sideOpen);
    return () => document.body.classList.remove("nav-drawer-open");
  }, [sideOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!accountRef.current?.contains(e.target as Node)) setAccountOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    const more = NAV_GROUPS.find((g) => g.id === "more");
    if (!more) return;
    const hit = more.items.some(
      (item) => (!item.adminOnly || isAdmin) && isNavActive(pathname, item.href),
    );
    if (hit) setMoreOpen(true);
  }, [pathname, isAdmin]);

  useEffect(() => {
    if (!hydrated || lastSavedAt == null) return;
    if (prevSaved.current != null && prevSaved.current !== lastSavedAt) {
      setSavedFlash(true);
      const t = window.setTimeout(() => setSavedFlash(false), 1600);
      prevSaved.current = lastSavedAt;
      return () => window.clearTimeout(t);
    }
    prevSaved.current = lastSavedAt;
  }, [hydrated, lastSavedAt]);

  const openSearch = useCallback(() => setCmdOpen(true), []);

  function handleSwitch(userId: string) {
    const result = switchUser(userId);
    if (!result.ok) {
      setSwitchMsg(result.message ?? "切換失敗");
      return;
    }
    setSwitchMsg(null);
    setAccountOpen(false);
  }

  function navHref(href: string) {
    if (href.includes("#")) return href;
    if (href === "/") return "/";
    return `${href}/`;
  }

  const statusLabel = savedFlash ? "已儲存" : persistLabel;

  return (
    <div
      className={`erp-root min-h-screen ${isAdmin ? "role-admin" : "role-staff"}`}
      data-role={currentUser.Role}
      data-prod-feel="erp-chrome-v1"
      data-simplify="layout-v19"
      data-mobile-rwd="iphone-topbar-v2"
    >
      <div
        className={`role-band h-1 w-full ${
          isAdmin
            ? "bg-[linear-gradient(90deg,var(--mist-blue)_0%,var(--brand-soft)_45%,var(--milk-tea)_100%)]"
            : "bg-[linear-gradient(90deg,var(--accent-soft)_0%,var(--mist-blue)_55%,var(--brand-soft)_100%)]"
        }`}
        aria-hidden
      />

      <div className="erp-frame">
        <aside
          className={`erp-sidebar no-print ${sideOpen ? "is-open" : ""}`}
          aria-label="模組導覽"
          id="erp-side-drawer"
        >
          <div className="flex items-start gap-3 px-4 pb-3 pt-5">
            <BrandMark size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="brand-wordmark text-[1.05rem] leading-tight tracking-[0.04em]">
                    NORWAY COFFEE
                  </p>
                  <p className="mt-1 text-[13px] font-medium text-[#f3ebe3]">
                    挪威的咖啡
                  </p>
                </div>
                <button
                  type="button"
                  className="rounded-lg px-2 py-1 text-xs text-[rgba(243,235,227,0.75)] lg:hidden"
                  aria-label="關閉選單"
                  onClick={() => setSideOpen(false)}
                >
                  關閉
                </button>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[rgba(243,235,227,0.65)]">
                ERP {APP_VERSION}
              </p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-[rgba(243,235,227,0.45)]">
                {APP_VERSION_NOTE}
              </p>
            </div>
          </div>

          {/* Mobile-only: workspace + sync status live in the drawer */}
          <div className="drawer-status mx-3 mb-2 rounded-xl bg-[rgba(255,255,255,0.08)] px-3 py-2.5 lg:hidden">
            <p className="text-[12px] font-medium leading-snug text-[#f3ebe3]">
              {roleWorkspaceTitle(currentUser.Role)}
            </p>
            <p
              className="mt-1 flex items-center gap-1.5 text-[11px] leading-snug text-[rgba(243,235,227,0.7)]"
              aria-live="polite"
            >
              <span
                className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${
                  savedFlash ? "bg-[#c4ad92]" : "bg-[#8a9a8e]"
                }`}
              />
              {statusLabel}
            </p>
          </div>

          <nav className="side-nav px-2 pb-6">
            {NAV_GROUPS.map((group) => {
              const items = group.items.filter(
                (item) => !item.adminOnly || isAdmin,
              );
              if (items.length === 0) {
                if (group.id === "more" && !isAdmin) {
                  return (
                    <div key={group.id} className="side-group">
                      <button
                        type="button"
                        className="side-group-toggle"
                        onClick={() => setMoreOpen((v) => !v)}
                        aria-expanded={moreOpen}
                      >
                        {group.label}
                        <span className="text-[10px] opacity-70">
                          {moreOpen ? "收合" : "展開"}
                        </span>
                      </button>
                      {moreOpen && (
                        <span className="side-link-disabled" title="僅管理者可進入設定">
                          設定（無權限）
                        </span>
                      )}
                    </div>
                  );
                }
                return null;
              }

              const collapsed = group.collapsed;
              const showItems = !collapsed || moreOpen;

              return (
                <div key={group.id} className="side-group">
                  {collapsed ? (
                    <button
                      type="button"
                      className="side-group-toggle"
                      onClick={() => setMoreOpen((v) => !v)}
                      aria-expanded={moreOpen}
                    >
                      {group.label}
                      <span className="text-[10px] opacity-70">
                        {moreOpen ? "收合" : "展開"}
                      </span>
                    </button>
                  ) : (
                    <p className="side-group-label">{group.label}</p>
                  )}
                  {showItems &&
                    items.map((item) => {
                      const active = isNavActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={navHref(item.href)}
                          data-active={active}
                          className="side-link"
                          onClick={() => setSideOpen(false)}
                        >
                          {item.label}
                          {item.adminOnly && (
                            <span className="ml-auto text-[10px] text-[rgba(243,235,227,0.55)]">
                              管理者
                            </span>
                          )}
                        </Link>
                      );
                    })}
                </div>
              );
            })}
          </nav>
        </aside>

        {sideOpen && (
          <button
            type="button"
            className="sidebar-scrim no-print lg:hidden"
            aria-label="關閉選單"
            onClick={() => setSideOpen(false)}
          />
        )}

        <div className="erp-main-col has-bottom-nav">
          <header className="app-header sticky top-0 z-30">
            {/* Mobile: single 56px row — hamburger + brand | search + avatar */}
            <div className="app-header-mobile lg:hidden">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  className="menu-toggle"
                  aria-label="開啟選單"
                  aria-expanded={sideOpen}
                  aria-controls="erp-side-drawer"
                  onClick={() => setSideOpen(true)}
                >
                  <span className="menu-toggle-bars" aria-hidden>
                    <span />
                    <span />
                    <span />
                  </span>
                </button>
                <Link
                  href="/"
                  className="flex min-w-0 items-center gap-2 no-underline"
                  aria-label="挪威的咖啡首頁"
                >
                  <BrandMark size={28} />
                  <span className="brand-wordmark truncate text-[0.92rem] tracking-[0.04em] text-[var(--brand-deep)]">
                    NORWAY
                  </span>
                </Link>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={openSearch}
                  data-prod-feel="search-trigger"
                  aria-label="開啟快速搜尋"
                >
                  <SearchIcon />
                </button>

                <div className="relative" ref={accountRef}>
                  <button
                    type="button"
                    className="icon-btn icon-btn-avatar"
                    aria-label="帳號與登出"
                    aria-haspopup="menu"
                    aria-expanded={accountOpen}
                    aria-controls={accountMenuId}
                    onClick={() => setAccountOpen((v) => !v)}
                  >
                    <UserAvatar
                      name={currentUser.User_Name}
                      role={currentUser.Role}
                      size={28}
                    />
                  </button>
                  {accountOpen && (
                    <div
                      id={accountMenuId}
                      role="menu"
                      className="account-menu"
                    >
                      <p className="px-3 pb-1 pt-2 text-[11px] text-[var(--muted)]">
                        {roleWorkspaceTitle(currentUser.Role)}
                      </p>
                      <p className="px-3 pb-2 text-[11px] leading-snug text-[var(--muted)]">
                        {statusLabel}
                      </p>
                      <label className="block border-t border-[var(--border-soft)] px-3 py-2">
                        <span className="text-[11px] text-[var(--muted)]">
                          切換使用者
                        </span>
                        <select
                          className="field mt-1 w-full py-1.5 text-xs"
                          value={currentUser.User_ID}
                          onChange={(e) => handleSwitch(e.target.value)}
                          aria-label="目前使用者"
                        >
                          {users.map((u) => (
                            <option
                              key={u.User_ID}
                              value={u.User_ID}
                              disabled={!u.Is_Active}
                            >
                              {u.User_Name} · {roleShortLabel(u.Role)}
                              {!u.Is_Active ? "（停用）" : ""}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        role="menuitem"
                        className="block w-full border-t border-[var(--border-soft)] px-3 py-2.5 text-left text-sm text-[var(--danger)]"
                        onClick={() => {
                          setAccountOpen(false);
                          logout();
                        }}
                      >
                        登出
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Desktop / tablet: full topbar */}
            <div className="app-header-desktop hidden lg:flex">
              <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
                  <span className="shell-mark font-medium">
                    {roleWorkspaceTitle(currentUser.Role)}
                  </span>
                  <span className="text-[var(--border)]">·</span>
                  <span
                    className={`inline-flex items-center gap-1.5 ${
                      hydrated ? "text-[var(--brand)]" : ""
                    }`}
                    title="同一瀏覽器內各頁共用資料，並寫入本機儲存"
                    aria-live="polite"
                  >
                    <span
                      className={`inline-block h-1.5 w-1.5 rounded-full ${
                        savedFlash
                          ? "bg-[var(--accent-bright)]"
                          : "bg-[var(--brand-mid)]"
                      }`}
                    />
                    {statusLabel}
                  </span>
                </div>
              </div>

              <button
                type="button"
                className="search-trigger"
                onClick={openSearch}
                data-prod-feel="search-trigger"
                aria-label="開啟快速搜尋"
              >
                <span>搜尋客戶／報價／訂單…</span>
                <kbd className="kbd ml-2 inline-flex">⌘K</kbd>
              </button>

              <label className="role-chip flex items-center gap-2 px-2.5 py-1.5">
                <UserAvatar
                  name={currentUser.User_Name}
                  role={currentUser.Role}
                  size={26}
                />
                <select
                  className="max-w-[13rem] border-0 bg-transparent py-0.5 text-xs font-medium text-[var(--brand-deep)] outline-none"
                  value={currentUser.User_ID}
                  onChange={(e) => handleSwitch(e.target.value)}
                  aria-label="目前使用者"
                  title="本機使用者"
                >
                  {users.map((u) => (
                    <option
                      key={u.User_ID}
                      value={u.User_ID}
                      disabled={!u.Is_Active}
                    >
                      {u.User_Name} · {roleShortLabel(u.Role)}
                      {!u.Is_Active ? "（停用）" : ""}
                    </option>
                  ))}
                </select>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                    isAdmin
                      ? "bg-[var(--brand-soft)] text-[var(--brand-deep)]"
                      : "bg-[var(--accent-soft)] text-[var(--wood)]"
                  }`}
                >
                  {roleLabel(currentUser.Role)}
                </span>
              </label>

              <button
                type="button"
                className="btn-ghost shrink-0 px-2.5 py-1.5 text-xs"
                onClick={logout}
              >
                登出
              </button>
            </div>

            {switchMsg && (
              <p className="px-4 pb-2 text-xs text-[var(--danger)]" role="alert">
                {switchMsg}
              </p>
            )}
          </header>

          <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-5">
            <Breadcrumbs />
          </div>

          <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-5 sm:px-5 sm:py-7">
            {children}
          </main>

          <footer className="mx-auto max-w-6xl px-4 pb-8 pt-2 text-xs text-[var(--muted)] sm:px-5 no-print">
            <p>挪威的咖啡 · 配銷 ERP {APP_VERSION}</p>
          </footer>
        </div>
      </div>

      <nav className="bottom-nav no-print lg:hidden" aria-label="主要模組">
        {BOTTOM_NAV.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={navHref(item.href)}
              className="bottom-nav-link"
              data-active={active}
            >
              <span>{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          className="bottom-nav-link"
          data-active={sideOpen ? "true" : "false"}
          aria-expanded={sideOpen}
          aria-controls="erp-side-drawer"
          onClick={() => setSideOpen(true)}
        >
          <span>更多</span>
        </button>
      </nav>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}
