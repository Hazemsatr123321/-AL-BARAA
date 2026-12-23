"use client";
import { useEffect, useState } from "react";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const KEY = "albaraa:install-closed";
const QUIET_DAYS = 30;

const isStandalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/**
 * "Install the app" bar under the header (replaces the old footer button). It also registers the service worker (production only).
 * - Android / desktop Chrome and Edge: the real install prompt (beforeinstallprompt).
 * - iPhone / iPad (Safari has no prompt API): shows how to use "Add to Home Screen".
 * - Hidden when already installed, on browsers that cannot install, and for 30 days after the visitor closes it.
 */
export default function InstallBar({ text, install, how, close, iosHelp }: { text: string; install: string; how: string; close: string; iosHelp: string }) {
  const [prompt, setPrompt] = useState<PromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: "offline-sync", locale: location.pathname.split("/")[1] })).catch(() => {});
    }
    try { const t = Number(localStorage.getItem(KEY) || 0); if (t && Date.now() - t < QUIET_DAYS * 864e5) return; } catch {}
    if (isStandalone()) return;
    if (isIos()) { setIos(true); setOpen(true); }
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as PromptEvent); setOpen(true); };
    const onInstalled = () => { setOpen(false); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (!open || (!prompt && !ios)) return null;
  const dismiss = () => { setOpen(false); try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
  return (
    <div role="region" aria-label={text} className="zen-hide border-b border-border bg-surface-card">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 sm:px-6">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-brand-primary" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
        <p className="min-w-0 flex-1 text-[13px] font-medium text-text-primary">{text}</p>
        {prompt ? (
          <button type="button" onClick={async () => { await prompt.prompt(); await prompt.userChoice.catch(() => null); setPrompt(null); setOpen(false); }} className="rounded-lg bg-brand-primary px-3 py-1.5 text-[13px] font-semibold text-white focus-visible:shadow-focus focus-visible:outline-none">{install}</button>
        ) : (
          <button type="button" aria-expanded={help} onClick={() => setHelp((h) => !h)} className="rounded-lg bg-brand-primary px-3 py-1.5 text-[13px] font-semibold text-white focus-visible:shadow-focus focus-visible:outline-none">{how}</button>
        )}
        <button type="button" onClick={dismiss} aria-label={close} className="rounded-md p-1.5 text-text-secondary hover:text-text-primary focus-visible:shadow-focus focus-visible:outline-none"><svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        {help && !prompt ? <p className="w-full pb-1 text-[12px] text-text-secondary">{iosHelp}</p> : null}
      </div>
    </div>
  );
}
