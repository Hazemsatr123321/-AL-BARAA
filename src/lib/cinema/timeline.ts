import type { CinemaClip, CinemaProject, CinemaTrack, CinemaTrackKind } from "./types";

export function createCinemaTrack(kind: CinemaTrackKind, name: string): CinemaTrack {
  return { id: crypto.randomUUID(), kind, name, muted: false, volume: 1 };
}

export function createCinemaClip(trackId: string, start: number, duration: number, options: Partial<CinemaClip> = {}): CinemaClip {
  if (!Number.isFinite(start) || start < 0 || !Number.isFinite(duration) || duration <= 0) {
    throw new Error("يجب أن تكون بداية المقطع و/أو مدته صالحتين.");
  }
  return {
    id: crypto.randomUUID(),
    trackId,
    start,
    duration,
    speed: 1,
    x: 0.1,
    y: 0.1,
    width: 0.8,
    height: 0.8,
    opacity: 1,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    muted: false,
    ...options,
  };
}

export function timelineDuration(project: Pick<CinemaProject, "scenes" | "clips">): number {
  const sceneEnd = project.scenes.reduce((sum, scene) => sum + scene.duration, 0);
  const clipEnd = project.clips.reduce((end, clip) => Math.max(end, clip.start + clip.duration), 0);
  return Math.max(sceneEnd, clipEnd, 0.5);
}

export function moveCinemaClip(clip: CinemaClip, trackId: string, start: number): CinemaClip {
  if (!Number.isFinite(start) || start < 0) throw new Error("موضع المقطع يجب أن يكون صفراً أو أكبر.");
  return { ...clip, trackId, start };
}

export function trimCinemaClip(clip: CinemaClip, trim: { start?: number; duration?: number }): CinemaClip {
  const start = trim.start ?? clip.start;
  const duration = trim.duration ?? clip.duration;
  if (!Number.isFinite(start) || start < 0 || !Number.isFinite(duration) || duration < 0.1) {
    throw new Error("قص المقطع يتطلب بداية صالحة ومدة لا تقل عن 0.1 ثانية.");
  }
  const elapsed = start - clip.start;
  const speed = clip.speed ?? 1;
  return {
    ...clip,
    start,
    duration,
    sourceStart: Math.max(0, (clip.sourceStart ?? 0) + elapsed * speed),
  };
}

export function splitCinemaClip(clip: CinemaClip, at: number): [CinemaClip, CinemaClip] {
  const offset = at - clip.start;
  if (!Number.isFinite(at) || offset < 0.1 || offset > clip.duration - 0.1) {
    throw new Error("نقطة التجزئة يجب أن تقع داخل المقطع وتترك لكل جزء 0.1 ثانية على الأقل.");
  }
  const first = { ...clip, duration: offset, fadeOut: 0 };
  const second = {
    ...clip,
    id: crypto.randomUUID(),
    start: at,
    duration: clip.duration - offset,
    sourceStart: (clip.sourceStart ?? 0) + offset * (clip.speed ?? 1),
    fadeIn: 0,
  };
  return [first, second];
}

export function mergeCinemaClips(first: CinemaClip, second: CinemaClip): CinemaClip {
  const sameAppearance = (["x", "y", "width", "height", "opacity", "volume", "muted", "text", "color", "fontSize"] as const)
    .every((key) => first[key] === second[key]);
  const textContinues = first.assetId === undefined && second.assetId === undefined &&
    first.text === second.text && first.color === second.color && first.fontSize === second.fontSize;
  const sourceContinues = textContinues || (
    first.assetId === second.assetId &&
    Math.abs((first.sourceStart ?? 0) + first.duration * (first.speed ?? 1) - (second.sourceStart ?? 0)) < 0.02
  );
  if (
    first.trackId !== second.trackId ||
    !sameAppearance ||
    (first.fadeOut ?? 0) !== 0 ||
    (second.fadeIn ?? 0) !== 0 ||
    !sourceContinues ||
    Math.abs(first.start + first.duration - second.start) > 0.02 ||
    (first.speed ?? 1) !== (second.speed ?? 1)
  ) {
    throw new Error("لا يمكن دمج المقطعين: يجب أن يكونا متجاورين ومصدرهما وإعداداتهما متوافقة.");
  }
  return { ...first, duration: first.duration + second.duration, fadeOut: second.fadeOut };
}

export function normalizeCinemaProject(project: CinemaProject): CinemaProject {
  const tracks = project.tracks ?? [];
  const clips = project.clips ?? [];
  if (project.audioAssetId && !clips.some((clip) => clip.assetId === project.audioAssetId)) {
    const track = tracks.find((item) => item.kind === "audio") ?? createCinemaTrack("audio", "موسيقى");
    return {
      ...project,
      tracks: tracks.some((item) => item.id === track.id) ? tracks : [...tracks, track],
      clips: [
        ...clips,
        createCinemaClip(track.id, 0, Math.max(0.5, project.scenes.reduce((sum, scene) => sum + scene.duration, 0)), {
          assetId: project.audioAssetId,
          volume: project.audioVolume,
        }),
      ],
    };
  }
  return { ...project, tracks, clips };
}
