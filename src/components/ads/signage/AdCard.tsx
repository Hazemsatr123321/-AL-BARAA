"use client";
import type { Ad, Flags } from "@/lib/ad-signage";
import { ctaHref, safeUrl } from "@/lib/ad-signage";
import AdMedia from "./AdMedia";

/** One advertiser card (used by the tiles, the footer strip and the admin preview). The whole card is the link. */
export default function AdCard({ ad, flags, active, label, ctaFallback, onClick, className = "", style }: { ad: Ad; flags: Flags; active: boolean; label: string; ctaFallback: string; onClick?: () => void; className?: string; style?: React.CSSProperties }) {
  const logo = safeUrl(ad.logo_url);
  const cta = flags.showCta && (ad.cta_text || ad.layout === "media_cta" || ad.layout === "banner") ? ad.cta_text || ctaFallback : "";
  const panel = ad.layout === "logo_info";
  return (
    <a href={ctaHref(ad)} target="_blank" rel="sponsored noopener" onClick={onClick} aria-label={`${ad.company}: ${ad.title}`} style={style} className={`group relative block overflow-hidden rounded-2xl bg-neutral-900 text-white shadow-lg ring-1 ring-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${className}`}>
      <div className={`absolute inset-x-0 top-0 ${panel ? "bottom-[38%]" : "bottom-0"}`}>
        <AdMedia ad={ad} play={active} className="h-full w-full" />
      </div>
      <span className="absolute start-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur">{label}</span>
      <div className={`absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3 ${panel ? "top-[62%] bg-neutral-900 justify-center" : "bg-gradient-to-t from-black/85 via-black/45 to-transparent pt-10"}`}>
        <div className="flex items-center gap-2">
          {flags.showLogo && logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="" loading="lazy" className="h-7 w-auto max-w-[72px] rounded bg-white/90 object-contain p-0.5" />
          ) : null}
          <span className="truncate text-[12px] font-medium text-white/80">{ad.company}</span>
        </div>
        {flags.showTitle ? <span className={`font-semibold leading-snug ${ad.layout === "banner" ? "text-[17px]" : "text-[15px]"} line-clamp-2`}>{ad.title}</span> : null}
        {flags.showDescription && ad.description ? <span className="line-clamp-2 text-[12px] leading-5 text-white/75">{ad.description}</span> : null}
        {cta ? <span className="mt-1 inline-flex w-fit rounded-lg bg-brand-primary px-3 py-1.5 text-[12px] font-semibold text-white">{cta}</span> : null}
      </div>
    </a>
  );
}
