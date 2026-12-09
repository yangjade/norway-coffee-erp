"use client";

/** 側欄／登入共用品牌標記（inline SVG，不受 basePath 影響） */
export function BrandMark({
  size = 36,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden rounded-[12px] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        width={size}
        height={size}
        className="h-full w-full"
      >
        <rect width="64" height="64" rx="16" fill="#4a5c52" />
        <path
          d="M18 40c0-10 6-18 14-18s14 8 14 18"
          stroke="#f3ebe3"
          strokeWidth="3"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M26 22c2-4 6-7 10-8"
          stroke="#c9b8a3"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M32 22c1.5-3 4-5 7-6"
          stroke="#c9b8a3"
          strokeWidth="2"
          strokeLinecap="round"
          fill="none"
          opacity="0.7"
        />
        <ellipse cx="32" cy="42" rx="12" ry="5" fill="#5f7468" />
        <path
          d="M44 34h4c3 0 5 2.5 5 5.5S51 45 48 45h-4"
          stroke="#f3ebe3"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </span>
  );
}

export function UserAvatar({
  name,
  role,
  size = 28,
}: {
  name: string;
  role: string;
  size?: number;
}) {
  const initial = (name.trim()[0] || "?").toUpperCase();
  const admin = role === "Admin" || role.includes("管理");
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full text-[11px] font-semibold tracking-wide ${
        admin
          ? "bg-[var(--brand-soft)] text-[var(--brand-deep)]"
          : "bg-[var(--accent-soft)] text-[var(--wood)]"
      }`}
      style={{ width: size, height: size }}
      title={`${name} · ${role}`}
      aria-hidden
    >
      {initial}
    </span>
  );
}
