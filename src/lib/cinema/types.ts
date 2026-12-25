export type CinemaEffect = "zoom-in" | "pan-left" | "pan-right" | "none";
export type CinemaTransition = "crossfade" | "cut" | "wipe-left" | "wipe-right";
export type CinemaRatio = "16:9" | "9:16" | "1:1" | "4:5";

export type CinemaScene = {
  id: string;
  duration: number;
  headline: string;
  caption: string;
  background: string;
  accent: string;
  effect: CinemaEffect;
  transition?: CinemaTransition;
  transitionDuration?: number;
  assetId?: string;
};

export type CinemaTemplate = {
  version: 1;
  id: string;
  name: string;
  category: string;
  description: string;
  ratio: CinemaRatio;
  scenes: Omit<CinemaScene, "id" | "assetId">[];
};

export type CinemaAsset = {
  id: string;
  name: string;
  type: string;
  blob: Blob;
};

export type CinemaTrackKind = "video" | "image" | "text" | "logo" | "audio";

export type CinemaTrack = {
  id: string;
  name: string;
  kind: CinemaTrackKind;
  muted: boolean;
  volume: number;
};

export type CinemaClip = {
  id: string;
  trackId: string;
  assetId?: string;
  start: number;
  duration: number;
  sourceStart?: number;
  sourceDuration?: number;
  speed?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  opacity?: number;
  fadeIn?: number;
  fadeOut?: number;
  volume?: number;
  muted?: boolean;
  text?: string;
  color?: string;
  fontSize?: number;
};

export type CinemaProject = {
  version: 1;
  id: string;
  name: string;
  ratio: CinemaRatio;
  scenes: CinemaScene[];
  assets: CinemaAsset[];
  tracks: CinemaTrack[];
  clips: CinemaClip[];
  audioAssetId?: string;
  audioVolume: number;
  exportSettings?: {
    resolution: "720p" | "1080p" | "1440p" | "4K";
    frameRate: number;
    bitrate: number;
    format: "webm" | "mp4";
  };
  fontFamily?: string;
  updatedAt: number;
};
