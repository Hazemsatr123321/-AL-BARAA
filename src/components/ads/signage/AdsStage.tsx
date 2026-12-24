"use client";
import { useEffect, useState } from "react";
import { loadAdsData, screenAds, tileAds, footerAds, type AdsData } from "@/lib/ad-signage";
import AdTiles from "./AdTiles";
import VideoScreen from "./VideoScreen";
import AdsFooterStrip from "./AdsFooterStrip";
import "./signage.css";

export type StageLabels = { section: string; sub: string; label: string; cta: string; next: string; prev: string; play: string; pause: string; mute: string; unmute: string; skip: string; replay: string; tapToPlay: string; footerTitle: string };

/** Loads the settings + ads from the database on every visit (so /admin changes apply immediately, no redeploy) and shows the chosen mode. */
function useAds(preview?: AdsData | null) {
  const [d, setD] = useState<AdsData | null>(preview ?? null);
  useEffect(() => {
    if (preview) { setD(preview); return; }
    let alive = true;
    loadAdsData().then((x) => alive && setD(x));
    return () => { alive = false; };
  }, [preview]);
  return d;
}

/** The prominent section near the top of the home page. Renders nothing while ads are off or there is nothing to show. */
export function AdsStage({ labels, preview }: { labels: StageLabels; preview?: AdsData }) {
  const d = useAds(preview);
  if (!d || !d.display.enabled) return null;
  const tiles = d.display.mode === "tiles" ? tileAds(d) : [];
  const screen = d.display.mode === "screen" ? screenAds(d) : [];
  if (!tiles.length && !screen.length) return null;
  return (
    <section aria-labelledby="ads-stage" className="app-ad-stage mt-6 overflow-hidden rounded-[28px] border border-border/70 p-3 shadow-card sm:mt-8 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3 px-1">
        <div className="min-w-0">
          <h2 id="ads-stage" className="text-base font-semibold text-text-primary sm:text-lg">{labels.section}</h2>
          <p className="mt-0.5 text-[11px] text-text-tertiary sm:text-xs">{labels.sub}</p>
        </div>
        <span className="shrink-0 rounded-full border border-border/70 bg-surface-card/75 px-2.5 py-1 text-[10px] font-medium text-text-tertiary">{labels.label}</span>
      </div>
      <div className="overflow-hidden rounded-[22px] border border-border/50 bg-surface-section/55 p-1.5 sm:p-3">
        {d.display.mode === "tiles" ? <AdTiles ads={tiles} display={d.display} t={labels} preview={!!preview} /> : <VideoScreen ads={screen} display={d.display} loop={d.playlist ? d.playlist.loop : d.display.screen.loop} t={labels} preview={!!preview} playlistId={d.playlist?.id ?? null} />}
      </div>
    </section>
  );
}

/** The strip above the page footer (same data, own switch in /admin). */
export function AdsFooter({ labels, preview }: { labels: StageLabels; preview?: AdsData }) {
  const d = useAds(preview);
  if (!d || !d.display.footer.enabled) return null;
  const ads = footerAds(d);
  if (!ads.length) return null;
  return <AdsFooterStrip ads={ads} display={d.display} t={{ label: labels.label, cta: labels.cta, next: labels.next, prev: labels.prev, title: labels.footerTitle }} preview={!!preview} />;
}
