"use client";
import { useCallback, useEffect, useState } from "react";
import { FORMAT_RATIO, trackAd, type Ad, type AdDisplay } from "@/lib/ad-signage";
import AdCard from "./AdCard";
import { isRtl, useOnScreen, useReducedMotion } from "./useStage";

type T = { label: string; cta: string; next: string; prev: string; title: string };

/**
 * Bottom ad strip: lives in the page flow just above the footer (it is NOT fixed, so it can never cover the bottom
 * navigation, tool buttons or content). Shows a window of cards that slides to the next set every few seconds.
 */
export default function AdsFooterStrip({ ads, display, t, preview = false }: { ads: Ad[]; display: AdDisplay; t: T; preview?: boolean }) {
  const cfg = display.footer;
  const reduced = useReducedMotion() || !display.motion;
  const [ref, visible] = useOnScreen<HTMLElement>(0.2);
  const [per, setPer] = useState(1);
  const [start, setStart] = useState(0);
  const [hold, setHold] = useState(false);
  const [rtl, setRtl] = useState(false);
  const n = ads.length;
  useEffect(() => {
    setRtl(isRtl());
    const f = () => setPer(window.innerWidth >= 1024 ? 3 : window.innerWidth >= 640 ? 2 : 1);
    f(); window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const step = useCallback((d: number) => setStart((s) => (((s + d * per) % n) + n) % n), [n, per]);
  useEffect(() => {
    if (reduced || hold || !visible || n <= per) return;
    const id = window.setInterval(() => step(1), Math.max(3, cfg.speed) * 1000);
    return () => clearInterval(id);
  }, [reduced, hold, visible, n, per, cfg.speed, step]);
  const shown = Array.from({ length: Math.min(per, n) }, (_, k) => ads[(start + k) % n]);
  useEffect(() => { if (visible) for (const a of shown) trackAd(a.id, "view", "footer", preview); }, [start, visible]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null;
  const anim = reduced ? "" : cfg.transition === "fade" ? "ad-anim-fade" : "ad-anim-slide";
  return (
    <section ref={ref} aria-label={t.title} className={`mx-auto mt-14 w-full max-w-6xl px-4 sm:px-6 ${display.motion ? "" : "ad-motion-off"}`} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-[13px] font-semibold text-text-secondary">{t.title}</h2>
        {n > per ? (
          <div className="flex gap-1">
            <button type="button" aria-label={t.prev} onClick={() => step(-1)} className="rounded-md border border-border px-2 py-0.5 text-text-secondary hover:border-border-hover">{rtl ? "›" : "‹"}</button>
            <button type="button" aria-label={t.next} onClick={() => step(1)} className="rounded-md border border-border px-2 py-0.5 text-text-secondary hover:border-border-hover">{rtl ? "‹" : "›"}</button>
          </div>
        ) : null}
      </div>
      <div key={start} className={`grid gap-3 ${anim}`} style={{ gridTemplateColumns: `repeat(${shown.length}, minmax(0, 1fr))` }}>
        {shown.map((a, k) => (
          <div key={a.id + k} className="transition-transform duration-300 hover:-translate-y-0.5 hover:[transform:perspective(700px)_rotateX(3deg)_translateY(-2px)]" style={{ aspectRatio: String(Math.min(2.2, FORMAT_RATIO[a.format] * 1.1)) }}>
            <AdCard ad={a} flags={cfg} active={k === 0 && visible && !reduced} label={t.label} ctaFallback={t.cta} onClick={() => trackAd(a.id, "click", "footer", preview)} className="h-full w-full" />
          </div>
        ))}
      </div>
    </section>
  );
}
