"use client";
// Runtime settings written by the admin panel (table `site_settings`), read once per visit and cached for 5 minutes.
// The static build never depends on them: if the request fails the build-time defaults are used.
import { sbSelect } from "./supabase-public";

type Row = { key: string; value: unknown };
const TTL = 5 * 60 * 1000;
let mem: { expiresAt: number; promise: Promise<Record<string, unknown>> } | null = null;

export function remoteSettings(): Promise<Record<string, unknown>> {
  if (mem && mem.expiresAt > Date.now()) return mem.promise;
  const promise = (async () => {
    try {
      const c = sessionStorage.getItem("albaraa:settings");
      if (c) {
        const { t, v } = JSON.parse(c);
        if (Date.now() - t < TTL) return v as Record<string, unknown>;
      }
    } catch {}
    const rows = await sbSelect<Row>("site_settings", "select=key,value&is_public=eq.true");
    const out: Record<string, unknown> = {};
    for (const r of rows ?? []) out[r.key] = r.value;
    try {
      if (rows) sessionStorage.setItem("albaraa:settings", JSON.stringify({ t: Date.now(), v: out }));
    } catch {}
    return out;
  })();
  mem = { expiresAt: Date.now() + TTL, promise };
  return promise;
}

export function clearRemoteSettings() {
  mem = null;
  try {
    sessionStorage.removeItem("albaraa:settings");
  } catch {}
}
