"use client";
import { useEffect, useState } from "react";
import MARK from "@/lib/brand-mark.json";

/** Short welcome screen with the logo, shown once per browser session (client-only, so it never affects the HTML crawlers see). */
export default function SplashScreen({ name, tagline }: { name: string; tagline: string }) {
  const [phase, setPhase] = useState<"off" | "in" | "out">("off");
  useEffect(() => {
    try { if (sessionStorage.getItem("albaraa:splash")) return; sessionStorage.setItem("albaraa:splash", "1"); } catch {}
    setPhase("in");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = window.setTimeout(() => setPhase("out"), reduced ? 500 : 1300);
    const b = window.setTimeout(() => setPhase("off"), reduced ? 700 : 1800);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (phase === "off") return null;
  return (
    <div aria-hidden="true" className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-3 bg-surface-page transition-opacity duration-500 ${phase === "out" ? "opacity-0" : "opacity-100"}`}>
      <svg width="72" height="72" viewBox={MARK.viewBox} className={phase === "in" ? "ad-anim-fade" : ""}>
        <path d={MARK.stem} className="fill-text-primary" /><path d={MARK.shoulder} className="fill-brand-primary" /><path d={MARK.leg} className="fill-text-primary" />
      </svg>
      <p className="text-[22px] font-semibold text-text-primary">{name}</p>
      <p className="text-[13px] text-text-secondary">{tagline}</p>
    </div>
  );
}
