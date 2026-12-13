"use client";

import { useEffect, useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../lib/auth-context";
import { LANDING } from "../../lib/nav";
import { Banner, Button, Logo } from "../../components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const { status, profile, authError, signIn } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Sudah login (mis. buka /login lagi) -> langsung ke halaman utama sesuai peran
  useEffect(() => {
    if (status === "authenticated" && profile)
      router.replace(LANDING[profile.role]);
  }, [status, profile, router]);

  const busy = submitting && !authError;

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;

    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    setSubmitting(true);
    await signIn(email, password);
    setSubmitting(false);
  }

  // Cek sesi awal / sedang redirect: jangan tampilkan form agar tidak berkedip
  if (status !== "unauthenticated") {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-surface-page type-small text-text-muted">
        Memuat…
      </main>
    );
  }

  const inputBorder = authError
    ? "border-2 border-status-danger focus:border-status-danger"
    : "border border-border-strong focus:border-2 focus:border-accent-default";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-surface-page px-4 py-8 text-text-primary">
      <div className="w-full max-w-[440px] space-y-6 rounded-lg border border-border-default bg-surface-card p-8 shadow-md">
        <div className="flex justify-center">
          <Logo size="md" centered />
        </div>

        <div className="space-y-1">
          <h1 className="type-display text-text-primary">Masuk</h1>
          <p className="type-body text-text-secondary">
            Masuk dengan akun Staf atau Admin.
          </p>
        </div>

        {authError && (
          <Banner tone="danger" title="Gagal masuk" description={authError} />
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block type-small text-text-secondary"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              autoFocus
              required
              disabled={busy}
              aria-invalid={authError ? true : undefined}
              placeholder="staf.bloka@isurf.id"
              className={`h-12 w-full rounded-md bg-surface-card px-4 type-body text-text-primary outline-none placeholder:text-text-muted disabled:bg-surface-muted disabled:text-text-muted ${inputBorder}`}
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block type-small text-text-secondary"
            >
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={busy}
                aria-invalid={authError ? true : undefined}
                className={`h-12 w-full rounded-md bg-surface-card pr-28 pl-4 type-body text-text-primary outline-none disabled:bg-surface-muted disabled:text-text-muted ${inputBorder}`}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-1 right-1 rounded-sm px-3 type-small text-text-secondary hover:bg-surface-muted hover:text-text-primary disabled:opacity-50"
              >
                {showPassword ? "Sembunyikan" : "Tampilkan"}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              pending={busy}
              pendingLabel="Memproses…"
            >
              Masuk
            </Button>
          </div>
        </form>

        <p className="text-center type-caption text-text-muted">
          Lupa kata sandi? Hubungi Admin untuk mengatur ulang.
        </p>
      </div>
    </main>
  );
}
