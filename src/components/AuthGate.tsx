"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/app-context";
import {
  clearAuthSession,
  readAuthSession,
  type AuthSession,
} from "@/lib/auth-session";

/**
 * 前端登入閘道：未登入導向 /login/；登入後對齊 App 目前使用者。
 * 正式環境可改接 Supabase Auth（見 Settings 密鑰清單）。
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { switchUser, hydrated } = useApp();
  const [session, setSession] = useState<AuthSession | null | undefined>(
    undefined,
  );

  const isLogin =
    pathname === "/login" || pathname === "/login/" || pathname.startsWith("/login/");

  useEffect(() => {
    setSession(readAuthSession());
  }, [pathname]);

  useEffect(() => {
    if (session === undefined) return;
    if (!session && !isLogin) {
      router.replace("/login/");
      return;
    }
    if (session && isLogin) {
      router.replace("/");
    }
  }, [session, isLogin, router]);

  useEffect(() => {
    if (!hydrated || !session) return;
    switchUser(session.userId);
  }, [hydrated, session, switchUser]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "norway-coffee-erp-auth-v1") {
        setSession(readAuthSession());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  if (session === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <p className="text-sm text-[var(--muted)]">載入中…</p>
      </div>
    );
  }

  if (!session && !isLogin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <p className="text-sm text-[var(--muted)]">導向登入…</p>
      </div>
    );
  }

  if (isLogin) {
    return <>{children}</>;
  }

  return <>{children}</>;
}

export function useLogout() {
  const router = useRouter();
  return () => {
    clearAuthSession();
    router.replace("/login/");
  };
}
