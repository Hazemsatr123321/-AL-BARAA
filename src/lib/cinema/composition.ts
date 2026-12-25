import type { CinemaTemplate } from "./types";

const EFFECTS: CinemaTemplate["scenes"][number]["effect"][] = ["zoom-in", "pan-left", "pan-right", "none"];

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.floor(random() * length));
}

function rotateAccent(color: string, degrees: number): string {
  const red = parseInt(color.slice(1, 3), 16) / 255;
  const green = parseInt(color.slice(3, 5), 16) / 255;
  const blue = parseInt(color.slice(5, 7), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const difference = max - min;
  let hue = 0;
  if (difference) {
    if (max === red) hue = ((green - blue) / difference) % 6;
    else if (max === green) hue = (blue - red) / difference + 2;
    else hue = (red - green) / difference + 4;
  }
  hue = ((hue * 60 + degrees) % 360 + 360) % 360;
  const saturation = max === 0 ? 0 : difference / max;
  const value = max;
  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs((hue / 60) % 2 - 1));
  const offset = value - chroma;
  const [r, g, b] = hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x] : hue < 240 ? [0, x, chroma] : hue < 300 ? [x, 0, chroma] : [chroma, 0, x];
  return `#${[r, g, b].map((channel) => Math.round((channel + offset) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export function composeCinemaTemplate(base: CinemaTemplate, random: () => number = Math.random): CinemaTemplate {
  const hueRotation = randomIndex(360, random);
  let previousEffect: CinemaTemplate["scenes"][number]["effect"] | undefined;
  const scenes = base.scenes.map((scene, index) => {
    const candidates = EFFECTS.filter((effect) => effect !== previousEffect);
    const effect = candidates[randomIndex(candidates.length, random)];
    previousEffect = effect;
    return {
      ...scene,
      accent: rotateAccent(scene.accent, (hueRotation + index * 7) % 360),
      effect,
    };
  });
  return {
    ...base,
    id: `composition-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${hueRotation}`}`,
    name: `تركيب سينمائي · ${base.name}`,
    description: "تركيب مولّد من لوحة متوافقة وحركات متنوعة؛ عدّل كل عنصر كما تشاء.",
    scenes,
  };
}
