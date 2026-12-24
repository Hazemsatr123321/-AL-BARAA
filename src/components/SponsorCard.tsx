// Sponsor cards. "tile" sits in grids (home and sponsor page); "wide" sits under a tool or category.
"use client";
import { useEffect, useState } from "react";
import { activeSponsors, sponsorHref, type Placement, type Sponsor, type SponsorUi } from "@/lib/sponsors";
import { remoteSettings } from "@/lib/remote-settings";
import { ArrowUpRight } from "@/components/icons";

export default function SponsorCard({
  sponsor,
  ui,
  placement,
  detail,
  variant = "tile",
}: {
  sponsor: Sponsor;
  ui: SponsorUi;
  placement: Placement;
  detail?: string;
  variant?: "tile" | "wide";
}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    let alive = true;
    remoteSettings().then((settings) => {
      if (alive && Array.isArray(settings.sponsors)) {
        setVisible(activeSponsors(settings.sponsors, [sponsor]).length > 0);
      }
    });
    return () => { alive = false; };
  }, [sponsor.id]);

  const wide = variant === "wide";
  const frame = `group relative flex ${wide ? "flex-row items-center gap-4" : "flex-col gap-3"} rounded-2xl border p-4 transition-colors focus-visible:shadow-focus focus-visible:outline-none`;
  if (!visible) return null;
  return (
    <a
      href={sponsorHref(sponsor, placement, detail)}
      target="_blank"
      rel="sponsored noopener"
      className={`${frame} border-border bg-surface-card shadow-xs hover:border-border-hover`}
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border bg-white p-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sponsor.logo} alt="" width={28} height={28} className="h-7 w-7" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[14px] font-semibold text-text-primary">{sponsor.name}</span>
          <span className="rounded-sm border border-border px-1 py-px text-[11px] font-medium uppercase tracking-wide text-text-muted">{ui.sponsored}</span>
        </span>
        <span className="mt-0.5 block text-[13px] leading-5 text-text-secondary">{ui.tagline[sponsor.id] ?? ""}</span>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" className={`shrink-0 text-text-muted transition-colors group-hover:text-text-primary rtl:-scale-x-100 ${wide ? "" : "absolute end-4 top-4"}`} />
    </a>
  );
}
