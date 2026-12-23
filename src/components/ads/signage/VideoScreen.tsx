"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ctaHref, isVideo, mediaOf, safeUrl, trackAd, type Ad, type AdDisplay } from "@/lib/ad-signage";
import AdMedia from "./AdMedia";
import { useOnScreen, useReducedMotion } from "./useStage";

type T = { label: string; cta: string; play: string; pause: string; mute: string; unmute: string; skip: string; replay: string; tapToPlay: string };
const STALL_MS = 20000;

const Ico = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
const I = { play: "M8 5v14l11-7z", pause: "M6 5h4v14H6zm8 0h4v14h-4z", mute: "M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z", unmute: "M16.5 12 20 8.5 18.5 7 15 10.5 11.5 7 10 8.5 13.5 12 10 15.5 11.5 17 15 13.5 18.5 17 20 15.5zM3 9v6h4l5 5V4L7 9H3z", skip: "M6 18l8.5-6L6 6v12zm9-12v12h2V6h-2z", replay: "M12 5V1L7 6l5 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" };

/**
 * Mode 2: one large digital screen that plays the playlist in order.
 * - A video moves on ONLY when the real `ended` event fires (never on a timer); a still image uses its configured duration.
 * - Only one <video> exists at a time. A video that errors, or does not start within 20 s, is logged (video_error) and skipped;
 *   if every item fails in a row the screen hides itself instead of looping errors.
 * - Starts muted (browsers allow that); sound is never forced. Pauses when off screen or the tab is hidden.
 * - Reduced-motion visitors (or motion=off in /admin) get the screen paused on its first frame with a play button.
 * - Statistics: view on show, video_start on the first real `playing`, video_complete only on `ended`, video_skip on the skip button.
 */
