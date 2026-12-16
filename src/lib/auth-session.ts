/** 前端登入 session（本機；之後可接 Supabase Auth） */

export const AUTH_STORAGE_KEY = "norway-coffee-erp-auth-v1";

export type AuthSession = {
  userId: string;
  role: "Admin" | "Staff";
  displayName: string;
  loggedInAt: string;
};

/** 示範帳號（正式環境請改接 Supabase） */
export const DEMO_LOGINS = [
  {
    username: "admin",
    password: "admin",
    userId: "U001",
    role: "Admin" as const,
    displayName: "管理者甲",
  },
  {
    username: "staff",
    password: "staff",
    userId: "U002",
    role: "Staff" as const,
    displayName: "業務乙",
  },
];

export function readAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.userId || !parsed?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeAuthSession(session: AuthSession) {
  window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearAuthSession() {
  window.localStorage.removeItem(AUTH_STORAGE_KEY);
}

export function attemptLogin(
  username: string,
  password: string,
): { ok: true; session: AuthSession } | { ok: false; message: string } {
  const u = username.trim().toLowerCase();
  const match = DEMO_LOGINS.find(
    (d) => d.username === u && d.password === password,
  );
  if (!match) {
    return { ok: false, message: "帳號或密碼不正確" };
  }
  const session: AuthSession = {
    userId: match.userId,
    role: match.role,
    displayName: match.displayName,
    loggedInAt: new Date().toISOString(),
  };
  writeAuthSession(session);
  return { ok: true, session };
}
