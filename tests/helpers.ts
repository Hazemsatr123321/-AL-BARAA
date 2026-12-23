import type { Ad, AdDisplay } from "@/lib/ad-signage";
import { DISPLAY_DEFAULTS } from "@/lib/ad-signage";

export const mk = (id: string, over: Partial<Ad> = {}): Ad => ({
  id, company: `Co ${id}`, title: `Ad ${id}`, description: "d", media_type: "video", media_url: `https://cdn.example/${id}.mp4`, image_url: null, poster_url: null, logo_url: null,
  link_url: "https://adv.example", cta_text: "Go", cta_url: null, format: "wide", layout: "media_cta", duration_seconds: null, sort_order: 0, priority: 0,
  show_in_tiles: true, show_in_screen: true, show_in_footer: true, active: true, archived: false, media_status: "ready", starts_at: null, ends_at: null, ...over,
});
export const display = (over: Partial<AdDisplay> = {}): AdDisplay => ({ ...DISPLAY_DEFAULTS, enabled: true, ...over });
export const T = { label: "Ad", cta: "More", play: "Play", pause: "Pause", mute: "Mute", unmute: "Unmute", skip: "Skip", replay: "Replay", tapToPlay: "Tap", next: "Next", prev: "Prev", title: "Partners" };