export default function VideoScreen({ ads, display, loop, t, preview = false, playlistId = null }: { ads: Ad[]; display: AdDisplay; loop: boolean; t: T; preview?: boolean; playlistId?: string | null }) {
  const reduced = useReducedMotion() || !display.motion;
  const [box, visible] = useOnScreen<HTMLDivElement>(0.4);
  const n = ads.length;
  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  const [round, setRound] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [userPlay, setUserPlay] = useState(false);   // reduced-motion visitors start paused until they press play
  const [needTap, setNeedTap] = useState(false);
  const [done, setDone] = useState(false);
  const [dead, setDead] = useState(false);
  const [progress, setProgress] = useState(0);
  const started = useRef(false);
  const errRun = useRef(0);
  const vid = useRef<HTMLVideoElement | null>(null);
  const cur = ads[idx];
  useEffect(() => { if (vid.current) vid.current.muted = muted; }, [muted, round, cur]);
  const sc = display.screen;

  const hold = paused || (reduced && !userPlay);
  useEffect(() => { idxRef.current = 0; setIdx(0); setDone(false); setDead(false); errRun.current = 0; }, [n]);

  const advance = useCallback(() => {
    const next = idxRef.current + 1;
    if (next >= n) {
      if (!loop) { setDone(true); return; }
      idxRef.current = 0;
    } else idxRef.current = next;
    started.current = false;
    setProgress(0); setNeedTap(false);
    setIdx(idxRef.current); setRound((r) => r + 1);
  }, [n, loop]);

  const fail = useCallback(() => {
    if (!cur) return;
    trackAd(cur.id, "video_error", "screen", preview, playlistId);
    errRun.current += 1;
    if (errRun.current >= n) { setDead(true); return; }
    advance();
  }, [cur, n, advance, preview]);

  // "view" each time an item comes on screen
  useEffect(() => { if (cur && visible) trackAd(cur.id, "view", "screen", preview, playlistId); }, [cur, round, visible, preview]);

  // still images: advance after their duration (only while visible and not paused)
  const stillSecs = cur ? cur.duration_seconds ?? sc.imageSeconds : 0;
  useEffect(() => {
    if (!cur || isVideo(cur) || hold || !visible || done || dead) return;
    errRun.current = 0;
    const id = window.setTimeout(advance, Math.max(3, stillSecs) * 1000);
    return () => clearTimeout(id);
  }, [cur, round, hold, visible, done, dead, stillSecs, advance]);

  // videos: play/pause according to visibility and the user's choice
  useEffect(() => {
    const el = vid.current;
    if (!el || !cur || !isVideo(cur)) return;
    if (hold || !visible || done) { el.pause(); return; }
    el.play().catch(() => setNeedTap(true));
  }, [cur, round, hold, visible, done]);

  // a video that never starts is treated as failed
  useEffect(() => {
    if (!cur || !isVideo(cur) || hold || !visible || done || dead) return;
    const id = window.setTimeout(() => { if (!started.current) fail(); }, STALL_MS);
    return () => clearTimeout(id);
  }, [cur, round, hold, visible, done, dead, fail]);

  if (!n || dead || !cur) return null;
  const video = isVideo(cur);
  const logo = safeUrl(cur.logo_url);
  const next = ads[(idx + 1) % n];
  const warm = next && next.id !== cur.id && isVideo(next) ? safeUrl(mediaOf(next)) : "";
  const cta = sc.showCta ? cur.cta_text || t.cta : "";
  const anim = reduced ? "" : sc.transition === "slide" ? "ad-anim-slide" : "ad-anim-fade";
  const iconBtn = "rounded-full bg-black/50 p-2 text-white backdrop-blur hover:bg-black/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

  return (
    <div className={`mx-auto w-full max-w-5xl ${display.motion ? "" : "ad-motion-off"}`}>
      <div className="relative rounded-[26px] bg-gradient-to-b from-neutral-600 to-neutral-950 p-[7px] shadow-[0_30px_60px_-24px_rgba(0,0,0,.65)] ring-1 ring-white/10">
        <div ref={box} className="relative overflow-hidden rounded-[20px] bg-black" style={{ aspectRatio: display.aspect.replace("/", " / ") }}>
          <div key={`${cur.id}-${round}`} className={`absolute inset-0 ${anim}`}>
            {video ? (
              <>
                {/* the one and only <video>; `key` recreates it per item so every item starts cleanly */}
                <div className="absolute inset-0">
                  {display.background === "blur" && safeUrl(cur.poster_url) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={safeUrl(cur.poster_url)} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
                  ) : null}
                  <video
                    ref={vid} src={safeUrl(mediaOf(cur))} poster={safeUrl(cur.poster_url) || undefined} muted={muted} playsInline preload="auto" aria-label={cur.title}
                    className="relative h-full w-full object-contain"
                    onPlaying={() => { setNeedTap(false); errRun.current = 0; if (!started.current) { started.current = true; trackAd(cur.id, "video_start", "screen", preview, playlistId); } }}
                    onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProgress(v.currentTime / v.duration); }}
                    onEnded={() => { trackAd(cur.id, "video_complete", "screen", preview, playlistId); advance(); }}
                    onError={fail}
                  />
                </div>
              </>
            ) : (
              <AdMedia ad={cur} blur={display.background === "blur"} className="h-full w-full" />
            )}
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/85 to-transparent" />
          <span className="absolute start-3 top-3 rounded bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white/90 backdrop-blur">{t.label}</span>
          <span className="absolute end-3 top-3 rounded bg-black/55 px-2 py-0.5 text-[11px] text-white/80 backdrop-blur" dir="ltr">{idx + 1} / {n}</span>

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 p-3 sm:p-5">
            <div className="min-w-0 max-w-[70%] text-white">
              <div className="flex items-center gap-2">
                {sc.showLogo && logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={logo} alt="" className="h-8 w-auto max-w-[90px] rounded bg-white/90 object-contain p-0.5" />
                ) : null}
                <span className="truncate text-[12px] font-medium text-white/80 sm:text-[13px]">{cur.company}</span>
              </div>
              {sc.showTitle ? <p className="mt-1 line-clamp-2 text-[15px] font-semibold leading-snug sm:text-[20px]">{cur.title}</p> : null}
              {sc.showDescription && cur.description ? <p className="mt-1 line-clamp-2 hidden text-[13px] text-white/75 sm:block">{cur.description}</p> : null}
              {cta ? <a href={ctaHref(cur)} target="_blank" rel="sponsored noopener" onClick={() => trackAd(cur.id, "click", "screen", preview, playlistId)} className="pointer-events-auto mt-2 inline-flex rounded-lg bg-brand-primary px-3.5 py-2 text-[13px] font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">{cta}</a> : null}
            </div>
            <div className="pointer-events-auto flex items-center gap-1.5">
              <button type="button" className={iconBtn} aria-label={hold ? t.play : t.pause} onClick={() => { if (hold) { setPaused(false); setUserPlay(true); } else setPaused(true); setNeedTap(false); }}><Ico d={hold ? I.play : I.pause} /></button>
              {video ? <button type="button" className={iconBtn} aria-label={muted ? t.unmute : t.mute} aria-pressed={!muted} onClick={() => setMuted((m) => !m)}><Ico d={muted ? I.unmute : I.mute} /></button> : null}
              {n > 1 ? <button type="button" className={iconBtn} aria-label={t.skip} onClick={() => { if (video && started.current) trackAd(cur.id, "video_skip", "screen", preview, playlistId); advance(); }}><Ico d={I.skip} /></button> : null}
            </div>
          </div>

          {video ? <div className="absolute inset-x-0 bottom-0 h-1 bg-white/15"><div className="h-full bg-brand-primary" style={{ width: `${progress * 100}%` }} /></div> : null}

          {(needTap || (hold && !done)) && video ? (
            <button type="button" onClick={() => { setPaused(false); setUserPlay(true); setNeedTap(false); vid.current?.play().catch(() => {}); }} aria-label={t.tapToPlay} className="absolute inset-0 m-auto flex h-16 w-16 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur hover:bg-black/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"><Ico d={I.play} /></button>
          ) : null}
          {done ? (
            <button type="button" onClick={() => { idxRef.current = 0; started.current = false; setIdx(0); setRound((r) => r + 1); setDone(false); setPaused(false); setUserPlay(true); }} className="absolute inset-0 m-auto flex h-12 w-fit items-center gap-2 rounded-full bg-black/65 px-5 text-[14px] font-semibold text-white backdrop-blur"><Ico d={I.replay} />{t.replay}</button>
          ) : null}
        </div>
      </div>
      <div aria-hidden="true" className="ad-glow mx-auto -mt-1 h-4 w-3/5 rounded-full bg-brand-primary/30 blur-xl" />
      {warm ? <video src={warm} preload="metadata" muted className="hidden" aria-hidden="true" /> : null}
    </div>
  );
}
