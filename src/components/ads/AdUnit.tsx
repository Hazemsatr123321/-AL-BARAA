"use client";
import { useEffect, useRef, useState } from "react";
import { ADSENSE_DEFAULTS, type AdPlacement, type AdSenseConfig } from "@/lib/ads-config";
import { remoteSettings } from "@/lib/remote-settings";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

function merge(base: AdSenseConfig, over: unknown): AdSenseConfig {
  if (!over || typeof over !== "object") return base;
  const o = over as Partial<AdSenseConfig>;
  const units = { ...base.units };
  for (const [k, v] of Object.entries(o.units ?? {})) if (k in units && v) units[k as AdPlacement] = { ...units[k as AdPlacement], ...v };
  return { ...base, ...o, units, publisherId: base.publisherId && !o.publisherId ? base.publisherId : o.publisherId ?? base.publisherId };
}

/**
 * A manual Google AdSense unit. It does NOT load the AdSense script (AdSenseScript does, once).
 * - Renders nothing unless AdSense is enabled and the placement has a slot id, so there are no fake ads and no empty boxes.
 * - Calls `adsbygoogle.push({})` exactly once per <ins> element (guarded by a ref and by AdSense's own status attribute),
 *   so React re-renders, StrictMode and client-side navigation cannot initialise the same unit twice.
 * - The "Advertisement" label appears only after Google reports the unit as filled; an unfilled or blocked unit collapses.
 * Keep it away from upload and download buttons: this component is only placed on browse pages (home, categories).
 */
export default function AdUnit({ placement, label, className = "" }: { placement: AdPlacement; label: string; className?: string }) {
  const [cfg, setCfg] = useState<AdSenseConfig>(ADSENSE_DEFAULTS);
  const [filled, setFilled] = useState(false);
  const ins = useRef<HTMLModElement | null>(null);
  const pushed = useRef(false);

  useEffect(() => {
    let alive = true;
    remoteSettings().then((s) => alive && setCfg((c) => merge(c, s.ads)));
    return () => {
      alive = false;
    };
  }, []);

  const unit = cfg.units[placement];
  const active = cfg.enabled && cfg.manualAds && !!cfg.publisherId && !!unit?.enabled && /^\d+$/.test(unit?.slot ?? "");

  useEffect(() => {
    const el = ins.current;
    if (!active || !el || pushed.current || el.getAttribute("data-adsbygoogle-status")) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* script blocked (ad blocker, offline): the unit simply stays empty */
    }
    const mo = new MutationObserver(() => setFilled(el.getAttribute("data-ad-status") === "filled"));
    mo.observe(el, { attributes: true, attributeFilter: ["data-ad-status"] });
    return () => mo.disconnect();
  }, [active]);

  if (!active) return null;
  return (
    <aside aria-label={label} className={`mx-auto w-full max-w-4xl ${filled ? "my-6" : ""} ${className}`}>
      {filled ? <p className="mb-1 text-center text-[11px] text-text-tertiary">{label}</p> : null}
      <ins ref={ins} className="adsbygoogle" style={{ display: "block" }} data-ad-client={cfg.publisherId} data-ad-slot={unit.slot} data-ad-format="auto" data-full-width-responsive="true" />
    </aside>
  );
}
