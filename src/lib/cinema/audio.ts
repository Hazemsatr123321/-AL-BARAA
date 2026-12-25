import type { CinemaClip, CinemaProject, CinemaTrack } from "./types";

export type TimelineVideoAudioSource = {
  clips: Array<{ clip: CinemaClip; track: CinemaTrack }>;
  element: HTMLVideoElement;
  gain: GainNode;
  source: MediaElementAudioSourceNode;
  objectUrl: string;
  playError?: Error;
};

export async function prepareTimelineVideoAudio(
  project: CinemaProject,
  context: AudioContext,
  destination: AudioNode,
): Promise<TimelineVideoAudioSource[]> {
  const tracks = new Map(project.tracks.map((track) => [track.id, track]));
  const sources: TimelineVideoAudioSource[] = [];
  try {
    const clipsByAsset = new Map<string, Array<{ clip: CinemaClip; track: CinemaTrack }>>();
    for (const clip of project.clips) {
      const track = tracks.get(clip.trackId);
      if (track?.kind !== "video" || track.muted || clip.muted) continue;
      const asset = project.assets.find((item) => item.id === clip.assetId);
      if (!asset || !asset.type.startsWith("video/")) {
        throw new Error("تعذر العثور على أحد ملفات الفيديو المحلية لمسار الصوت.");
      }
      const clips = clipsByAsset.get(asset.id) ?? [];
      clips.push({ clip, track });
      clipsByAsset.set(asset.id, clips);
    }

    for (const [assetId, clips] of clipsByAsset) {
      const asset = project.assets.find((item) => item.id === assetId)!;
      const element = document.createElement("video");
      const objectUrl = URL.createObjectURL(asset.blob);
      element.src = objectUrl;
      element.preload = "metadata";
      element.playsInline = true;
      element.muted = false;
      try {
        await new Promise<void>((resolve, reject) => {
          const timeout = window.setTimeout(() => reject(new Error(`انتهت مهلة تحميل صوت الفيديو "${asset.name}".`)), 15000);
          element.onloadedmetadata = () => {
            window.clearTimeout(timeout);
            resolve();
          };
          element.onerror = () => {
            window.clearTimeout(timeout);
            reject(new Error(`تعذر فك صوت الفيديو "${asset.name}" بهذا المتصفح.`));
          };
          element.load();
        });
        const source = context.createMediaElementSource(element);
        const gain = context.createGain();
        source.connect(gain);
        gain.connect(destination);
        sources.push({ clips, element, gain, source, objectUrl });
      } catch (error) {
        element.pause();
        element.removeAttribute("src");
        element.load();
        URL.revokeObjectURL(objectUrl);
        throw error;
      }
    }
    return sources;
  } catch (error) {
    disposeTimelineVideoAudio(sources);
    throw error;
  }
}

export function syncTimelineVideoAudio(
  sources: TimelineVideoAudioSource[],
  time: number,
  context: AudioContext,
  masterVolume: number,
): Error | undefined {
  for (const item of sources) {
    if (item.playError) return item.playError;
    const active = item.clips.filter(({ clip, track }) =>
      !track.muted && !clip.muted && time >= clip.start && time < clip.start + clip.duration,
    ).at(-1);
    if (!active) {
      const { element, gain } = item;
      if (!element.paused) element.pause();
      gain.gain.setTargetAtTime(0, context.currentTime, 0.015);
      continue;
    }

    const { clip, track } = active;
    const { element, gain } = item;
    const elapsed = time - clip.start;
    const rate = Math.max(0.25, Math.min(4, clip.speed ?? 1));
    const sourceTime = (clip.sourceStart ?? 0) + elapsed * rate;
    const desiredTime = Math.min(Math.max(0, element.duration - 0.04), sourceTime);
    element.playbackRate = rate;
    if (Math.abs(element.currentTime - desiredTime) > 0.3) element.currentTime = desiredTime;

    const fadeIn = clip.fadeIn ? Math.min(1, elapsed / clip.fadeIn) : 1;
    const remaining = clip.start + clip.duration - time;
    const fadeOut = clip.fadeOut ? Math.min(1, remaining / clip.fadeOut) : 1;
    const volume = Math.max(0, Math.min(1, (clip.volume ?? 1) * track.volume * masterVolume * Math.min(fadeIn, fadeOut)));
    gain.gain.setTargetAtTime(volume, context.currentTime, 0.015);
    if (element.paused) {
      element.play().catch((error: unknown) => {
        item.playError = error instanceof Error ? error : new Error("تعذر تشغيل صوت الفيديو المحلي.");
      });
    }
  }
  return sources.find((item) => item.playError)?.playError;
}

export function disposeTimelineVideoAudio(sources: TimelineVideoAudioSource[]): void {
  for (const item of sources) {
    item.element.pause();
    item.source.disconnect();
    item.gain.disconnect();
    item.element.removeAttribute("src");
    item.element.load();
    URL.revokeObjectURL(item.objectUrl);
  }
  sources.length = 0;
}

export async function scheduleTimelineAudio(
  project: CinemaProject,
  context: AudioContext,
  destination: AudioNode,
  timelineDuration: number,
): Promise<AudioBufferSourceNode[]> {
  const trackById = new Map(project.tracks.map((track) => [track.id, track]));
  const buffers = new Map<string, AudioBuffer>();
  const sources: AudioBufferSourceNode[] = [];
  const audioClips = project.clips.filter((clip) => trackById.get(clip.trackId)?.kind === "audio");
  for (const clip of audioClips) {
    const track = trackById.get(clip.trackId)!;
    const asset = project.assets.find((item) => item.id === clip.assetId);
    if (!asset || !asset.type.startsWith("audio/")) throw new Error("تعذر العثور على أحد ملفات الصوت المحلية.");
    if (track.muted || clip.muted || clip.start >= timelineDuration) continue;

    let buffer = buffers.get(asset.id);
    if (!buffer) {
      buffer = await context.decodeAudioData(await asset.blob.arrayBuffer());
      buffers.set(asset.id, buffer);
    }
    const offset = clip.sourceStart ?? 0;
    if (offset >= buffer.duration) continue;
    const rate = Math.max(0.25, Math.min(4, clip.speed ?? 1));
    const sourceDuration = Math.min((clip.duration * rate), buffer.duration - offset);
    const playbackDuration = sourceDuration / rate;
    if (playbackDuration <= 0) continue;

    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const startAt = context.currentTime + Math.max(0, clip.start);
    const clipVolume = Math.max(0, Math.min(1, (clip.volume ?? 1) * track.volume * project.audioVolume));
    const fadeIn = Math.min(playbackDuration, clip.fadeIn ?? 0);
    const fadeOut = Math.min(playbackDuration, clip.fadeOut ?? 0);
    gain.gain.setValueAtTime(fadeIn ? 0 : clipVolume, startAt);
    if (fadeIn) gain.gain.linearRampToValueAtTime(clipVolume, startAt + fadeIn);
    if (fadeOut) {
      const fadeOutAt = startAt + Math.max(fadeIn, playbackDuration - fadeOut);
      gain.gain.setValueAtTime(clipVolume, fadeOutAt);
      gain.gain.linearRampToValueAtTime(0, startAt + playbackDuration);
    }
    source.connect(gain);
    gain.connect(destination);
    source.start(startAt, offset, sourceDuration);
    sources.push(source);
  }
  return sources;
}
