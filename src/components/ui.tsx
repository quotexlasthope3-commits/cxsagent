import * as React from "react";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "surface";
};

/** Primary button: accent fill only on true primary actions. Radius 6px. */
export function Button({ variant = "surface", className = "", ...props }: ButtonProps) {
  const base =
    "inline-flex items-center gap-2 rounded-btn px-3.5 py-2 text-meta font-medium transition-colors duration-150 ease-out-ui disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: Record<string, string> = {
    primary: "bg-accent text-white hover:bg-accent-hover",
    surface:
      "bg-surface-raised text-text-primary border border-border-default hover:border-text-muted",
    ghost: "text-text-secondary hover:text-text-primary hover:bg-surface-raised"
  };
  return <button className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

/** Status dot — reserved for real state only (live/failing/idle). */
export function StatusDot({ status }: { status: "live" | "idle" | "failing" | "building" }) {
  const color = {
    live: "var(--accent-success)",
    idle: "var(--text-muted)",
    failing: "var(--accent-error)",
    building: "var(--accent-warning)"
  }[status];
  return (
    <span
      aria-label={status}
      className="inline-block h-2 w-2 rounded-full"
      style={{ background: color }}
    />
  );
}

export function Card({
  className = "",
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-card border border-border-subtle bg-surface ${className}`}
      {...props}
    />
  );
}

/** Slim indeterminate load bar — no spinners, no shimmer. */
export function LoadBar({ active }: { active: boolean }) {
  if (!active) return <div className="h-[2px]" />;
  return <div className="xca-loadbar" />;
}

export function Pill({
  children,
  tone = "muted"
}: {
  children: React.ReactNode;
  tone?: "muted" | "success" | "info" | "warning";
}) {
  const color = {
    muted: "var(--text-muted)",
    success: "var(--accent-success)",
    info: "var(--accent-info)",
    warning: "var(--accent-warning)"
  }[tone];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-btn border border-border-default bg-surface-raised px-2 py-0.5 text-[12px] font-mono"
      style={{ color }}
    >
      {children}
    </span>
  );
}
