"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export type OverflowItem = {
  id: string;
  label: string;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
};

/** 次要操作收進「⋯」選單，維持每頁一個主 CTA */
export function OverflowMenu({
  items,
  label = "更多操作",
}: {
  items: OverflowItem[];
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div className="relative inline-block" ref={rootRef}>
      <button
        type="button"
        className="btn-ghost px-2.5 py-1.5 text-sm"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        ⋯
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-40 mt-1.5 min-w-[11rem] overflow-hidden rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--surface)] py-1 shadow-[var(--shadow-lift)]"
        >
          {items.map((item) => {
            const cls = `block w-full px-3.5 py-2 text-left text-sm transition hover:bg-[var(--linen)] ${
              item.danger ? "text-[var(--danger)]" : "text-[var(--brand-deep)]"
            } ${item.disabled ? "pointer-events-none opacity-40" : ""}`;
            if (item.href) {
              return (
                <Link
                  key={item.id}
                  role="menuitem"
                  href={item.href}
                  className={cls}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={cls}
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function PageToolbar({
  primary,
  secondary = [],
}: {
  primary?: ReactNode;
  secondary?: OverflowItem[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {primary}
      <OverflowMenu items={secondary} />
    </div>
  );
}
