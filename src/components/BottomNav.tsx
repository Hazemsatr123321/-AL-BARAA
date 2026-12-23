"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openPalette } from "@/lib/palette";

type Labels = { label: string; home: string; search: string; favourites: string; settings: string };
const P = {
  home: "M3 11.5 12 4l9 7.5M5 10v10h5v-6h4v6h5V10",
  search: "M11 19a8 8 0 1 1 5.3-14M21 21l-4.3-4.3",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z",
  gear: "M4 7h9m4 0h3M4 17h3m4 0h9M15 4.5v5M9 14.5v5",
};
const Ico = ({ d }: { d: string }) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** iOS-style floating glass tab bar, phones only (hidden from the md breakpoint up). Sits above the safe-area inset. */
export default function BottomNav({ locale, t }: { locale: string; t: Labels }) {
  const path = usePathname() || "";
  const at = (seg: string) => path === `/${locale}${seg}` || path === `/${locale}${seg}/`;
  const item = "flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-colors focus-visible:shadow-focus focus-visible:outline-none";
  const on = "text-brand-primary", off = "text-text-secondary";
  return (
    <nav aria-label={t.label} className="zen-hide fixed inset-x-3 z-40 md:hidden" style={{ bottom: "max(12px, env(safe-area-inset-bottom))" }}>
      <div className="mx-auto flex max-w-md items-center gap-1 rounded-[26px] border border-white/30 bg-surface-card/65 p-1.5 shadow-[0_8px_30px_rgba(0,0,0,.18)] backdrop-blur-2xl backdrop-saturate-150 dark:border-white/10">
        <Link href={`/${locale}/`} aria-current={at("") ? "page" : undefined} className={`${item} ${at("") ? on : off}`}><Ico d={P.home} />{t.home}</Link>
        <button type="button" onClick={() => openPalette()} className={`${item} ${off}`}><Ico d={P.search} />{t.search}</button>
        <Link href={`/${locale}/bookmarks/`} aria-current={at("/bookmarks") ? "page" : undefined} className={`${item} ${at("/bookmarks") ? on : off}`}><Ico d={P.star} />{t.favourites}</Link>
        <Link href={`/${locale}/settings/`} aria-current={at("/settings") ? "page" : undefined} className={`${item} ${at("/settings") ? on : off}`}><Ico d={P.gear} />{t.settings}</Link>
      </div>
    </nav>
  );
}
