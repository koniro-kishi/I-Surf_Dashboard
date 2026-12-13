"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type Role } from "../lib/auth-context";
import { LANDING } from "../lib/nav";
import AppHeader from "./app-header";

export default function RoleShell({
  role,
  children,
}: {
  role: Role;
  children: ReactNode;
}) {
  const router = useRouter();
  const { status, profile } = useAuth();
  const allowed = status === "authenticated" && profile?.role === role;

  // Guard sisi klien (UX saja; batas akses sebenarnya ada di RTDB rules)
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
    else if (status === "authenticated" && profile && profile.role !== role)
      router.replace(LANDING[profile.role]);
  }, [status, profile, role, router]);

  if (!allowed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-page type-small text-text-muted">
        Memuat…
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-surface-page text-text-primary">
      <AppHeader />
      <main className="mx-auto w-full max-w-page space-y-8 px-4 pt-8 pb-24 sm:px-6 md:pb-12">
        {children}
      </main>
    </div>
  );
}
