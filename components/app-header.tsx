"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Clock,
  LogOut,
  Settings,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { LANDING, NAV } from "../lib/nav";
import { Badge, Logo } from "./ui/primitives";

const STAFF_ICONS: Record<string, LucideIcon> = {
  "/beranda": Activity,
  "/riwayat": Clock,
  "/kontrol": SlidersHorizontal,
  "/ubah": Settings,
};

function getInitial(name: string): string {
  const ch = name.trim().charAt(0);
  return ch ? ch.toUpperCase() : "U";
}

export default function AppHeader() {
  const { profile, signOut } = useAuth();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  if (!profile) return null;

  const items = NAV[profile.role];
  const roleLabel = profile.role === "admin" ? "Admin" : "Staf";
  const accountLabel =
    profile.role === "staff" && profile.block
      ? `Staf · ${profile.block}`
      : profile.name;

  return (
    <>
      <header className="h-[72px] border-b border-border-default bg-surface-card">
        <div className="mx-auto flex h-full w-full max-w-page items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-8">
            <Link
              href={LANDING[profile.role]}
              className="rounded-sm py-1"
              aria-label="I-Surf beranda"
            >
              <Logo size="sm" />
            </Link>

            <nav
              aria-label="Menu utama"
              className="hidden items-center gap-1 md:flex"
            >
              {items.map((item) => {
                const active =
                  pathname === item.href ||
                  pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`rounded-sm px-4 py-2 type-body transition-colors ${
                      active
                        ? "bg-accent-subtle text-accent-default"
                        : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="flex min-h-11 items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-surface-muted"
            >
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-full border border-border-default bg-surface-muted type-small text-text-primary"
              >
                {getInitial(profile.name)}
              </span>
              <span className="hidden max-w-44 truncate type-small text-text-secondary sm:inline">
                {accountLabel}
              </span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-2 w-[264px] rounded-md border border-border-default bg-surface-card p-2 shadow-md"
              >
                <div className="space-y-1.5 px-3 py-2">
                  <p className="truncate type-body text-text-primary">
                    {profile.name}
                  </p>
                  <p className="truncate type-small text-text-muted">
                    {profile.email}
                  </p>
                  <div className="pt-0.5">
                    <Badge tone="neutral">{roleLabel}</Badge>
                  </div>
                </div>
                <div className="my-1 border-b border-border-default" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    void signOut();
                  }}
                  className="flex h-11 w-full items-center gap-2.5 rounded-sm px-3 type-body text-status-danger transition-colors hover:bg-surface-muted"
                >
                  <LogOut aria-hidden className="size-4" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Navigasi bawah mobile */}
      <nav
        aria-label="Menu utama mobile"
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-border-default bg-surface-card px-2 py-1.5 md:hidden"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = STAFF_ICONS[item.href] ?? Activity;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-sm px-1 py-1 type-caption transition-colors ${
                active
                  ? "bg-accent-subtle text-accent-default"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {profile.role === "staff" && (
                <Icon aria-hidden className="size-5 shrink-0" />
              )}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
