// Types, defaults and data loading for the dynamic ad system (digital-signage style). Nothing here is hard-coded content:
// the display mode, playlist, ads and schedule all come from the database and are changed from /admin without a redeploy.
import { sbRpc, sbSelect } from "./supabase-public";

export type AdFormat = "square" | "wide" | "tall" | "full";
export type AdLayout = "media" | "logo_info" | "media_cta" | "banner";
export type Ad = {
  id: string; company: string; title: string; description: string | null;
  media_type: "image" | "video" | "logo"; media_url: string | null; image_url: string | null; poster_url: string | null; logo_url: string | null;
  link_url: string; cta_text: string | null; cta_url: string | null; format: AdFormat; layout: AdLayout; duration_seconds: number | null;
  sort_order: number; priority: number; show_in_tiles: boolean; show_in_screen: boolean; show_in_footer: boolean;
  active: boolean; archived: boolean; media_status: "ready" | "uploading" | "invalid"; starts_at: string | null; ends_at: string | null;
  views?: number; clicks?: number;
};

export type Flags = { showLogo: boolean; showTitle: boolean; showDescription: boolean; showCta: boolean };
export type Transition = "slide" | "fade";
export type AdDisplay = {
  enabled: boolean; mode: "tiles" | "screen"; motion: boolean; aspect: string; background: "dark" | "blur";
  tiles: Flags & { speed: number; transition: Transition };
  screen: Flags & { playlist_id: string | null; loop: boolean; imageSeconds: number; transition: "fade" | "slide" };
  footer: Flags & { enabled: boolean; speed: number; transition: "slide" | "fade" };
};
export const DISPLAY_DEFAULTS: AdDisplay = {
  enabled: false, mode: "tiles", motion: true, aspect: "16/9", background: "blur",
  tiles: { speed: 6, transition: "slide", showLogo: true, showTitle: true, showDescription: true, showCta: true },
  screen: { playlist_id: null, loop: true, imageSeconds: 8, transition: "fade", showLogo: true, showTitle: true, showDescription: true, showCta: true },
  footer: { enabled: false, speed: 5, transition: "slide", showLogo: true, showTitle: true, showDescription: false, showCta: false },
};

export function mergeDisplay(v: unknown): AdDisplay {
  const o = (v && typeof v === "object" ? v : {}) as Partial<AdDisplay>;
  const savedTransition = (o.tiles as { transition?: unknown } | undefined)?.transition;
  const tiles = { ...DISPLAY_DEFAULTS.tiles, ...(o.tiles ?? {}) };
  if (savedTransition === "coverflow") tiles.transition = "slide";
  return { ...DISPLAY_DEFAULTS, ...o, tiles, screen: { ...DISPLAY_DEFAULTS.screen, ...(o.screen ?? {}) }, footer: { ...DISPLAY_DEFAULTS.footer, ...(o.footer ?? {}) } };
}

export type AdsData = { display: AdDisplay; ads: Ad[]; playlist: { id: string; loop: boolean; adIds: string[] } | null };

/** The media URL an ad uses (older rows only have image_url). */
export const mediaOf = (a: Ad) => a.media_url || a.image_url || "";
export const isVideo = (a: Ad) => a.media_type === "video";
export const ctaHref = (a: Ad) => (a.cta_url && /^https?:\/\//i.test(a.cta_url) ? a.cta_url : a.link_url);
export const safeUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : "");
export const FORMAT_RATIO: Record<AdFormat, number> = { square: 1, wide: 16 / 9, tall: 3 / 4, full: 16 / 9 };

const live = (a: Ad, now = Date.now()) => a.active && !a.archived && a.media_status === "ready" && (!a.starts_at || Date.parse(a.starts_at) <= now) && (!a.ends_at || Date.parse(a.ends_at) >= now) && !!mediaOf(a);
export const liveAds = (ads: Ad[]) => ads.filter((a) => live(a));
const byOrder = (a: Ad, b: Ad) => a.sort_order - b.sort_order || b.priority - a.priority;

/** Ads for the tiles (and the footer strip), highest priority/lowest sort order first. */
export const tileAds = (d: AdsData) => liveAds(d.ads).filter((a) => a.show_in_tiles).sort(byOrder);
export const footerAds = (d: AdsData) => liveAds(d.ads).filter((a) => a.show_in_footer).sort(byOrder);
/** Ads for the single screen: the chosen playlist in its saved order, otherwise every ad flagged for the screen. */
export function screenAds(d: AdsData): Ad[] {
  const ok = liveAds(d.ads);
  if (d.playlist) {
    const m = new Map(ok.map((a) => [a.id, a]));
    return d.playlist.adIds.map((id) => m.get(id)).filter((a): a is Ad => !!a);
  }
  return ok.filter((a) => a.show_in_screen).sort(byOrder);
}

/** Loads everything the public stage needs in parallel. Returns null when the backend is unreachable (the stage then renders nothing). */
export async function loadAdsData(): Promise<AdsData | null> {
  const rows = await sbSelect<{ key: string; value: unknown }>("site_settings", "select=key,value&key=eq.ad_display");
  if (!rows) return null;
  const display = mergeDisplay(rows[0]?.value);
  if (!display.enabled && !display.footer.enabled) return { display, ads: [], playlist: null };
  const ads = (await sbSelect<Ad>("partner_ads", "select=*&active=eq.true&archived=eq.false&order=sort_order.asc")) ?? [];
  let playlist: AdsData["playlist"] = null;
  const pid = display.screen.playlist_id;
  if (display.mode === "screen" && pid && /^[0-9a-f-]{36}$/i.test(pid)) {
    const [pl, items] = await Promise.all([
      sbSelect<{ id: string; loop: boolean }>("ad_playlists", `select=id,loop&id=eq.${pid}&active=eq.true`),
      sbSelect<{ ad_id: string; position: number }>("ad_playlist_items", `select=ad_id,position&playlist_id=eq.${pid}&enabled=eq.true&order=position.asc`),
    ]);
    if (pl?.[0] && items) playlist = { id: pid, loop: pl[0].loop && display.screen.loop, adIds: items.map((i) => i.ad_id) };
  }
  return { display, ads, playlist };
}

// ───────── tracking (anonymous; the server de-duplicates, see ad_event in supabase/migrations/002) ─────────
export type AdEventKind = "view" | "click" | "video_start" | "video_complete" | "video_skip" | "video_error";
function sid() {
  try { let s = sessionStorage.getItem("albaraa:sid"); if (!s) { s = crypto.randomUUID(); sessionStorage.setItem("albaraa:sid", s); } return s; } catch { return ""; }
}
export function trackAd(adId: string, kind: AdEventKind, placement: "tiles" | "screen" | "footer", preview = false, playlistId?: string | null) {
  if (preview || !adId) return;
  void sbRpc("ad_event", { p_ad: adId, p_kind: kind, p_placement: placement, p_session: sid(), p_playlist: playlistId ?? null }, true);
}
