"use client";
import { useEffect, useRef, useState } from "react";

/** True when the user asked the OS/browser for reduced motion. */
export function useReducedMotion() {
  // Read synchronously on first client render so nothing starts playing before we know the preference.
  const [r, setR] = useState(() => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setR(m.matches);
    f(); m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return r;
}

/** Is the element on screen (>= `threshold`) and the tab visible? Ads pause when they are not. */
export function useOnScreen<T extends HTMLElement>(threshold = 0.35) {
  const ref = useRef<T | null>(null);
  const [on, setOn] = useState(false);
  const [tab, setTab] = useState(true);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (!("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold });
    io.observe(el);
    const v = () => setTab(!document.hidden);
    document.addEventListener("visibilitychange", v);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", v); };
  }, [threshold]);
  return [ref, on && tab] as const;
}

export const isRtl = () => typeof document !== "undefined" && document.documentElement.dir === "rtl";
