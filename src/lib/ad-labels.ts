import type { StageLabels } from "@/components/ads/signage/AdsStage";
/** Maps the `ui` messages to the labels the ad components need (kept out of the client bundle's message loading). */
export const stageLabels = (ui: Record<string, string>): StageLabels => ({
  section: ui.adsSection, sub: ui.adsSub, label: ui.adLabel, cta: ui.adsCta, next: ui.adsNext, prev: ui.adsPrev, play: ui.adsPlay, pause: ui.adsPause,
  mute: ui.adsMute, unmute: ui.adsUnmute, skip: ui.adsSkip, replay: ui.adsReplay, tapToPlay: ui.adsTapToPlay, footerTitle: ui.adsFooterTitle,
});
