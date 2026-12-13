"use client";

import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  Check,
  CircleCheck,
  CircleX,
  Info,
  LoaderCircle,
  Pencil,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";

/* ---------- Logo ---------- */

export function Logo({
  size = "sm",
  centered = false,
}: {
  size?: "sm" | "md";
  centered?: boolean;
}) {
  const boxCls = size === "md" ? "size-10 text-lg" : "size-8 text-base";
  const labelCls = size === "md" ? "type-display" : "type-title";

  return (
    <span
      className={`inline-flex items-center gap-2.5 ${centered ? "justify-center" : ""}`}
    >
      <span
        aria-hidden
        className={`grid place-items-center rounded-sm bg-accent-default font-semibold text-text-on-accent ${boxCls}`}
      >
        I
      </span>
      <span className={`${labelCls} text-text-primary`}>I-Surf</span>
    </span>
  );
}

/* ---------- Badge ---------- */

export type BadgeTone = "ok" | "warn" | "danger" | "neutral";

const BADGE_STYLE: Record<BadgeTone, { box: string; dot: string }> = {
  ok: {
    box: "border-status-ok text-status-ok bg-surface-card",
    dot: "bg-status-ok",
  },
  warn: {
    box: "border-status-warn text-status-warn bg-surface-card",
    dot: "bg-status-warn",
  },
  danger: {
    box: "border-status-danger text-status-danger bg-surface-card",
    dot: "bg-status-danger",
  },
  neutral: {
    box: "border-status-stale text-status-stale bg-surface-card",
    dot: "bg-status-stale",
  },
};

export function Badge({
  tone,
  children,
}: {
  tone: BadgeTone;
  children: ReactNode;
}) {
  const s = BADGE_STYLE[tone];
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-sm border px-2 py-1 type-caption ${s.box}`}
    >
      <span aria-hidden className={`size-2 rounded-full ${s.dot}`} />
      <span>{children}</span>
    </span>
  );
}

/* ---------- Banner ---------- */

export type BannerTone = "info" | "warn" | "danger";

const BANNER_STYLE: Record<
  BannerTone,
  { border: string; iconColor: string; Icon: LucideIcon }
> = {
  info: {
    border: "border-accent-default",
    iconColor: "text-accent-default",
    Icon: Info,
  },
  warn: {
    border: "border-status-warn",
    iconColor: "text-status-warn",
    Icon: TriangleAlert,
  },
  danger: {
    border: "border-status-danger",
    iconColor: "text-status-danger",
    Icon: CircleX,
  },
};

export function Banner({
  tone,
  title,
  description,
}: {
  tone: BannerTone;
  title: string;
  description?: string;
}) {
  const { border, iconColor, Icon } = BANNER_STYLE[tone];
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 rounded-md border bg-surface-card p-4 ${border}`}
    >
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${iconColor}`} />
      <div className="min-w-0 space-y-0.5">
        <p className="type-body text-text-primary">{title}</p>
        {description && (
          <p className="type-small text-text-secondary">{description}</p>
        )}
      </div>
    </div>
  );
}

/* ---------- Toast ---------- */

export type ToastTone = "success" | "error" | "info";

export type ToastItem = {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
};

const TOAST_STYLE: Record<
  ToastTone,
  { iconColor: string; Icon: LucideIcon }
> = {
  success: { iconColor: "text-accent-default", Icon: CircleCheck },
  error: { iconColor: "text-status-danger", Icon: CircleX },
  info: { iconColor: "text-status-stale", Icon: Info },
};

export function Toast({
  toast,
  onClose,
}: {
  toast: ToastItem | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast || toast.tone === "error") return;
    const t = setTimeout(onClose, 5000);
    return () => clearTimeout(t);
  }, [toast, onClose]);

  if (!toast) return null;
  const { iconColor, Icon } = TOAST_STYLE[toast.tone];

  return (
    <div className="fixed top-20 right-4 z-50 w-[calc(100%-2rem)] sm:right-8 sm:w-[420px]">
      <div
        role={toast.tone === "error" ? "alert" : "status"}
        aria-live={toast.tone === "error" ? "assertive" : "polite"}
        className="flex items-start gap-3 rounded-md border border-border-default bg-surface-card p-4 pr-3 shadow-md"
      >
        <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${iconColor}`} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="type-body text-text-primary">{toast.title}</p>
          {toast.description && (
            <p className="type-small text-text-secondary">
              {toast.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="grid size-7 shrink-0 place-items-center rounded-sm text-text-muted hover:bg-surface-muted hover:text-text-primary"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}

/* ---------- EmptyState ---------- */

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-12 text-center">
      <div className="grid size-16 place-items-center rounded-full bg-surface-muted text-text-secondary">
        <Icon aria-hidden className="size-7" />
      </div>
      <div className="space-y-1">
        <h3 className="type-title text-text-primary">{title}</h3>
        <p className="mx-auto max-w-[420px] type-body text-text-secondary">
          {description}
        </p>
      </div>
      {action}
    </div>
  );
}

