"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { sbSelect } from "@/lib/supabase-public";

const KEY = "albaraa:disabled-tools";
const TTL = 5 * 60 * 1000;

/**
 * Applies the admin's "disable tool" switch (tool_overrides.enabled = false) on the public site: the tool's cards and links
 * are hidden, and its own page shows an "unavailable" notice. Fails open: with no connection every tool stays available.
 */
export default function ToolGate({ message }: { message: string }) {
  const [off, setOff] = useState<string[]>([]);
  const path = usePathname();
  useEffect(() => {
    try { const c = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (c && Date.now() - c.t < TTL) return setOff(c.v); } catch {}
    sbSelect<{ slug: string }>("tool_overrides", "select=slug&enabled=eq.false").then((r) => {
      if (!r) return; const v = r.map((x) => x.slug).filter((s) => /^[a-z0-9-]+$/.test(s));
      setOff(v); try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), v })); } catch {}
    });
  }, []);
  const here = path.split("/").filter(Boolean)[1];
  const blocked = !!here && off.includes(here);
  return (
    <>
      {off.length ? <style>{off.map((s) => `li:has(> a[href$="/${s}/"]),a[href$="/${s}/"]{display:none!important}`).join("")}</style> : null}
      {blocked ? <div data-gate="" role="alert" className="mx-auto mt-6 max-w-3xl rounded-2xl border border-border bg-surface-card p-5 text-center text-[15px] text-text-primary">{message}<style>{`.zen-main>*:not([data-gate]){display:none!important}`}</style></div> : null}
    </>
  );
}
