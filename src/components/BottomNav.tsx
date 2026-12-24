"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openPalette } from "@/lib/palette";
import { Bookmark, BookOpen, CalendarDays, Info, LayoutDashboard, LayoutGrid, Mail, MoreHorizontal, Settings, ShieldCheck, Users } from "@/components/icons";

type Labels = {
  label: string;
  home: string;
  tools: string;
  platform: string;
  favourites: string;
  more: string;
  library: string;
  settings: string;
  sponsors: string;
  start: string;
  contact: string;
  privacy: string;
  terms: string;
  search: string;
};

/** Floating five-tab app navigation for phones and tablets. */
export default function BottomNav({ locale, t }: { locale: string; t: Labels }) {
  const path = usePathname() || "";
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const at = (segment: string) => path === `/${locale}${segment}` || path.startsWith(`/${locale}${segment}/`);
  const menuActive = ["/settings", "/sponsor", "/start", "/contact", "/privacy", "/terms", "/library"].some(at);
  const item = "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[18px] px-0.5 py-1.5 text-[10px] font-medium leading-none transition-colors duration-200 focus-visible:shadow-focus focus-visible:outline-none";
  const inactive = "text-text-tertiary hover:bg-surface-section hover:text-text-primary";
  const active = "bg-brand-primary/10 text-brand-primary-ink";

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const links = [
    { href: `/${locale}/library/`, label: t.library, Icon: BookOpen },
    { href: `/${locale}/settings/`, label: t.settings, Icon: Settings },
    { href: `/${locale}/sponsor/`, label: t.sponsors, Icon: Users },
    { href: `/${locale}/start/`, label: t.start, Icon: CalendarDays },
    { href: `/${locale}/contact/`, label: t.contact, Icon: Mail },
    { href: `/${locale}/privacy/`, label: t.privacy, Icon: ShieldCheck },
    { href: `/${locale}/terms/`, label: t.terms, Icon: Info },
  ];

  return (
    <nav aria-label={t.label} className="zen-hide fixed inset-x-3 z-40 xl:hidden" style={{ bottom: "max(8px, env(safe-area-inset-bottom))" }}>
      <div ref={menuRef} className="relative mx-auto max-w-lg">
        {open ? (
          <div className="app-more-menu absolute inset-x-0 bottom-full mb-3 max-h-[min(60dvh,28rem)] overflow-y-auto rounded-[24px] border border-border/70 bg-surface-card/90 p-2 shadow-overlay backdrop-blur-2xl" role="menu" aria-label={t.more}>
            <button type="button" role="menuitem" onClick={() => { setOpen(false); openPalette(); }} className="flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-start text-[13px] font-medium text-text-primary transition-colors hover:bg-surface-section">
              <LayoutGrid size={18} aria-hidden="true" className="text-brand-primary" />
              {t.search}
            </button>
            <div className="my-1 border-t border-border/70" />
            <div className="grid grid-cols-2 gap-1">
              {links.map(({ href, label, Icon }) => (
                <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded-2xl px-3 text-[12px] text-text-secondary transition-colors hover:bg-surface-section hover:text-text-primary">
                  <Icon size={17} aria-hidden="true" className="shrink-0 text-text-tertiary" />
                  <span className="truncate">{label}</span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        <div className="ios-tabbar flex items-center gap-0.5 rounded-[26px] border border-white/50 bg-surface-page/75 p-1.5 shadow-[0_10px_34px_rgba(24,24,27,.15)] backdrop-blur-2xl">
          <Tab href={`/${locale}/`} label={t.home} Icon={LayoutDashboard} selected={path === `/${locale}` || path === `/${locale}/`} item={item} active={active} inactive={inactive} />
          <Tab href={`/${locale}/tools/`} label={t.tools} Icon={LayoutGrid} selected={at("/tools")} item={item} active={active} inactive={inactive} />
          <Tab href={`/${locale}/about/`} label={t.platform} Icon={Info} selected={at("/about")} item={item} active={active} inactive={inactive} />
          <Tab href={`/${locale}/bookmarks/`} label={t.favourites} Icon={Bookmark} selected={at("/bookmarks")} item={item} active={active} inactive={inactive} />
          <button type="button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((value) => !value)} className={`${item} ${open || menuActive ? active : inactive}`}>
            <span className={`grid h-7 w-9 place-items-center rounded-full transition-transform duration-200 ${open ? "scale-105 text-brand-primary" : ""}`}>
              <MoreHorizontal size={21} aria-hidden="true" />
            </span>
            <span>{t.more}</span>
          </button>
        </div>
      </div>
    </nav>
  );
}

function Tab({ href, label, Icon, selected, item, active, inactive }: { href: string; label: string; Icon: typeof LayoutGrid; selected: boolean; item: string; active: string; inactive: string }) {
  return (
    <Link href={href} aria-current={selected ? "page" : undefined} className={`${item} ${selected ? active : inactive}`}>
      <span className={`grid h-7 w-9 place-items-center rounded-full transition-transform duration-200 ${selected ? "scale-105 text-brand-primary" : ""}`}>
        <Icon size={19} aria-hidden="true" />
      </span>
      <span className="truncate">{label}</span>
    </Link>
  );
}
