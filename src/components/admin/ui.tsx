"use client";
import type { ReactNode } from "react";

export const inputCls = "w-full rounded-lg border border-border bg-surface-card px-3 py-2 text-[14px] text-text-primary focus-visible:shadow-focus focus-visible:outline-none";
export const btnCls = "rounded-lg bg-brand-primary px-3 py-2 text-[13px] font-semibold text-white disabled:opacity-60";
export const btn2Cls = "rounded-lg border border-border bg-surface-card px-3 py-2 text-[13px] font-medium text-text-primary hover:border-border-hover disabled:opacity-60";
export const dangerCls = "rounded-lg border border-semantic-error-muted-foreground/40 px-3 py-2 text-[13px] font-medium text-semantic-error-muted-foreground hover:bg-semantic-error-muted";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block text-[13px] text-text-secondary">
      {label}
      <span className="mt-1 block">{children}</span>
      {hint ? <span className="mt-1 block text-[12px] text-text-tertiary">{hint}</span> : null}
    </label>
  );
}

export function Card({ title, children, actions }: { title?: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-surface-card p-4 shadow-xs">
      {title || actions ? (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title ? <h2 className="text-[16px] font-semibold text-text-primary">{title}</h2> : <span />}
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function Msg({ kind, children }: { kind: "ok" | "err"; children: ReactNode }) {
  return <p role={kind === "err" ? "alert" : "status"} className={`rounded-lg p-2.5 text-[13px] ${kind === "ok" ? "bg-semantic-success-muted text-semantic-success-muted-foreground" : "bg-semantic-error-muted text-semantic-error-muted-foreground"}`}>{children}</p>;
}

export const fmt = (n: unknown) => new Intl.NumberFormat("ar-IQ").format(Number(n ?? 0));
// datetime-local <-> ISO
export const toLocalInput = (iso?: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
