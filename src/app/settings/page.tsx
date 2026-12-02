"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Notice, PageHeader } from "@/components/Notice";
import { useToast } from "@/components/ToastProvider";
import { useApp } from "@/lib/app-context";
import { roleLabel } from "@/lib/roles";

export default function SettingsPage() {
  const {
    canAccessSettings,
    users,
    setUserActive,
    currentUser,
    resetDemoData,
  } = useApp();
  const { pushToast } = useToast();
  const [confirmUser, setConfirmUser] = useState<{
    id: string;
    next: boolean;
  } | null>(null);
  const [resetOpen, setResetOpen] = useState(false);

  if (!canAccessSettings) {
    return (
      <div className="mx-auto max-w-xl space-y-5 animate-rise">
        <PageHeader title="使用者設定" description="僅系統管理者可進入" />
        <Notice
          kind="denied"
          title={`目前身分為「${roleLabel(currentUser.Role)}」，無法使用此功能`}
          showHomeLink
        >
          使用者設定僅系統管理者可進入。
        </Notice>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-rise" data-prod-feel="settings-roles">
      <PageHeader
        title="使用者設定"
        description="系統管理者專用 · 可停用員工帳號；資料重設請見下方"
      />

      <div className="table-shell table-dense">
        <table>
          <thead>
            <tr>
              <th>User_ID</th>
              <th>姓名</th>
              <th>角色</th>
              <th>Is_Active</th>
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
                      {u.Is_Active ? "停用員工 U002" : "重新啟用員工 U002"}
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

      <section className="panel p-4 sm:p-5">
        <h2 className="font-display text-base text-[var(--brand-deep)]">
          資料維護
        </h2>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          重設會還原完整預設資料並清除本機已修改內容。亦可至訂單／應收頁匯出備份。
        </p>
        <button
          type="button"
          className="btn-ghost mt-3 text-sm"
          onClick={() => setResetOpen(true)}
        >
          重設為預設資料
        </button>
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
        title="重設樣本資料？"
        message="會清除本機已修改資料，還原完整示範資料量。"
        confirmLabel="重設樣本"
        danger
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          resetDemoData();
          setResetOpen(false);
          pushToast({ tone: "success", message: "已重設樣本資料" });
        }}
      />
    </div>
  );
}
