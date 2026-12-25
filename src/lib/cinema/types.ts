export type CinemaEffect = "zoom-in" | "pan-left" | "pan-right" | "none";
export type CinemaRatio = "16:9" | "9:16" | "1:1" | "4:5";

export type CinemaScene = {
  id: string;
  duration: number;
  headline: string;
  caption: string;
  background: string;
  accent: string;
  effect: CinemaEffect;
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

export type CinemaProject = {
  version: 1;
  id: string;
  name: string;
  ratio: CinemaRatio;
  scenes: CinemaScene[];
  assets: CinemaAsset[];
  audioAssetId?: string;
  audioVolume: number;
  fontFamily?: string;
  updatedAt: number;
};
