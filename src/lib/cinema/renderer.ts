import type { CinemaAsset, CinemaClip, CinemaProject, CinemaScene } from "./types";
import { timelineDuration } from "./timeline";

export type CinemaMediaSource = ImageBitmap | HTMLVideoElement;

export async function loadCinemaMedia(assets: CinemaAsset[]): Promise<Map<string, CinemaMediaSource>> {
  const media = new Map<string, CinemaMediaSource>();
  try {
    for (const asset of assets) {
      if (asset.type.startsWith("image/")) {
        if (typeof createImageBitmap !== "function") throw new Error("هذا المتصفح لا يدعم فك الصور محلياً.");
        media.set(asset.id, await createImageBitmap(asset.blob));
      } else if (asset.type.startsWith("video/")) {
        const video = document.createElement("video");
        const source = URL.createObjectURL(asset.blob);
        video.src = source;
        video.preload = "metadata";
        video.muted = true;
        video.playsInline = true;
        await new Promise<void>((resolve, reject) => {
          video.onloadeddata = () => resolve();
          video.onerror = () => reject(new Error(`تعذر فك الفيديو "${asset.name}" بهذا المتصفح.`));
          video.load();
        });
        media.set(asset.id, video);
      }
    }
    return media;
  } catch (error) {
    disposeCinemaMedia(media);
    throw error;
  }
}

export function disposeCinemaMedia(media: Map<string, CinemaMediaSource>): void {
  media.forEach((source) => {
    if (source instanceof ImageBitmap) source.close();
    else {
      source.pause();
      const url = source.src;
      source.removeAttribute("src");
      source.load();
      if (url.startsWith("blob:")) URL.revokeObjectURL(url);
    }
  });
  media.clear();
}

export function drawCinemaFrame(
  context: CanvasRenderingContext2D,
  project: CinemaProject,
  media: Map<string, CinemaMediaSource>,
  time: number,
  fontFamily: string,
  playVideos: boolean,
): void {
  const [scene, sceneStart, sceneIndex] = sceneAt(project.scenes, time);
  if (!scene) return;
  const width = context.canvas.width;
  const height = context.canvas.height;
  const baseImage = scene.assetId ? media.get(scene.assetId) : undefined;
  const sceneProgress = (time - sceneStart) / scene.duration;
  paintScene(context, width, height, scene, baseImage, sceneProgress, fontFamily);
  const transitionDuration = Math.min(scene.duration, scene.transitionDuration ?? 0.6);
  if (scene.transition !== "cut" && transitionDuration > 0 && sceneIndex < project.scenes.length - 1 &&
    sceneProgress > 1 - transitionDuration / scene.duration) {
    const nextScene = project.scenes[sceneIndex + 1];
    const nextImage = nextScene.assetId ? media.get(nextScene.assetId) : undefined;
    const transition = Math.min(1, Math.max(0, (time - (sceneStart + scene.duration - transitionDuration)) / transitionDuration));
    if (scene.transition === "wipe-left" || scene.transition === "wipe-right") {
      context.save();
      const revealWidth = width * transition;
      context.beginPath();
      context.rect(scene.transition === "wipe-left" ? width - revealWidth : 0, 0, revealWidth, height);
      context.clip();
      paintScene(context, width, height, nextScene, nextImage, 0, fontFamily);
      context.restore();
    } else {
      paintScene(context, width, height, nextScene, nextImage, 0, fontFamily, transition);
    }
  }

  const tracks = new Map(project.tracks.map((track) => [track.id, track]));
  const trackIndexes = new Map(project.tracks.map((track, index) => [track.id, index]));
  const clips = project.clips
    .filter((clip) => time >= clip.start && time < clip.start + clip.duration)
    .sort((a, b) => (trackIndexes.get(a.trackId) ?? 0) - (trackIndexes.get(b.trackId) ?? 0));
  const activeVideoIds = new Set(clips.filter((clip) => tracks.get(clip.trackId)?.kind === "video").map((clip) => clip.assetId));
  media.forEach((source, id) => {
    if (source instanceof HTMLVideoElement && !activeVideoIds.has(id) && !source.paused) source.pause();
  });

  for (const clip of clips) {
    const track = tracks.get(clip.trackId);
    if (!track || track.muted || clip.muted) continue;
    const progress = (time - clip.start) / clip.duration;
    const alpha = clipAlpha(clip, progress);
    if (track.kind === "text") drawTextClip(context, clip, width, height, fontFamily, alpha);
    else if (track.kind === "image" || track.kind === "logo" || track.kind === "video") {
      const source = clip.assetId ? media.get(clip.assetId) : undefined;
      if (!source) continue;
      if (source instanceof HTMLVideoElement) {
        const offset = clip.sourceStart ?? 0;
        const desiredTime = Math.min(source.duration || offset, offset + (time - clip.start) * (clip.speed ?? 1));
        source.playbackRate = Math.max(0.25, Math.min(4, clip.speed ?? 1));
        if (playVideos && source.paused) source.play().catch(() => undefined);
        if (!playVideos || Math.abs(source.currentTime - desiredTime) > 0.35) source.currentTime = desiredTime;
      }
      drawMediaClip(context, source, clip, width, height, alpha);
    }
  }
}

export function stopCinemaVideos(media: Map<string, CinemaMediaSource>): void {
  media.forEach((source) => {
    if (source instanceof HTMLVideoElement) source.pause();
  });
}

