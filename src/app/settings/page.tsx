"use client";

import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Notice, PageHeader } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";
import { useApp } from "@/lib/app-context";
import { roleLabel } from "@/lib/roles";

/** 接上 Supabase 時需要的環境密鑰（僅列名，不存值） */
const SUPABASE_SECRETS = [
  {
    name: "NEXT_PUBLIC_SUPABASE_URL",
    purpose: "專案 URL（前端）",
  },
  {
    name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    purpose: "Anon／publishable key（前端 Auth／RLS）",
  },
  {
    name: "SUPABASE_SERVICE_ROLE_KEY",
    purpose: "Service role（僅伺服端；Pages 靜態站勿曝光）",
  },
  {
    name: "SUPABASE_JWT_SECRET",
    purpose: "驗證自訂 JWT／webhook（選用）",
  },
  {
    name: "DATABASE_URL",
    purpose: "Postgres 連線字串（遷移／後端選用）",
  },
];

export default function SettingsPage() {
  const {
    canAccessSettings,
    users,
    setUserActive,
    currentUser,
    resetDemoData,
    startWeek1Lab,
    loadWeek12Examples,
    loadWeek13Examples,
    prepareWeek11Lab,
    exportDemoJson,
    importDemoJson,
  } = useApp();
  const { pushToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmUser, setConfirmUser] = useState<{
    id: string;
    next: boolean;
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [week1Open, setWeek1Open] = useState(false);

  if (!canAccessSettings) {
    return (
      <div className="mx-auto max-w-xl space-y-5 animate-rise">
        <PageHeader title="設定" description="僅系統管理者可進入" />
        <Notice
          kind="denied"
          title={`目前身分為「${roleLabel(currentUser.Role)}」，無法使用此功能`}
          showHomeLink
        >
          設定僅系統管理者可進入。
        </Notice>
      </div>
    );
  }

  function onExport() {
    const json = exportDemoJson();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `norway-coffee-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ tone: "success", message: "已匯出本機備份 JSON" });
  }

  function onImportFile(file: File | null) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      const r = importDemoJson(raw);
      pushToast({
        tone: r.ok ? "success" : "error",
        message: r.message,
      });
    };
    reader.readAsText(file);
  }

  function runSeed(
    fn: () => { ok: boolean; message?: string },
    fallback: string,
  ) {
    const r = fn();
    pushToast({
      tone: r.ok ? "success" : "error",
      message: r.message ?? fallback,
    });
  }

  return (
    <div className="space-y-6 animate-rise" data-prod-feel="settings-roles">
      <PageHeader
        title="設定"
        description="人員、本機資料與示範種子（僅此頁）"
      />

      <section className="space-y-3">
        <h2 className="font-display text-base text-[var(--brand-deep)]">使用者</h2>
        <div className="table-shell table-dense">
          <table>
            <thead>
              <tr>
                <th>帳號</th>
                <th>姓名</th>
                <th>角色</th>
                <th>狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.User_ID}>
                  <td className="font-mono text-xs">{u.User_ID}</td>
                  <td>{u.User_Name}</td>
                  <td>{roleLabel(u.Role)}</td>
                  <td>{u.Is_Active ? "啟用" : "停用"}</td>
                  <td>
                    {u.User_ID === "U002" ? (
                      <button
                        type="button"
                        className="btn-ghost px-3 py-1 text-xs"
                        onClick={() =>
                          setConfirmUser({ id: u.User_ID, next: !u.Is_Active })
                        }
                      >
                        {u.Is_Active ? "停用" : "重新啟用"}
                      </button>
                    ) : (
                      <span className="text-xs text-[var(--muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel space-y-3 p-4 sm:p-5">
        <h2 className="font-display text-base text-[var(--brand-deep)]">
          示範資料（僅設定）
        </h2>
        <p className="text-sm text-[var(--muted)]">
          業務頁面不再放置載入範例或清除按鈕。需要示範情境時在此載入。
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary text-sm"
            data-w01="start-lab"
            onClick={() => setWeek1Open(true)}
          >
            第1週實驗室（清空）
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() =>
              runSeed(() => {
                resetDemoData();
                return { ok: true, message: "已載入出貨示範資料" };
              }, "已載入出貨示範")
            }
          >
            載入出貨示範
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() => {
              try {
                prepareWeek11Lab();
                pushToast({ tone: "success", message: "已準備出貨練習起點" });
              } catch {
                pushToast({ tone: "error", message: "無法準備出貨練習起點" });
              }
            }}
          >
            準備出貨練習起點
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() => runSeed(loadWeek12Examples, "已載入應收示範")}
          >
            載入應收／收款示範
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() => runSeed(loadWeek13Examples, "已載入退貨示範")}
          >
            載入退貨示範
          </button>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-[var(--border-soft)] pt-3">
          <button type="button" className="btn-ghost text-sm" onClick={onExport}>
            匯出本機備份
          </button>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={() => fileRef.current?.click()}
          >
            匯入本機備份
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              onImportFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn-ghost text-sm text-[var(--danger)]"
            onClick={() => setResetOpen(true)}
          >
            重設為預設資料
          </button>
        </div>
      </section>

      <section className="panel space-y-3 p-4 sm:p-5">
        <h2 className="font-display text-base text-[var(--brand-deep)]">
          接上 Supabase 時需要的密鑰
        </h2>
        <p className="text-sm text-[var(--muted)]">
          目前為前端本機登入＋localStorage。若要雲端帳號與資料庫，請在 Cursor／部署環境設定下列密鑰（勿貼到聊天或程式庫）。
        </p>
        <div className="table-shell table-dense">
          <table>
            <thead>
              <tr>
                <th>密鑰名稱</th>
                <th>用途</th>
              </tr>
            </thead>
            <tbody>
              {SUPABASE_SECRETS.map((s) => (
                <tr key={s.name}>
                  <td className="font-mono text-xs">{s.name}</td>
                  <td className="text-sm">{s.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={!!confirmUser}
        title={confirmUser?.next ? "重新啟用員工？" : "停用員工？"}
        message={
          confirmUser?.next
            ? "啟用後可再切換為該身分。"
            : "停用後無法再切換為該身分，直到重新啟用。"
        }
        confirmLabel={confirmUser?.next ? "啟用" : "停用"}
        danger={!confirmUser?.next}
        onCancel={() => setConfirmUser(null)}
        onConfirm={() => {
          if (!confirmUser) return;
          const result = setUserActive(confirmUser.id, confirmUser.next);
          pushToast({
            tone: result.ok ? "success" : "error",
            message: result.ok
              ? confirmUser.next
                ? "已重新啟用"
                : "已停用"
              : (result.message ?? "失敗"),
          });
          setConfirmUser(null);
        }}
      />

      <ConfirmDialog
        open={resetOpen}
        title="重設為預設資料？"
        message="會清除本機已修改資料，還原完整示範資料量。此操作無法復原。"
        confirmLabel="確認重設"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          pushToast({ tone: "success", message: "已重設為預設資料" });
        }}
      />

      <ConfirmDialog
        open={week1Open}
        title="清空為第1週實驗室？"
        message="會清除客戶、商品、報價、訂單、出貨、庫存與財務示範，僅保留登入帳號。適合本機交易驗收（C001／P001）。此操作無法復原。"
        confirmLabel="確認清空"
        danger
        onCancel={() => setWeek1Open(false)}
        onConfirm={() => {
          const r = startWeek1Lab();
          setWeek1Open(false);
          pushToast({
            tone: r.ok ? "success" : "error",
            message: r.message ?? "已清空為第1週實驗室",
          });
        }}
      />
    </div>
  );
}
