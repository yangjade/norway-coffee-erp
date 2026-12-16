"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark } from "@/components/BrandMark";
import { attemptLogin } from "@/lib/auth-session";
import { useApp } from "@/lib/app-context";

export default function LoginPage() {
  const router = useRouter();
  const { switchUser } = useApp();
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("admin");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result = attemptLogin(username, password);
    if (!result.ok) {
      setError(result.message);
      setBusy(false);
      return;
    }
    switchUser(result.session.userId);
    router.replace("/");
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-rise rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-7 shadow-[var(--shadow-lift)] sm:p-9">
        <div className="flex items-center gap-3">
          <BrandMark size={44} />
          <div>
            <p className="brand-wordmark text-[1.05rem] tracking-[0.06em] text-[var(--brand-deep)]">
              NORWAY COFFEE
            </p>
            <p className="text-sm text-[var(--muted)]">挪威的咖啡 · 配銷 ERP</p>
          </div>
        </div>

        <h1 className="font-display mt-7 text-2xl tracking-wide text-[var(--brand-deep)]">
          登入
        </h1>
        <p className="mt-1.5 text-sm text-[var(--muted)]">
          請選擇管理者或員工身分進入工作台。
        </p>

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--muted)]">帳號</span>
            <input
              className="field w-full"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--muted)]">密碼</span>
            <input
              type="password"
              className="field w-full"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>

          {error && (
            <p className="text-sm text-[var(--danger)]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary w-full justify-center py-2.5"
            disabled={busy}
          >
            {busy ? "登入中…" : "登入"}
          </button>
        </form>

        <div className="mt-6 grid gap-2 rounded-[var(--radius-sm)] bg-[var(--linen)]/60 px-4 py-3 text-xs text-[var(--muted)]">
          <p className="font-medium text-[var(--brand-deep)]">示範帳號</p>
          <p>
            管理者 <code className="font-mono">admin / admin</code>
          </p>
          <p>
            員工 <code className="font-mono">staff / staff</code>
          </p>
        </div>
      </div>
    </div>
  );
}
