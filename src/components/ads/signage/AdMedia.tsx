"use client";
import { useEffect, useRef, useState } from "react";
import { isVideo, mediaOf, safeUrl, type Ad } from "@/lib/ad-signage";

/**
 * Renders an ad's picture or video WITHOUT distorting it: the file is shown with object-contain on top of a blurred copy of
 * itself, so any aspect ratio fills the frame. If the file fails to load the frame shows the advertiser's name instead.
 * Video: only plays while `play` is true (the caller guarantees that at most one plays at a time), always muted here.
 */
export default function AdMedia({ ad, play = false, loop = true, blur = true, className = "" }: { ad: Ad; play?: boolean; loop?: boolean; blur?: boolean; className?: string }) {
  const [broken, setBroken] = useState(false);
  const v = useRef<HTMLVideoElement | null>(null);
  const src = safeUrl(mediaOf(ad));
  const poster = safeUrl(ad.poster_url);
  const video = isVideo(ad);
  useEffect(() => {
    const el = v.current; if (!el) return;
    if (play) el.play().catch(() => {}); else el.pause();
  }, [play]);
  const still = video ? poster : src;
  if (broken || !src) return <div className={`flex items-center justify-center bg-neutral-900 p-4 text-center text-lg font-semibold text-white/80 ${className}`}>{ad.company}</div>;
  return (
    <div className={`relative overflow-hidden bg-neutral-950 ${ad.media_type === "logo" ? "bg-white" : ""} ${className}`}>
      {blur && still && ad.media_type !== "logo" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={still} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
      ) : null}
      {video ? (
        <video ref={v} src={src} poster={poster || undefined} muted loop={loop} playsInline preload={play ? "auto" : "none"} onError={() => setBroken(true)} className="relative h-full w-full object-contain" aria-label={ad.title} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={ad.title} loading="lazy" decoding="async" onError={() => setBroken(true)} className={`relative h-full w-full ${ad.media_type === "logo" ? "object-contain p-6" : "object-contain"}`} />
      )}
    </div>
  );
}