/* ---------- Button ---------- */

export type ButtonVariant = "primary" | "danger" | "secondary";

const BTN_VARIANT: Record<ButtonVariant, string> = {
  primary:
    "bg-accent-default text-text-on-accent border-accent-default hover:bg-accent-hover",
  danger:
    "bg-status-danger text-text-on-accent border-status-danger hover:opacity-90",
  secondary:
    "bg-surface-card text-text-primary border-border-default hover:bg-surface-muted",
};

export function Button({
  variant,
  pending = false,
  pendingLabel = "Menunggu konfirmasi",
  fullWidth = false,
  disabled = false,
  className = "",
  children,
  onClick,
  ...rest
}: {
  variant: ButtonVariant;
  pending?: boolean;
  pendingLabel?: string;
  fullWidth?: boolean;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const locked = disabled || pending;
  const appearance = pending
    ? "bg-surface-muted text-text-secondary border-border-default cursor-wait"
    : disabled
      ? "bg-surface-muted text-text-muted border-border-default cursor-not-allowed"
      : BTN_VARIANT[variant];

  return (
    <button
      {...rest}
      aria-disabled={locked || undefined}
      aria-busy={pending || undefined}
      disabled={locked}
      onClick={locked ? undefined : onClick}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-md border px-4 type-body transition-colors ${
        fullWidth ? "w-full" : ""
      } ${appearance} ${className}`}
    >
      {pending && (
        <LoaderCircle aria-hidden className="size-5 shrink-0 animate-isurf-spin" />
      )}
      <span>{pending ? pendingLabel : children}</span>
    </button>
  );
}

/* ---------- IconButton ---------- */

export function IconButton({
  variant,
  disabled = false,
  className = "",
  ...rest
}: {
  variant: "edit" | "delete";
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const Icon = variant === "edit" ? Pencil : Trash2;
  const color =
    variant === "edit" ? "text-text-secondary" : "text-status-danger";

  return (
    <button
      type="button"
      {...rest}
      disabled={disabled}
      className={`grid size-11 place-items-center rounded-md border border-border-default bg-surface-card transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50 ${color} ${className}`}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}

/* ---------- Stepper ---------- */

export type StepStatus = "complete" | "pending" | "failed";

export type StepItem = {
  label: string;
  state: StepStatus;
  current?: boolean;
};

export function Stepper({ steps }: { steps: StepItem[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-y-2">
      {steps.map((step, idx) => {
        const lineColor =
          step.state === "complete"
            ? "bg-accent-default"
            : step.state === "failed"
              ? "bg-status-danger"
              : "bg-border-default";

        const circleCls =
          step.state === "complete"
            ? "bg-accent-default text-text-on-accent"
            : step.state === "failed"
              ? "bg-status-danger text-text-on-accent"
              : "border-2 border-status-disabled bg-surface-card";

        const labelCls =
          step.state === "complete"
            ? "text-text-primary"
            : step.state === "failed"
              ? "text-status-danger"
              : "text-text-muted";

        return (
          <li
            key={`${idx}-${step.label}`}
            className="flex items-center gap-2"
            aria-current={step.current ? "step" : undefined}
          >
            {idx > 0 && (
              <span aria-hidden className={`mx-1 h-0.5 w-6 ${lineColor}`} />
            )}
            <span
              aria-hidden
              className={`grid size-5 shrink-0 place-items-center rounded-full ${circleCls}`}
            >
              {step.state === "complete" ? (
                <Check className="size-3 stroke-[2.5]" />
              ) : step.state === "failed" ? (
                <X className="size-3 stroke-[2.5]" />
              ) : null}
            </span>
            <span className={`type-small ${labelCls}`}>{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
