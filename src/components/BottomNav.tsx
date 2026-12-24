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
  const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1 text-[10px] font-medium transition-colors focus-visible:shadow-focus focus-visible:outline-none";
  const on = "bg-brand-primary/10 text-brand-primary-ink", off = "text-text-secondary hover:bg-surface-section hover:text-text-primary";
  const icon = (active: boolean, d: string) => (
    <span className={`grid h-8 w-10 place-items-center rounded-full transition-colors ${active ? "text-brand-primary" : ""}`}>
      <Ico d={d} />
    </span>
  );
  return (
    <nav aria-label={t.label} className="zen-hide fixed inset-x-3 z-40 md:hidden" style={{ bottom: "max(10px, env(safe-area-inset-bottom))" }}>
      <div className="mx-auto flex max-w-md items-center gap-1 rounded-[26px] border border-border/80 bg-surface-page/90 p-1.5 shadow-[0_8px_28px_rgba(0,0,0,.14)] backdrop-blur-xl">
        <Link href={`/${locale}/`} aria-current={at("") ? "page" : undefined} className={`${item} ${at("") ? on : off}`}>{icon(at(""), P.home)}{t.home}</Link>
        <button type="button" onClick={() => openPalette()} className={`${item} ${off}`}>{icon(false, P.search)}{t.search}</button>
        <Link href={`/${locale}/bookmarks/`} aria-current={at("/bookmarks") ? "page" : undefined} className={`${item} ${at("/bookmarks") ? on : off}`}>{icon(at("/bookmarks"), P.star)}{t.favourites}</Link>
        <Link href={`/${locale}/settings/`} aria-current={at("/settings") ? "page" : undefined} className={`${item} ${at("/settings") ? on : off}`}>{icon(at("/settings"), P.gear)}{t.settings}</Link>
      </div>
    </nav>
  );
}
