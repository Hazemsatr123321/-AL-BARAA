"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FORMAT_RATIO, trackAd, type Ad, type AdDisplay } from "@/lib/ad-signage";
import AdCard from "./AdCard";
import { isRtl, useOnScreen, useReducedMotion } from "./useStage";

type T = { next: string; prev: string; label: string; cta: string };

/**
 * Mode 1: animated 3D tiles. A coverflow of advertiser cards that rotates slowly by itself (speed set in /admin),
 * can be moved by hand (buttons, dots, swipe, arrow keys), pauses on hover/focus/touch and when off screen, and never moves
 * when the visitor prefers reduced motion. Only the front card's video plays.
 */
export default function AdTiles({ ads, display, t, preview = false }: { ads: Ad[]; display: AdDisplay; t: T; preview?: boolean }) {
  const cfg = display.tiles;
  const reduced = useReducedMotion() || !display.motion;
  const [ref, visible] = useOnScreen<HTMLDivElement>();
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [rtl, setRtl] = useState(false);
  const drag = useRef<number | null>(null);
  const n = ads.length;
  useEffect(() => setRtl(isRtl()), []);
  const go = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);
  useEffect(() => { if (i >= n) setI(0); }, [n, i]);
  useEffect(() => {
    if (reduced || hold || !visible || n < 2) return;
    const id = window.setInterval(() => go(1), Math.max(3, cfg.speed) * 1000);
    return () => clearInterval(id);
  }, [reduced, hold, visible, n, cfg.speed, go]);
  const cur = ads[i];
  useEffect(() => { if (cur && visible) trackAd(cur.id, "view", "tiles", preview); }, [cur, visible, preview]);
  if (!n) return null;

  const sgn = rtl ? -1 : 1;
  const H = 300;
  const style = (o: number): React.CSSProperties => {
    const a = Math.abs(o);
    if (a > 2) return { opacity: 0, pointerEvents: "none", transform: `translateX(${sgn * o * 60}%) scale(.6)` };
    const base: React.CSSProperties = { zIndex: 10 - a, opacity: a === 0 ? 1 : a === 1 ? 0.75 : 0.35, pointerEvents: a === 0 ? "auto" : "auto" };
    if (cfg.transition === "fade") return { ...base, transform: "none", opacity: a === 0 ? 1 : 0, pointerEvents: a === 0 ? "auto" : "none" };
    if (cfg.transition === "slide") return { ...base, transform: `translateX(${sgn * o * 104}%)` };
    return { ...base, transform: `translateX(${sgn * o * 52}%) translateZ(${-a * 140}px) rotateY(${-sgn * o * 26}deg) scale(${1 - a * 0.08})` };
  };
  const rel = (k: number) => { let o = k - i; if (o > n / 2) o -= n; if (o < -n / 2) o += n; return o; };

  return (
    <div ref={ref} role="region" aria-roledescription="carousel" aria-label={t.label} tabIndex={0} className={`relative select-none ${display.motion ? "" : "ad-motion-off"}`}
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(rtl ? -1 : 1); if (e.key === "ArrowLeft") go(rtl ? 1 : -1); }}
      onPointerDown={(e) => { drag.current = e.clientX; setHold(true); }}
      onPointerUp={(e) => { if (drag.current !== null) { const dx = e.clientX - drag.current; if (Math.abs(dx) > 40) go((dx < 0 ? 1 : -1) * (rtl ? -1 : 1)); } drag.current = null; setHold(false); }}>
      <div className="relative mx-auto w-full max-w-4xl overflow-hidden" style={{ height: H + 40, perspective: "1100px" }}>
        <div className="absolute inset-0 flex items-center justify-center" style={{ transformStyle: "preserve-3d" }}>
          {ads.map((ad, k) => {
            const o = rel(k);
            return (
              <div key={ad.id} aria-hidden={o !== 0} className="ad-tile absolute transition-[transform,opacity] duration-700 ease-out" style={{ height: H, aspectRatio: String(FORMAT_RATIO[ad.format]), maxWidth: "88%", ...style(o) }}>
                <AdCard ad={ad} flags={cfg} active={o === 0 && visible && !reduced} label={t.label} ctaFallback={t.cta} onClick={() => trackAd(ad.id, "click", "tiles", preview)} className="h-full w-full" />
              </div>
            );
          })}
        </div>
        {n > 1 ? (
          <>
            <button type="button" aria-label={t.prev} onClick={() => go(-1)} className="absolute start-1 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-2 text-white backdrop-blur hover:bg-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><span aria-hidden="true">{rtl ? "›" : "‹"}</span></button>
            <button type="button" aria-label={t.next} onClick={() => go(1)} className="absolute end-1 top-1/2 z-20 -translate-y-1/2 rounded-full bg-black/45 p-2 text-white backdrop-blur hover:bg-black/65 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><span aria-hidden="true">{rtl ? "‹" : "›"}</span></button>
          </>
        ) : null}
      </div>
      {n > 1 ? <div className="mt-2 flex justify-center gap-1.5">{ads.map((a, k) => <button key={a.id} type="button" aria-label={`${k + 1}`} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-brand-primary" : "w-1.5 bg-border"}`} />)}</div> : null}
    </div>
  );
}
