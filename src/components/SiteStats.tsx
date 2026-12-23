"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sbRpc, supabaseConfigured } from "@/lib/supabase-public";
import { TOOLS } from "@/lib/tools";

const SLUGS = new Set(TOOLS.map((t) => t.slug));

/**
 * First-party, cookie-free page view counter (table `site_events` via the `track_event` function).
 * Sends: path, locale, tool slug, a random per-tab session id. Never sends IP, user agent, file names or file content,
 * and skips visitors who set Do Not Track and the /admin pages.
 */
export default function SiteStats() {
  const path = usePathname();
  useEffect(() => {
    if (!supabaseConfigured() || navigator.doNotTrack === "1" || path.startsWith("/admin")) return;
    let sid = "";
    try { sid = sessionStorage.getItem("albaraa:sid") || ""; if (!sid) { sid = crypto.randomUUID(); sessionStorage.setItem("albaraa:sid", sid); } } catch {}
    const [locale, slug] = path.split("/").filter(Boolean);
    const tool = slug && SLUGS.has(slug) ? slug : null;
    const t = window.setTimeout(() => void sbRpc("track_event", { p_path: path.slice(0, 200), p_locale: (locale || "").slice(0, 8), p_tool: tool, p_session: sid }, true), 800);
    return () => clearTimeout(t);
  }, [path]);
  return null;
}