function sceneAt(scenes: CinemaScene[], time: number): [CinemaScene | undefined, number, number] {
  let start = 0;
  for (const [index, scene] of scenes.entries()) {
    if (time < start + scene.duration) return [scene, start, index];
    start += scene.duration;
  }
  return [scenes.at(-1), Math.max(0, start - (scenes.at(-1)?.duration ?? 0)), scenes.length - 1];
}

function clipAlpha(clip: CinemaClip, progress: number): number {
  const elapsed = progress * clip.duration;
  const fadeIn = clip.fadeIn ?? 0;
  const fadeOut = clip.fadeOut ?? 0;
  const alphaIn = fadeIn > 0 ? Math.min(1, elapsed / fadeIn) : 1;
  const alphaOut = fadeOut > 0 ? Math.min(1, (clip.duration - elapsed) / fadeOut) : 1;
  return (clip.opacity ?? 1) * Math.min(alphaIn, alphaOut);
}

function drawMediaClip(
  context: CanvasRenderingContext2D,
  source: CinemaMediaSource,
  clip: CinemaClip,
  width: number,
  height: number,
  alpha: number,
): void {
  const sourceWidth = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const sourceHeight = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
  if (!sourceWidth || !sourceHeight) return;
  const x = (clip.x ?? 0.1) * width;
  const y = (clip.y ?? 0.1) * height;
  const boxWidth = (clip.width ?? 0.8) * width;
  const boxHeight = (clip.height ?? 0.8) * height;
  const scale = Math.min(boxWidth / sourceWidth, boxHeight / sourceHeight);
  const drawnWidth = sourceWidth * scale;
  const drawnHeight = sourceHeight * scale;
  context.save();
  context.globalAlpha = alpha;
  context.drawImage(source, x + (boxWidth - drawnWidth) / 2, y + (boxHeight - drawnHeight) / 2, drawnWidth, drawnHeight);
  context.restore();
}

function drawTextClip(context: CanvasRenderingContext2D, clip: CinemaClip, width: number, height: number, fontFamily: string, alpha: number): void {
  const size = Math.max(12, (clip.fontSize ?? 0.06) * height);
  context.save();
  context.globalAlpha = alpha;
  context.direction = "rtl";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillStyle = clip.color ?? "#ffffff";
  context.shadowColor = "rgba(0,0,0,0.45)";
  context.shadowBlur = height * 0.015;
  context.font = `700 ${size}px "${fontFamily}", "Noto Sans Arabic", sans-serif`;
  context.fillText(clip.text ?? "", (clip.x ?? 0.5) * width, (clip.y ?? 0.5) * height, width * (clip.width ?? 0.88));
  context.restore();
}

function paintScene(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: CinemaScene,
  image: CinemaMediaSource | undefined,
  progress: number,
  fontFamily: string,
  alpha = 1,
): void {
  context.save();
  context.globalAlpha = alpha;
  context.fillStyle = scene.background;
  context.fillRect(0, 0, width, height);
  if (image) {
    const sourceWidth = image instanceof HTMLVideoElement ? image.videoWidth : image.width;
    const sourceHeight = image instanceof HTMLVideoElement ? image.videoHeight : image.height;
    if (sourceWidth && sourceHeight) {
      const scale = Math.max(width / sourceWidth, height / sourceHeight) * (scene.effect === "zoom-in" ? 1.08 + progress * 0.12 : 1.04);
      const drawWidth = sourceWidth * scale;
      const drawHeight = sourceHeight * scale;
      const horizontal = scene.effect === "pan-left" ? progress : scene.effect === "pan-right" ? 1 - progress : 0.5;
      context.drawImage(image, (width - drawWidth) * horizontal, (height - drawHeight) * (0.48 + progress * 0.04), drawWidth, drawHeight);
    }
  } else {
    const glow = context.createRadialGradient(width * 0.72, height * 0.23, 0, width * 0.72, height * 0.23, Math.max(width, height) * 0.85);
    glow.addColorStop(0, `${scene.accent}42`);
    glow.addColorStop(1, `${scene.background}00`);
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = `${scene.accent}30`;
    context.lineWidth = Math.max(1, width / 500);
    context.beginPath();
    context.arc(width * 0.76, height * 0.3, Math.min(width, height) * (0.19 + progress * 0.025), 0, Math.PI * 2);
    context.stroke();
  }
  const shade = context.createLinearGradient(0, height * 0.2, 0, height);
  shade.addColorStop(0, "rgba(0,0,0,0.05)");
  shade.addColorStop(0.48, "rgba(0,0,0,0.2)");
  shade.addColorStop(1, "rgba(0,0,0,0.82)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);

  context.direction = "rtl";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.shadowColor = "rgba(0,0,0,0.42)";
  context.shadowBlur = height * 0.018;
  context.shadowOffsetY = height * 0.006;
  context.fillStyle = scene.accent;
  context.font = `600 ${Math.max(14, height * 0.026)}px "${fontFamily}", "Noto Sans Arabic", sans-serif`;
  context.fillText(scene.caption, width / 2, height * 0.68, width * 0.83);
  context.fillStyle = "#fff";
  context.font = `700 ${Math.max(24, height * 0.064)}px "${fontFamily}", "Noto Sans Arabic", sans-serif`;
  context.fillText(scene.headline, width / 2, height * 0.78, width * 0.86);
  context.restore();
}

export function projectVideoDuration(project: CinemaProject): number {
  return timelineDuration(project);
}
