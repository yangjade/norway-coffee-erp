"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import {
  CommandPalette,
  useCommandPaletteHotkey,
} from "@/components/CommandPalette";
import { useApp } from "@/lib/app-context";
import { APP_VERSION, APP_VERSION_NOTE, isNavActive, NAV_GROUPS } from "@/lib/nav";
import { roleLabel, roleShortLabel, roleWorkspaceTitle } from "@/lib/roles";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    currentUser,
    users,
    switchUser,
    persistLabel,
    hydrated,
    lastSavedAt,
  } = useApp();
  const [switchMsg, setSwitchMsg] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const prevSaved = useRef<number | null>(null);
  const isAdmin = currentUser.Role === "Admin";

  useCommandPaletteHotkey(setCmdOpen);

  useEffect(() => {
    setSideOpen(false);
  }, [pathname]);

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
  }

  return (
    <div
      className={`erp-root min-h-screen ${isAdmin ? "role-admin" : "role-staff"}`}
      data-role={currentUser.Role}
      data-prod-feel="erp-chrome-v1"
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
        {/* Sidebar */}
        <aside
          className={`erp-sidebar no-print ${sideOpen ? "is-open" : ""}`}
          aria-label="模組導覽"
        >
          <div className="px-4 pb-3 pt-5">
            <p className="brand-wordmark text-[1.2rem] leading-tight tracking-[0.04em]">
              NORWAY COFFEE
            </p>
            <p className="mt-1 text-[13px] font-medium text-[#f3ebe3]">
              挪威的咖啡
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[rgba(243,235,227,0.65)]">
              ERP {APP_VERSION}
            </p>
            <p className="mt-0.5 text-[10px] leading-relaxed text-[rgba(243,235,227,0.45)]">
              {APP_VERSION_NOTE}
            </p>
          </div>

          <nav className="side-nav px-2 pb-6">
            {NAV_GROUPS.map((group) => {
              const items = group.items.filter(
                (item) => !item.adminOnly || isAdmin,
              );
              if (items.length === 0) {
                if (group.id === "system" && !isAdmin) {
                  return (
                    <div key={group.id} className="side-group">
                      <p className="side-group-label">{group.label}</p>
                      <span
                        className="side-link-disabled"
                        title="僅管理者可進入設定"
                      >
                        設定（無權限）
                      </span>
                    </div>
                  );
                }
                return null;
              }
              return (
                <div key={group.id} className="side-group">
                  <p className="side-group-label">{group.label}</p>
                  {items.map((item) => {
                    const active = isNavActive(pathname, item.href);
                    const href = item.href.includes("#")
                      ? item.href
                      : item.href === "/"
                        ? "/"
                        : `${item.href}/`;
                    return (
                      <Link
                        key={item.href}
                        href={href}
                        data-active={active}
                        className="side-link"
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

        <div className="erp-main-col">
          <header className="app-header sticky top-0 z-30">
            <div className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
              <button
                type="button"
                className="btn-ghost px-2.5 py-1.5 text-xs lg:hidden"
                aria-label="開啟選單"
                onClick={() => setSideOpen(true)}
              >
                選單
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--muted)]">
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
                    {savedFlash ? "已儲存" : persistLabel}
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
                <span className="hidden sm:inline">搜尋客戶／報價／訂單…</span>
                <span className="sm:hidden">搜尋</span>
                <kbd className="kbd ml-2 hidden sm:inline-flex">⌘K</kbd>
              </button>

              <label className="role-chip flex items-center gap-2 px-2.5 py-1.5">
                <span className="hidden text-[10px] text-[var(--muted)] sm:inline">
                  使用者
                </span>
                <select
                  className="max-w-[11rem] border-0 bg-transparent py-0.5 text-xs font-medium text-[var(--brand-deep)] outline-none sm:max-w-[14rem]"
                  value={currentUser.User_ID}
                  onChange={(e) => handleSwitch(e.target.value)}
                  aria-label="目前使用者"
                  title="本機使用者（雲端登入接上後由此取代）"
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
              {switchMsg && (
                <p className="w-full text-xs text-[var(--danger)] sm:w-auto" role="alert">
                  {switchMsg}
                </p>
              )}
            </div>
          </header>

          <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-5">
            <Breadcrumbs />
          </div>

          <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-5 sm:py-7">
            {children}
          </main>

          <footer className="mx-auto max-w-6xl px-4 pb-8 pt-2 text-xs text-[var(--muted)] sm:px-5 no-print">
            <p>挪威的咖啡 · 配銷 ERP {APP_VERSION}</p>
          </footer>
        </div>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
