"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import CinemaTimeline from "@/components/cinema/CinemaTimeline";
import {
  deleteCinemaProject,
  deleteCinemaTemplate,
  downloadBlob,
  exportProjectFile,
  exportTemplateFile,
  importProjectFile,
  importTemplateFile,
  listCinemaProjects,
  listCinemaTemplates,
  saveCinemaProject,
  saveCinemaTemplate,
} from "@/lib/cinema/storage";
import { composeCinemaTemplate } from "@/lib/cinema/composition";
import { disposeTimelineVideoAudio, prepareTimelineVideoAudio, scheduleTimelineAudio, syncTimelineVideoAudio, type TimelineVideoAudioSource } from "@/lib/cinema/audio";
import { disposeCinemaMedia, drawCinemaFrame, loadCinemaMedia, projectVideoDuration, stopCinemaVideos, type CinemaMediaSource } from "@/lib/cinema/renderer";
import { CINEMA_TEMPLATES } from "@/lib/cinema/templates";
import { createCinemaClip, createCinemaTrack, mergeCinemaClips, moveCinemaClip, normalizeCinemaProject, splitCinemaClip, trimCinemaClip } from "@/lib/cinema/timeline";
import type { CinemaAsset, CinemaClip, CinemaProject, CinemaRatio, CinemaScene, CinemaTemplate, CinemaTrackKind } from "@/lib/cinema/types";
import { parsePublicWebsiteUrl } from "@/lib/cinema/website-url";
import { extractCinemaWebsiteContent, fetchPublicWebsiteHtml, fetchPublicWebsiteImage, type CinemaWebsiteAnalysis } from "@/lib/cinema/website-analysis";

type CinemaResolution = "720p" | "1080p" | "1440p" | "4K";
const RESOLUTION_SIZE: Record<CinemaRatio, Record<CinemaResolution, [number, number]>> = {
  "16:9": { "720p": [1280, 720], "1080p": [1920, 1080], "1440p": [2560, 1440], "4K": [3840, 2160] },
  "9:16": { "720p": [720, 1280], "1080p": [1080, 1920], "1440p": [1440, 2560], "4K": [2160, 3840] },
  "1:1": { "720p": [720, 720], "1080p": [1080, 1080], "1440p": [1440, 1440], "4K": [2160, 2160] },
  "4:5": { "720p": [648, 810], "1080p": [864, 1080], "1440p": [1152, 1440], "4K": [1728, 2160] },
};
const RESOLUTIONS: CinemaResolution[] = ["720p", "1080p", "1440p", "4K"];
const FRAME_RATES = [24, 25, 30, 60] as const;

function makeId(): string {
  return crypto.randomUUID();
}

function sceneFromTemplate(scene: CinemaTemplate["scenes"][number]): CinemaScene {
  return { ...scene, id: makeId() };
}

function makeProject(template: CinemaTemplate, name: string): CinemaProject {
  return {
    version: 1,
    id: makeId(),
    name,
    ratio: template.ratio,
    scenes: template.scenes.map(sceneFromTemplate),
    assets: [],
    tracks: [],
    clips: [],
    audioVolume: 0.75,
    updatedAt: Date.now(),
  };
}

function saveDownload(blob: Blob, name: string): void {
  downloadBlob(blob, name.replace(/[\\/:*?"<>|]/g, "-"));
}

function videoMimeType(file: File): string {
  if (file.type.startsWith("video/")) return file.type;
  if (/\.mov$/i.test(file.name)) return "video/quicktime";
  if (/\.webm$/i.test(file.name)) return "video/webm";
  if (/\.mp4$/i.test(file.name)) return "video/mp4";
  throw new Error("اختر فيديو MP4 أو WebM أو MOV يدعمه المتصفح.");
}

async function readVideoDuration(file: File, mime: string): Promise<number> {
  const video = document.createElement("video");
  const support = video.canPlayType(mime);
  if (!support) throw new Error(`هذا المتصفح لا يستطيع فك صيغة الفيديو ${mime}.`);
  const source = URL.createObjectURL(file);
  video.preload = "metadata";
  video.muted = true;
  video.src = source;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("استغرق فحص الفيديو المحلي أكثر من المتوقع.")), 15000);
      video.onloadedmetadata = () => { window.clearTimeout(timeout); resolve(); };
      video.onerror = () => { window.clearTimeout(timeout); reject(new Error(`تعذر فتح الفيديو "${file.name}".`)); };
      video.load();
    });
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error("مدة ملف الفيديو غير صالحة.");
    return video.duration;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(source);
  }
}

async function readAudioDuration(file: File): Promise<number> {
  if (typeof AudioContext === "undefined") throw new Error("فك الصوت المحلي غير مدعوم في هذا المتصفح.");
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await file.arrayBuffer());
    if (!Number.isFinite(buffer.duration) || buffer.duration <= 0) throw new Error("مدة ملف الصوت غير صالحة.");
    return buffer.duration;
  } catch {
    throw new Error(`تعذر فك ملف الصوت "${file.name}" بهذا المتصفح.`);
  } finally {
    await context.close();
  }
}

export default function CinemaStudio({ locale }: { locale: string }) {
  const [projects, setProjects] = useState<CinemaProject[]>([]);
  const [templates, setTemplates] = useState<CinemaTemplate[]>(CINEMA_TEMPLATES);
  const [project, setProject] = useState<CinemaProject | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [activeSceneId, setActiveSceneId] = useState("");
  const [mediaSources, setMediaSources] = useState<Map<string, CinemaMediaSource>>(new Map());
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedClipId, setSelectedClipId] = useState("");
  const [resolution, setResolution] = useState<CinemaResolution>("720p");
  const [frameRate, setFrameRate] = useState<number>(30);
  const [bitrate, setBitrate] = useState(4_000_000);
  const [exportFormat, setExportFormat] = useState<"webm" | "mp4">("webm");
  const [availableFormats, setAvailableFormats] = useState<Array<"webm" | "mp4">>(["webm"]);
  const [availableResolutions, setAvailableResolutions] = useState<CinemaResolution[]>(["720p"]);
  const [availableFrameRates, setAvailableFrameRates] = useState<number[]>([24, 25, 30]);
  const [lowPerformance, setLowPerformance] = useState(false);
  const [historyState, setHistoryState] = useState({ canUndo: false, canRedo: false });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [checkedWebsite, setCheckedWebsite] = useState("");
  const [websiteAnalysis, setWebsiteAnalysis] = useState<CinemaWebsiteAnalysis | null>(null);
  const [websiteImagesSelected, setWebsiteImagesSelected] = useState<string[]>([]);
  const [websiteProductsSelected, setWebsiteProductsSelected] = useState<string[]>([]);
  const [websiteServicesSelected, setWebsiteServicesSelected] = useState<string[]>([]);
  const [websiteLogoSelected, setWebsiteLogoSelected] = useState(true);
  const [websiteLoading, setWebsiteLoading] = useState(false);
  const [websiteProjectLoading, setWebsiteProjectLoading] = useState(false);
  const [fontPreview, setFontPreview] = useState("");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cancelExport = useRef(false);
  const projectRef = useRef<CinemaProject | null>(null);
  const playheadRef = useRef(0);
  const playingRef = useRef(false);
  const historyRef = useRef({ undo: [] as CinemaProject[], redo: [] as CinemaProject[] });
  const previewAudioRef = useRef<{ context: AudioContext; sources: AudioBufferSourceNode[]; videoSources: TimelineVideoAudioSource[]; offset: number } | null>(null);
  projectRef.current = project;
  playheadRef.current = playhead;
  playingRef.current = playing;
  const currentScene = project?.scenes.find((scene) => scene.id === activeSceneId) ?? project?.scenes[0];
  const duration = project ? projectVideoDuration(project) : 0;
  const mediaAssetKey = project?.assets.map((asset) => asset.id).join("|") ?? "";

  useEffect(() => {
    if (typeof MediaRecorder === "undefined") return;
    const formats: Array<"webm" | "mp4"> = [];
    if (["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].some((mime) => MediaRecorder.isTypeSupported(mime))) formats.push("webm");
    if (["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.42E01E", "video/mp4"].some((mime) => MediaRecorder.isTypeSupported(mime))) formats.push("mp4");
    setAvailableFormats(formats);
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
    const candidates: CinemaResolution[] = ["720p", "1080p"];
    if (memory !== undefined && memory >= 8) candidates.push("1440p");
    if (memory !== undefined && memory >= 12) candidates.push("4K");
    const usable = candidates.filter((candidate) => {
      const [width, height] = RESOLUTION_SIZE["16:9"][candidate];
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      const supported = !!context && canvas.width === width && canvas.height === height;
      canvas.width = 0;
      canvas.height = 0;
      return supported;
    });
    setAvailableResolutions(usable.length ? usable : ["720p"]);

    const canvas = document.createElement("canvas");
    const track = canvas.captureStream(60).getVideoTracks()[0];
    const maxRate = track?.getSettings().frameRate ?? 30;
    track?.stop();
    setAvailableFrameRates(FRAME_RATES.filter((rate) => rate <= maxRate));
  }, []);

  useEffect(() => {
    if (!project?.exportSettings) return;
    if (availableResolutions.includes(project.exportSettings.resolution)) setResolution(project.exportSettings.resolution);
    if (availableFrameRates.includes(project.exportSettings.frameRate)) setFrameRate(project.exportSettings.frameRate);
    setBitrate(project.exportSettings.bitrate);
    if (availableFormats.includes(project.exportSettings.format)) setExportFormat(project.exportSettings.format);
  }, [project?.id, availableResolutions, availableFrameRates, availableFormats]);
  const currentImage = useMemo(
    () => project?.assets.find((asset) => asset.id === currentScene?.assetId && asset.type.startsWith("image/")),
    [project, currentScene],
  );

  useEffect(() => {
    let live = true;
    Promise.all([listCinemaProjects(), listCinemaTemplates()])
      .then(([savedProjects, savedTemplates]) => {
        if (!live) return;
        setProjects(savedProjects.map(normalizeCinemaProject).sort((a, b) => b.updatedAt - a.updatedAt));
        setTemplates([...CINEMA_TEMPLATES, ...savedTemplates]);
      })
      .catch((error: unknown) => {
        if (live) setMessage(error instanceof Error ? error.message : "تعذر تحميل البيانات المحلية.");
      });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (!project || !project.assets.length) {
      setMediaSources(new Map());
      return;
    }
    let cancelled = false;
    let loaded = new Map<string, CinemaMediaSource>();
    setMediaSources(new Map());
    loadCinemaMedia(project.assets)
      .then((media) => {
        loaded = media;
        if (cancelled) disposeCinemaMedia(media);
        else setMediaSources(media);
      })
      .catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "تعذر تحميل الوسائط المحلية.");
      });
    return () => {
      cancelled = true;
      if (loaded.size) disposeCinemaMedia(loaded);
    };
  }, [project?.id, mediaAssetKey]);

  useEffect(() => {
    if (!project) return;
    const timer = window.setTimeout(() => {
      const updated = { ...project, updatedAt: Date.now() };
      saveCinemaProject(updated)
        .then(() => setProjects((items) => [updated, ...items.filter((item) => item.id !== updated.id)]))
        .catch((error: unknown) => setMessage(error instanceof Error ? error.message : "تعذر حفظ المشروع محلياً."));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [project]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !project || busy) return;
    const [width, height] = RESOLUTION_SIZE[project.ratio]["720p"];
    canvas.width = width;
    canvas.height = height;
    let frame = 0;
    let previousTime = performance.now();
    let lastStateUpdate = previousTime;
    let lastRenderedFrame = previousTime;
    const paint = (now: number) => {
      const current = projectRef.current;
      if (!current) return;
      if (playingRef.current) {
        const next = Math.min(projectVideoDuration(current), playheadRef.current + Math.min(0.1, (now - previousTime) / 1000));
        playheadRef.current = next;
        const previewAudio = previewAudioRef.current;
        if (previewAudio) {
          const audioError = syncTimelineVideoAudio(previewAudio.videoSources, next - previewAudio.offset, previewAudio.context, current.audioVolume);
          if (audioError) {
            setMessage(audioError.message);
            playingRef.current = false;
            setPlaying(false);
            stopPreviewAudio();
          }
        }
        if (now - lastStateUpdate >= 100 || next >= projectVideoDuration(current)) {
          setPlayhead(next);
          lastStateUpdate = now;
        }
        if (next >= projectVideoDuration(current)) {
          playingRef.current = false;
          setPlaying(false);
          stopPreviewAudio();
        }
      }
      previousTime = now;
      const context = canvas.getContext("2d");
      if (!context) return;
      if (!lowPerformance || now - lastRenderedFrame >= 100) {
        drawCinemaFrame(context, current, mediaSources, playheadRef.current, current.fontFamily ?? "sans-serif", playingRef.current);
        lastRenderedFrame = now;
      }
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [project?.id, project?.ratio, currentScene?.id, mediaSources, busy, lowPerformance]);

  useEffect(() => {
    if (!project) return;
    const fontAssets = project.assets.filter((asset) => asset.type.startsWith("font/") || /\.(woff2?|ttf|otf)$/i.test(asset.name));
    let cancelled = false;
    fontAssets.forEach((asset) => {
      const family = asset.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50) || `Cinema-${asset.id.slice(0, 8)}`;
      asset.blob.arrayBuffer().then((data) => {
        if (cancelled) return;
        return new FontFace(family, data).load().then((loaded) => { if (!cancelled) document.fonts.add(loaded); });
      }).catch((error: unknown) => {
        if (!cancelled) setMessage(error instanceof Error ? `تعذر تحميل الخط ${asset.name}: ${error.message}` : `تعذر تحميل الخط ${asset.name}.`);
      });
    });
    return () => { cancelled = true; };
  }, [project?.id, project?.assets.length]);

  const updateProject = useCallback((update: (current: CinemaProject) => CinemaProject) => {
    const current = projectRef.current;
    if (!current) return;
    const updated = update(current);
    if (updated === current) return;
    historyRef.current.undo.push(current);
    if (historyRef.current.undo.length > 50) historyRef.current.undo.shift();
    historyRef.current.redo = [];
    projectRef.current = updated;
    setProject(updated);
    setHistoryState({ canUndo: true, canRedo: false });
  }, []);

  function replaceProject(next: CinemaProject | null): void {
    stopPreviewAudio();
    projectRef.current = next;
    historyRef.current = { undo: [], redo: [] };
    setHistoryState({ canUndo: false, canRedo: false });
    setProject(next);
    setPlayhead(0);
    playheadRef.current = 0;
    setPlaying(false);
    playingRef.current = false;
    setSelectedClipId("");
  }

  function undoProject(): void {
    const previous = historyRef.current.undo.pop();
    const current = projectRef.current;
    if (!previous || !current) return;
    historyRef.current.redo.push(current);
    projectRef.current = previous;
    setProject(previous);
    setHistoryState({ canUndo: historyRef.current.undo.length > 0, canRedo: true });
  }

  function redoProject(): void {
    const next = historyRef.current.redo.pop();
    const current = projectRef.current;
    if (!next || !current) return;
    historyRef.current.undo.push(current);
    projectRef.current = next;
    setProject(next);
    setHistoryState({ canUndo: true, canRedo: historyRef.current.redo.length > 0 });
  }

  function startProject(template: CinemaTemplate): void {
    const next = makeProject(template, template.name);
    setEditingTemplateId(template.category === "قوالبي الشخصية" ? template.id : null);
    replaceProject(next);
    setActiveSceneId(next.scenes[0]?.id ?? "");
    setMessage("يُحفظ المشروع تلقائياً على هذا الجهاز.");
  }

  function createBlankTemplate(): void {
    const blank: CinemaTemplate = {
      version: 1,
      id: "blank-template",
      name: "قالب من الصفر",
      category: "قوالبي",
      description: "ابدأ بمشهد واحد وعدّل النصوص والألوان والحركة.",
      ratio: "16:9",
      scenes: [{ duration: 4, headline: "اكتب عنوانك", caption: "أضف وصفاً قصيراً", background: "#191919", accent: "#ea580c", effect: "zoom-in" }],
    };
    startProject(blank);
  }

  async function addAsset(file: File, kind: Exclude<CinemaTrackKind, "text"> | "font", attachToScene = false): Promise<void> {
    if (!project) return;
    if ((kind === "image" || kind === "logo") && !file.type.startsWith("image/")) throw new Error("اختر ملف صورة مدعوماً.");
    if (kind === "audio" && !file.type.startsWith("audio/")) throw new Error("اختر ملفاً صوتياً مدعوماً.");
    if (kind === "video") videoMimeType(file);
    if (kind === "font" && !/\.(woff2?|ttf|otf)$/i.test(file.name)) throw new Error("الخطوط المدعومة: WOFF وWOFF2 وTTF وOTF.");
    const mime = kind === "video" ? videoMimeType(file) : file.type || (kind === "font" ? "font/local" : `${kind}/local`);
    const mediaDuration = kind === "video" ? await readVideoDuration(file, mime) : kind === "audio" ? await readAudioDuration(file) : 5;
    const asset: CinemaAsset = { id: makeId(), name: file.name, type: mime, blob: file };
    let addedClipId = "";
    updateProject((current) => ({
      ...current,
      assets: [...current.assets, asset],
      ...(kind === "image" && attachToScene && currentScene ? {
        scenes: current.scenes.map((scene) => scene.id === currentScene.id ? { ...scene, assetId: asset.id } : scene),
      } : {}),
      ...(kind === "font" ? { fontFamily: file.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50) || `Cinema-${asset.id.slice(0, 8)}` } : {}),
      ...(kind !== "font" && !(kind === "image" && attachToScene) ? (() => {
        const track = createCinemaTrack(kind, `${kind === "video" ? "فيديو" : kind === "image" ? "صورة" : kind === "logo" ? "شعار" : "صوت"} ${current.tracks.filter((item) => item.kind === kind).length + 1}`);
        const clip = createCinemaClip(track.id, kind === "audio" ? 0 : playheadRef.current, mediaDuration, {
          assetId: asset.id,
          sourceDuration: mediaDuration,
          ...(kind === "logo" ? { x: 0.68, y: 0.08, width: 0.24, height: 0.24 } : {}),
          ...(kind === "video" ? { x: 0.2, y: 0.15, width: 0.6, height: 0.6 } : {}),
        });
        addedClipId = clip.id;
        return { tracks: [...current.tracks, track], clips: [...current.clips, clip] };
      })() : {}),
    }));
    if (addedClipId) setSelectedClipId(addedClipId);
    setMessage(`أُضيف "${file.name}" إلى المشروع المحلي.`);
  }

  async function captureWebsite(): Promise<void> {
    if (!project) return;
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error("التقاط الشاشة غير متاح. ارفع صورة للشاشة كبديل.");
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "browser" }, audio: false });
    try {
      const video = document.createElement("video");
      video.srcObject = stream;
      video.muted = true;
      await video.play();
      await new Promise<void>((resolve) => window.setTimeout(resolve, 300));
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || !canvas.width || !canvas.height) throw new Error("لم تصل صورة من الشاشة المشتركة. اختر تبويب الموقع ثم أعد المحاولة.");
      context.drawImage(video, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error("تعذر حفظ لقطة الشاشة.")), "image/png");
      });
      const file = new File([blob], "website-capture.png", { type: "image/png" });
      await addAsset(file, "image");
      setMessage("أُضيفت لقطة الشاشة كمشهد محلي. كرر الالتقاط لكل صفحة تريد عرضها.");
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }
  }

  async function exportVideo(): Promise<void> {
    if (!project || !project.scenes.length) return;
    const canvas = canvasRef.current;
    if (!canvas) throw new Error("لوحة المعاينة غير جاهزة.");
    if (typeof MediaRecorder === "undefined") throw new Error("تصدير WebM غير متاح في هذا المتصفح.");
    const mimeType = exportFormat === "mp4"
      ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1.42E01E", "video/mp4"].find((type) => MediaRecorder.isTypeSupported(type))
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType || !canvas.captureStream) throw new Error(`تصدير ${exportFormat.toUpperCase()} غير مدعوم في هذا المتصفح.`);

    const targetProject: CinemaProject = {
      ...project,
      exportSettings: { resolution, frameRate, bitrate, format: exportFormat },
    };
    updateProject(() => targetProject);
    const targetDuration = projectVideoDuration(targetProject);
    setBusy(true);
    setExportProgress(0);
    cancelExport.current = false;
    let audioContext: AudioContext | undefined;
    let audioSources: AudioBufferSourceNode[] = [];
    let videoAudioSources: TimelineVideoAudioSource[] = [];
    let recorder: MediaRecorder | undefined;
    let outputStream: MediaStream | undefined;
    try {
      if (!availableResolutions.includes(resolution)) throw new Error("الدقة المختارة غير متاحة وفق فحص إمكانيات هذا الجهاز.");
      if (!availableFrameRates.includes(frameRate)) throw new Error("معدل الإطارات المختار غير متاح في هذا المتصفح.");
      const [width, height] = RESOLUTION_SIZE[targetProject.ratio][resolution];
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("تعذر بدء لوحة التصدير.");
      outputStream = canvas.captureStream(0);
      let videoTrack = outputStream.getVideoTracks()[0] as (MediaStreamTrack & { requestFrame?: () => void }) | undefined;
      if (!videoTrack?.requestFrame) {
        outputStream.getTracks().forEach((track) => track.stop());
        outputStream = canvas.captureStream(frameRate);
        videoTrack = outputStream.getVideoTracks()[0] as MediaStreamTrack & { requestFrame?: () => void };
      }
      if (targetProject.fontFamily) await document.fonts.load(`16px "${targetProject.fontFamily}"`);
      if (typeof AudioContext !== "undefined" && targetProject.clips.some((clip) => {
        const kind = targetProject.tracks.find((track) => track.id === clip.trackId)?.kind;
        return (kind === "audio" || kind === "video") && !clip.muted;
      })) {
        audioContext = new AudioContext();
        const audioOutput = audioContext.createMediaStreamDestination();
        await audioContext.resume();
        audioSources = await scheduleTimelineAudio(targetProject, audioContext, audioOutput, targetDuration);
        videoAudioSources = await prepareTimelineVideoAudio(targetProject, audioContext, audioOutput);
        audioOutput.stream.getAudioTracks().forEach((track) => outputStream!.addTrack(track));
      }

      const chunks: BlobPart[] = [];
      const activeRecorder = new MediaRecorder(outputStream!, { mimeType, videoBitsPerSecond: bitrate });
      recorder = activeRecorder;
      const completed = new Promise<Blob>((resolve, reject) => {
        activeRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        activeRecorder.onerror = () => reject(new Error("تعذر تسجيل الفيديو في هذا المتصفح."));
        activeRecorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      activeRecorder.start(1000);
      const startedAt = performance.now();
      let lastReportedProgress = 0;
      let renderedTime = 0;
      while (renderedTime < targetDuration && !cancelExport.current) {
        const elapsed = (performance.now() - startedAt) / 1000;
        const frameTime = Math.min(targetDuration, Math.max(renderedTime, elapsed));
        if (audioContext) {
          const audioError = syncTimelineVideoAudio(videoAudioSources, frameTime, audioContext, targetProject.audioVolume);
          if (audioError) throw audioError;
        }
        drawCinemaFrame(context, targetProject, mediaSources, frameTime, targetProject.fontFamily ?? "sans-serif", true);
        videoTrack.requestFrame?.();
        const progress = Math.min(99, Math.round((frameTime / targetDuration) * 100));
        if (progress !== lastReportedProgress) {
          lastReportedProgress = progress;
          setExportProgress(progress);
          const remainingSeconds = frameTime > 0 ? Math.max(0, (performance.now() - startedAt) / 1000 * (targetDuration - frameTime) / frameTime) : targetDuration;
          setMessage(`تصدير ${progress}% · متبقٍ نحو ${Math.ceil(remainingSeconds)} ثانية`);
        }
        renderedTime = frameTime;
        await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(1, Math.round(1000 / frameRate))));
      }
      drawCinemaFrame(context, targetProject, mediaSources, targetDuration, targetProject.fontFamily ?? "sans-serif", false);
      videoTrack.requestFrame?.();
      if (activeRecorder.state !== "inactive") activeRecorder.stop();
      const output = await completed;
      if (cancelExport.current) setMessage("أُلغي التصدير بأمان؛ بقي المشروع محفوظاً محلياً.");
      else {
        if (!output.size) throw new Error("أنشأ المسجل ملفاً فارغاً؛ بقي المشروع محفوظاً محلياً.");
        saveDownload(output, `${targetProject.name}.${exportFormat}`);
        setMessage(`اكتمل تصدير ${output.type} (${Math.round(output.size / 1024)} KB) · ${width}×${height} · ${frameRate} FPS`);
      }
      setExportProgress(100);
    } catch (error) {
      if (recorder && recorder.state !== "inactive") {
        const stopped = new Promise<void>((resolve) => { recorder!.onstop = () => resolve(); });
        recorder.stop();
        await stopped;
      }
      if (cancelExport.current) setMessage("أُلغي التصدير؛ بقي المشروع محفوظاً محلياً.");
      else throw error;
    } finally {
      audioSources.forEach((source) => {
        try { source.stop(); } catch { /* Source may already have ended. */ }
      });
      disposeTimelineVideoAudio(videoAudioSources);
      await audioContext?.close();
      stopCinemaVideos(mediaSources);
      outputStream?.getTracks().forEach((track) => track.stop());
      const [previewWidth, previewHeight] = RESOLUTION_SIZE[targetProject.ratio]["720p"];
      canvas.width = previewWidth;
      canvas.height = previewHeight;
      const context = canvas.getContext("2d");
      if (context) drawCinemaFrame(context, targetProject, mediaSources, playheadRef.current, targetProject.fontFamily ?? "sans-serif", false);
      setBusy(false);
    }
  }

  async function importProject(file?: File): Promise<void> {
    if (!file) return;
    const imported = await importProjectFile(file);
    await saveCinemaProject(imported);
    replaceProject(imported);
    setActiveSceneId(imported.scenes[0]?.id ?? "");
    setProjects((items) => [imported, ...items]);
    setMessage("تم استيراد نسخة المشروع محلياً.");
  }

  async function importTemplate(file?: File): Promise<void> {
    if (!file) return;
    const imported = await importTemplateFile(file);
    await saveCinemaTemplate(imported);
    setTemplates((items) => [...items, imported]);
    setMessage(`تم استيراد القالب "${imported.name}" والتحقق من بنيته.`);
  }

  async function saveAsTemplate(): Promise<void> {
    if (!project) return;
    const name = window.prompt("اسم القالب الشخصي", project.name);
    if (name === null) return;
    const template: CinemaTemplate = {
      version: 1,
      id: editingTemplateId ?? makeId(),
      name: name.trim() || project.name,
      category: "قوالبي الشخصية",
      description: "قالب محلي أنشأته من مشروعك.",
      ratio: project.ratio,
      scenes: project.scenes.map(({ duration, headline, caption, background, accent, effect, transition, transitionDuration }) => ({
        duration, headline, caption, background, accent, effect,
        ...(transition ? { transition } : {}),
        ...(transitionDuration !== undefined ? { transitionDuration } : {}),
      })),
    };
    await saveCinemaTemplate(template);
    setTemplates((items) => [...items.filter((item) => item.id !== template.id), template]);
    setMessage(editingTemplateId ? "حُدّث القالب الشخصي على هذا الجهاز." : "حُفظ القالب الشخصي على هذا الجهاز.");
  }

  async function handleWebsiteCheck(): Promise<void> {
    if (!websiteUrl.trim()) throw new Error("أدخل رابطاً كاملاً مثل https://example.com");
    const url = parsePublicWebsiteUrl(websiteUrl);
    setWebsiteLoading(true);
    setWebsiteAnalysis(null);
    setCheckedWebsite(url.toString());
    setMessage("1 من 3 · يتحقق من الرابط وأمنه.");
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 30));
      setMessage("2 من 3 · يجلب الصفحة العامة ويحمي المشروع من إعادة التحميل.");
      const html = await fetchPublicWebsiteHtml(url.href);
      setMessage("3 من 3 · يستخرج الهوية والصور والمنتجات والخدمات.");
      const analysis = extractCinemaWebsiteContent(html, url.href);
      setWebsiteAnalysis(analysis);
      setWebsiteImagesSelected(analysis.images.slice(0, 5).map((item) => item.url));
      setWebsiteProductsSelected(analysis.products.map((item) => item.id));
      setWebsiteServicesSelected(analysis.services.slice(0, 6));
      setWebsiteLogoSelected(!!analysis.logo);
      setMessage(`اكتمل التحليل المحلي: ${analysis.images.length} صور، ${analysis.products.length} منتجات، ${analysis.services.length} خدمات/عناوين.`);
    } catch (error) {
      const detail = error instanceof TypeError
        ? "منع الموقع القراءة عبر CORS أو تعذر الاتصال"
        : error instanceof Error ? error.message : "تعذر قراءة صفحة الموقع";
      setMessage(`${detail}. استخدم لقطة الصفحة المفتوحة أو ارفع الصور التي تملك حق استخدامها؛ لا تُرسل الملفات إلى خادم.`);
    } finally {
      setWebsiteLoading(false);
    }
  }

  async function createWebsiteProject(): Promise<void> {
    if (!websiteAnalysis) return;
    const selectedProducts = websiteAnalysis.products.filter((item) => websiteProductsSelected.includes(item.id));
    const selectedServices = websiteAnalysis.services.filter((item) => websiteServicesSelected.includes(item));
    const imageUrls = new Set(websiteImagesSelected);
    selectedProducts.forEach((item) => { if (item.image) imageUrls.add(item.image); });
    if (websiteLogoSelected && websiteAnalysis.logo) imageUrls.add(websiteAnalysis.logo);

    setWebsiteProjectLoading(true);
    const assets: CinemaAsset[] = [];
    const assetByUrl = new Map<string, CinemaAsset>();
    const failedImages: string[] = [];
    try {
      for (const [index, imageUrl] of [...imageUrls].entries()) {
        try {
          const blob = await fetchPublicWebsiteImage(imageUrl);
          const pathname = new URL(imageUrl).pathname;
          const suffix = /\.([a-z0-9]{2,5})$/i.exec(pathname)?.[1]?.toLowerCase() ?? "image";
          const asset: CinemaAsset = {
            id: makeId(),
            name: `website-image-${index + 1}.${suffix}`,
            type: blob.type || "image/jpeg",
            blob,
          };
          assets.push(asset);
          assetByUrl.set(imageUrl, asset);
        } catch {
          failedImages.push(imageUrl);
        }
      }

      const accent = websiteAnalysis.colors[0] ?? "#ea580c";
      const drafts: Array<{ headline: string; caption: string; imageUrl?: string }> = [{
        headline: websiteAnalysis.title,
        caption: websiteAnalysis.description || websiteAnalysis.url,
      }];
      selectedProducts.forEach((item) => drafts.push({
        headline: item.name,
        caption: [item.price, item.description].filter(Boolean).join(" · "),
        ...(item.image ? { imageUrl: item.image } : {}),
      }));
      const productImageUrls = new Set(selectedProducts.map((item) => item.image).filter(Boolean));
      websiteImagesSelected
        .filter((imageUrl) => imageUrl !== websiteAnalysis.logo && !productImageUrls.has(imageUrl))
        .forEach((imageUrl) => {
          const image = websiteAnalysis.images.find((item) => item.url === imageUrl);
          drafts.push({
            headline: image?.alt || websiteAnalysis.title,
            caption: "صورة اخترتها من الموقع",
            imageUrl,
          });
        });
      selectedServices.forEach((service, index) => drafts.push({
        headline: service,
        caption: websiteAnalysis.description || `خدمة من ${websiteAnalysis.title}`,
      }));
      drafts.push({
        headline: "زوروا موقعنا",
        caption: new URL(websiteAnalysis.url).host,
      });

      const template: CinemaTemplate = {
        version: 1,
        id: makeId(),
        name: `${websiteAnalysis.title} — إعلان الموقع`,
        category: "WEBSITE TO VIDEO",
        description: "مشاهد محلية مولّدة من المحتوى العام الذي اخترته.",
        ratio: "16:9",
        scenes: drafts.map((draft) => ({
          duration: 3,
          headline: draft.headline,
          caption: draft.caption,
          background: "#111318",
          accent,
          effect: "zoom-in",
          transition: "crossfade",
          transitionDuration: 0.6,
        })),
      };
      const name = window.prompt("اسم المشروع", template.name);
      if (name === null) return;
      const next = makeProject(template, name.trim() || template.name);
      next.assets = assets;
      next.scenes = next.scenes.map((scene, index) => {
        const asset = drafts[index].imageUrl ? assetByUrl.get(drafts[index].imageUrl!) : undefined;
        return asset ? { ...scene, assetId: asset.id } : scene;
      });
      if (websiteLogoSelected && websiteAnalysis.logo) {
        const logo = assetByUrl.get(websiteAnalysis.logo);
        if (logo) {
          const track = createCinemaTrack("logo", "شعار الموقع");
          const clip = createCinemaClip(track.id, 0, next.scenes[0].duration, {
            assetId: logo.id,
            x: 0.38,
            y: 0.08,
            width: 0.24,
            height: 0.2,
          });
          next.tracks = [...next.tracks, track];
          next.clips = [...next.clips, clip];
        }
      }
      setEditingTemplateId(null);
      replaceProject(next);
      setActiveSceneId(next.scenes[0]?.id ?? "");
      setMessage(failedImages.length
        ? `أُنشئ المشروع محلياً. تعذر جلب ${failedImages.length} صورة بسبب CORS؛ يمكنك التقاطها من الموقع أو رفعها يدوياً.`
        : "أُنشئ المشروع من المحتوى المختار وحُفظ محلياً؛ لم تُرسل الملفات إلى خادم.");
    } finally {
      setWebsiteProjectLoading(false);
    }
  }

  function addScene(): void {
    if (!project) return;
    const scene: CinemaScene = { id: makeId(), duration: 3, headline: "عنوان المشهد الجديد", caption: "أضف وصفاً", background: "#171717", accent: "#ea580c", effect: "zoom-in" };
    updateProject((current) => ({ ...current, scenes: [...current.scenes, scene] }));
    setActiveSceneId(scene.id);
  }

  function moveScene(index: number, offset: -1 | 1): void {
    if (!project) return;
    const target = index + offset;
    if (target < 0 || target >= project.scenes.length) return;
    updateProject((current) => {
      const scenes = [...current.scenes];
      [scenes[index], scenes[target]] = [scenes[target], scenes[index]];
      return { ...current, scenes };
    });
  }

  function updateScene(sceneId: string, patch: Partial<CinemaScene>): void {
    updateProject((current) => ({ ...current, scenes: current.scenes.map((scene) => scene.id === sceneId ? { ...scene, ...patch } : scene) }));
  }

  function addTextClip(): void {
    const current = projectRef.current;
    if (!current) return;
    const track = createCinemaTrack("text", `نص ${current.tracks.filter((item) => item.kind === "text").length + 1}`);
    const clip = createCinemaClip(track.id, playheadRef.current, 3, {
      text: "اكتب النص هنا",
      color: "#ffffff",
      fontSize: 0.06,
      x: 0.5,
      y: 0.5,
      width: 0.9,
      height: 0.12,
    });
    updateProject((value) => ({ ...value, tracks: [...value.tracks, track], clips: [...value.clips, clip] }));
    setSelectedClipId(clip.id);
  }

  function updateClip(clipId: string, patch: Partial<CinemaClip>): void {
    updateProject((current) => {
      const clip = current.clips.find((item) => item.id === clipId);
      if (!clip) return current;
      const updated = { ...clip, ...patch };
      if (patch.speed !== undefined && clip.sourceDuration !== undefined) {
        updated.duration = Math.max(0.1, (clip.sourceDuration - (clip.sourceStart ?? 0)) / updated.speed!);
      }
      return { ...current, clips: current.clips.map((item) => item.id === clipId ? updated : item) };
    });
  }

  function trimClip(clipId: string, trim: { start?: number; duration?: number }): void {
    updateProject((current) => ({
      ...current,
      clips: current.clips.map((clip) => clip.id === clipId ? trimCinemaClip(clip, trim) : clip),
    }));
  }

  function moveClip(clipId: string, trackId: string, start: number): void {
    updateProject((current) => {
      const clip = current.clips.find((item) => item.id === clipId);
      const targetTrack = current.tracks.find((item) => item.id === trackId);
      if (!clip || !targetTrack) return current;
      const asset = current.assets.find((item) => item.id === clip.assetId);
      const compatible = targetTrack.kind === "text"
        ? typeof clip.text === "string"
        : targetTrack.kind === "audio"
          ? asset?.type.startsWith("audio/")
          : targetTrack.kind === "video"
            ? asset?.type.startsWith("video/")
            : asset?.type.startsWith("image/");
      if (!compatible) {
        setMessage("لا يمكن نقل هذا النوع من المقاطع إلى المسار المحدد.");
        return current;
      }
      return { ...current, clips: current.clips.map((item) => item.id === clipId ? moveCinemaClip(item, trackId, start) : item) };
    });
  }

  function toggleTrackMute(trackId: string): void {
    updateProject((current) => ({
      ...current,
      tracks: current.tracks.map((track) => track.id === trackId ? { ...track, muted: !track.muted } : track),
    }));
  }

  function splitClipAtPlayhead(clipId: string): void {
    const current = projectRef.current;
    const clip = current?.clips.find((item) => item.id === clipId);
    if (!current || !clip) return;
    try {
      const [first, second] = splitCinemaClip(clip, playheadRef.current);
      updateProject((value) => ({ ...value, clips: [...value.clips.filter((item) => item.id !== clipId), first, second].sort((a, b) => a.start - b.start) }));
      setSelectedClipId(second.id);
    } catch (error) { reportError(error); }
  }

  function mergeClipWithNext(clipId: string): void {
    const current = projectRef.current;
    const clip = current?.clips.find((item) => item.id === clipId);
    if (!current || !clip) return;
    const next = current.clips
      .filter((item) => item.trackId === clip.trackId && item.id !== clip.id && item.start >= clip.start + clip.duration - 0.02)
      .sort((a, b) => a.start - b.start)[0];
    if (!next) {
      setMessage("لا يوجد مقطع متجاور مناسب للدمج على هذا المسار.");
      return;
    }
    try {
      const merged = mergeCinemaClips(clip, next);
      updateProject((value) => ({ ...value, clips: [...value.clips.filter((item) => item.id !== clip.id && item.id !== next.id), merged] }));
      setSelectedClipId(merged.id);
    } catch (error) { reportError(error); }
  }

  function deleteClip(clipId: string): void {
    updateProject((current) => ({ ...current, clips: current.clips.filter((clip) => clip.id !== clipId) }));
    if (selectedClipId === clipId) setSelectedClipId("");
  }

  function setExportSetting<K extends keyof NonNullable<CinemaProject["exportSettings"]>>(
    key: K,
    value: NonNullable<CinemaProject["exportSettings"]>[K],
  ): void {
    updateProject((current) => ({
      ...current,
      exportSettings: { ...current.exportSettings, resolution, frameRate, bitrate, format: exportFormat, [key]: value },
    }));
  }

  function reportError(error: unknown): void {
    setMessage(error instanceof Error ? error.message : "تعذرت العملية.");
  }

  function seekTo(time: number): void {
    const bounded = Math.max(0, Math.min(duration, time));
    playheadRef.current = bounded;
    setPlayhead(bounded);
    let sceneStart = 0;
    const scene = project?.scenes.find((item) => {
      const match = bounded >= sceneStart && bounded < sceneStart + item.duration;
      if (!match) sceneStart += item.duration;
      return match;
    });
    if (scene) setActiveSceneId(scene.id);
  }

  function stopPreviewAudio(): void {
    const current = previewAudioRef.current;
    previewAudioRef.current = null;
    if (!current) return;
    current.sources.forEach((source) => {
      try { source.stop(); } catch { /* Source may already have ended. */ }
    });
    disposeTimelineVideoAudio(current.videoSources);
    current.context.close().catch(reportError);
  }

  async function startPreviewAudio(current: CinemaProject, from: number): Promise<void> {
    const audioTracks = new Set(current.tracks.filter((track) => track.kind === "audio" || track.kind === "video").map((track) => track.id));
    const clips = current.clips.flatMap((clip) => {
      if (!audioTracks.has(clip.trackId) || clip.start + clip.duration <= from) return [];
      const offset = Math.max(0, from - clip.start);
      return [{
        ...clip,
        start: Math.max(0, clip.start - from),
        duration: clip.duration - offset,
        sourceStart: (clip.sourceStart ?? 0) + offset * (clip.speed ?? 1),
      }];
    });
    if (!clips.length) return;
    if (typeof AudioContext === "undefined") throw new Error("المعاينة الصوتية غير مدعومة في هذا المتصفح.");
    const context = new AudioContext();
    let videoSources: TimelineVideoAudioSource[] = [];
    try {
      await context.resume();
      const sources = await scheduleTimelineAudio({ ...current, clips }, context, context.destination, Math.max(0.5, duration - from));
      videoSources = await prepareTimelineVideoAudio({ ...current, clips }, context, context.destination);
      if (!playingRef.current) {
        sources.forEach((source) => source.stop());
        disposeTimelineVideoAudio(videoSources);
        await context.close();
        return;
      }
      previewAudioRef.current = { context, sources, videoSources, offset: from };
    } catch (error) {
      disposeTimelineVideoAudio(videoSources);
      await context.close();
      throw error;
    }
  }

  function togglePlayback(): void {
    if (!project) return;
    if (playingRef.current) {
      playingRef.current = false;
      setPlaying(false);
      stopPreviewAudio();
      return;
    }
    const from = playheadRef.current >= duration ? 0 : playheadRef.current;
    if (from !== playheadRef.current) seekTo(from);
    playingRef.current = true;
    setPlaying(true);
    startPreviewAudio(project, from).catch((error: unknown) => {
      if (playingRef.current) setMessage(error instanceof Error ? error.message : "تعذرت معاينة الصوت.");
    });
  }

  return (
    <main className="cinema-studio" dir="rtl">
      <div className="cinema-topline">
        <Link href={`/${locale}/`} className="cinema-back">← العودة إلى المنصة</Link>
        <span className="cinema-brand">AL-BARAA <b>CINEMA ENGINE</b></span>
      </div>

      {!project ? (
        <section className="cinema-library">
          <div className="cinema-heading">
            <p className="cinema-eyebrow">استوديو البراء السينمائي</p>
            <h1>فكرتك، بإخراجك</h1>
            <p>ركّب المشاهد وعدّل النص والصورة والحركة، ثم صدّر إعلاناً محلياً دون رفع ملفاتك.</p>
          </div>
          <div className="cinema-feature-row">
            <button className="cinema-new" onClick={() => startProject(composeCinemaTemplate(CINEMA_TEMPLATES[Math.floor(Math.random() * CINEMA_TEMPLATES.length)]))}>✦ تركيب تصميم جديد</button>
            <button className="cinema-new" onClick={createBlankTemplate}>＋ قالب من الصفر</button>
            <label className="cinema-secondary-button">استيراد قالب JSON<input type="file" accept=".json,application/json" onChange={(event) => importTemplate(event.target.files?.[0]).catch(reportError)} /></label>
            <label className="cinema-secondary-button">استيراد مشروع<input type="file" accept=".json,application/json" onChange={(event) => importProject(event.target.files?.[0]).catch(reportError)} /></label>
          </div>
          <section className="cinema-website" aria-labelledby="website-to-video-title">
            <div>
              <span className="cinema-eyebrow">WEBSITE TO VIDEO</span>
              <h2 id="website-to-video-title">حوّل صفحات موقعك إلى مشاهد</h2>
              <p>نحاول قراءة HTML العام مباشرة من متصفحك فقط. قد تمنع بعض المواقع ذلك عبر CORS؛ عندها افتح الموقع والتقط الشاشة أو ارفع موادك محلياً. لا نتجاوز تسجيل الدخول أو الحماية.</p>
            </div>
            <div className="cinema-url-controls">
              <label htmlFor="cinema-website-url">رابط موقعك الإلكتروني</label>
              <input id="cinema-website-url" type="url" inputMode="url" autoComplete="url" placeholder="https://example.com" value={websiteUrl} onChange={(event) => setWebsiteUrl(event.target.value)} />
              <button type="button" disabled={websiteLoading} onClick={(event) => {
                event.preventDefault();
                handleWebsiteCheck().catch(reportError);
              }}>{websiteLoading ? "يجري التحليل…" : "حلل الموقع وابدأ التصميم"}</button>
              {checkedWebsite && <span className="cinema-muted">{checkedWebsite}</span>}
            </div>
          </section>
          {message && <p className="cinema-status" role="status">{message}</p>}
          {websiteAnalysis && (
            <section className="cinema-website-results" aria-label="محتوى الموقع المستخرج">
              <div className="cinema-website-summary">
                {websiteAnalysis.logo && <img src={websiteAnalysis.logo} alt={`شعار ${websiteAnalysis.title}`} loading="lazy" />}
                <div>
                  <h3>{websiteAnalysis.title}</h3>
                  <p>{websiteAnalysis.description || "لم يُعثر على وصف؛ يمكنك تعديل النصوص بعد إنشاء المشروع."}</p>
                  <span>{websiteAnalysis.url}</span>
                </div>
                <div className="cinema-website-colors" aria-label="الألوان المكتشفة">
                  {websiteAnalysis.colors.map((color) => <i key={color} title={color} style={{ backgroundColor: color }} />)}
                </div>
              </div>
              <div className="cinema-website-selection">
                <div className="cinema-website-selection-heading">
                  <h3>اختر المحتوى الذي تريد استخدامه</h3>
                  <button disabled={websiteProjectLoading} onClick={() => createWebsiteProject().catch(reportError)}>
                    {websiteProjectLoading ? "يجري تجهيز المشروع محلياً…" : "إنشاء مشروع قابل للتحرير"}
                  </button>
                </div>
                {websiteAnalysis.logo && (
                  <label className="cinema-website-option">
                    <input type="checkbox" checked={websiteLogoSelected} onChange={(event) => setWebsiteLogoSelected(event.target.checked)} />
                    <span>إضافة الشعار كعنصر على المشهد الافتتاحي</span>
                  </label>
                )}
                {websiteAnalysis.images.length > 0 && (
                  <div className="cinema-website-image-grid">
                    {websiteAnalysis.images.map((image) => (
                      <label className="cinema-website-image-option" key={image.url}>
                        <input
                          type="checkbox"
                          checked={websiteImagesSelected.includes(image.url)}
                          onChange={(event) => setWebsiteImagesSelected((current) => event.target.checked
                            ? [...current, image.url]
                            : current.filter((url) => url !== image.url))}
                        />
                        <img src={image.url} alt={image.alt || "صورة مستخرجة من الموقع"} loading="lazy" />
                        <span>{image.alt || new URL(image.url).pathname.split("/").at(-1) || "صورة الموقع"}</span>
                      </label>
                    ))}
                  </div>
                )}
                {websiteAnalysis.products.length > 0 && (
                  <div className="cinema-website-text-list">
                    <h4>المنتجات والأسعار المنظمة</h4>
                    {websiteAnalysis.products.map((product) => (
                      <label className="cinema-website-option" key={product.id}>
                        <input
                          type="checkbox"
                          checked={websiteProductsSelected.includes(product.id)}
                          onChange={(event) => setWebsiteProductsSelected((current) => event.target.checked
                            ? [...current, product.id]
                            : current.filter((id) => id !== product.id))}
                        />
                        <span><b>{product.name}</b>{product.price && ` — ${product.price}`}{product.description && ` · ${product.description}`}</span>
                      </label>
                    ))}
                  </div>
                )}
                {websiteAnalysis.services.length > 0 && (
                  <div className="cinema-website-text-list">
                    <h4>الخدمات والعناوين</h4>
                    {websiteAnalysis.services.map((service) => (
                      <label className="cinema-website-option" key={service}>
                        <input
                          type="checkbox"
                          checked={websiteServicesSelected.includes(service)}
                          onChange={(event) => setWebsiteServicesSelected((current) => event.target.checked
                            ? [...current, service]
                            : current.filter((item) => item !== service))}
                        />
                        <span>{service}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
          <div className="cinema-section-title"><h2>قوالب قابلة للتعديل</h2><span>{templates.length} قوالب</span></div>
          <div className="cinema-template-grid">
            {templates.map((template, index) => (
              <article className="cinema-template-card" key={`${template.id}-${index}`}>
                <button className="cinema-template-open" onClick={() => startProject(template)}>
                  <span className="cinema-poster" style={{ background: `radial-gradient(circle at 72% 25%, ${template.scenes[0].accent}70, transparent 30%), linear-gradient(145deg, ${template.scenes[0].background}, ${template.scenes.at(-1)?.background})` }}>
                    <i style={{ borderColor: template.scenes[0].accent }} />
                    <b>{template.scenes[1]?.headline ?? template.scenes[0].headline}</b>
                    <small>{template.category}</small>
                  </span>
                  <span className="cinema-template-name">{template.name}</span>
                  <span className="cinema-template-description">{template.description}</span>
                </button>
                {template.category === "قوالبي الشخصية" && <div className="cinema-personal-template-actions">
                  <button onClick={() => saveDownload(exportTemplateFile(template), `${template.name}.cinema-template.json`)}>تصدير</button>
                  <button onClick={() => {
                    const duplicate = { ...template, id: makeId(), name: `${template.name} — نسخة` };
                    saveCinemaTemplate(duplicate).then(() => setTemplates((items) => [...items, duplicate])).then(() => setMessage("نُسخت القوالب إلى مكتبتك المحلية.")).catch(reportError);
                  }}>تكرار</button>
                  <button onClick={() => deleteCinemaTemplate(template.id).then(() => setTemplates((items) => items.filter((item) => item.id !== template.id))).catch(reportError)}>حذف</button>
                </div>}
              </article>
            ))}
          </div>
          {projects.length > 0 && (
            <section className="cinema-project-list">
              <div className="cinema-section-title"><h2>مشاريعك على هذا الجهاز</h2><span>{projects.length}</span></div>
              {projects.map((item) => (
                <div className="cinema-saved-project" key={item.id}>
                  <button onClick={() => { replaceProject(normalizeCinemaProject(item)); setActiveSceneId(item.scenes[0]?.id ?? ""); }}>{item.name}<small>{new Date(item.updatedAt).toLocaleString()}</small></button>
                  <button aria-label={`تصدير نسخة من ${item.name}`} onClick={() => exportProjectFile(item).then((blob) => saveDownload(blob, `${item.name}.cinema.json`)).catch(reportError)}>نسخة احتياطية</button>
                  <button aria-label={`حذف ${item.name}`} onClick={() => deleteCinemaProject(item.id).then(() => setProjects((items) => items.filter((saved) => saved.id !== item.id))).catch(reportError)}>حذف</button>
                </div>
              ))}
            </section>
          )}
          {message && <p className="cinema-status" role="status">{message}</p>}
          <p className="cinema-storage-note">المشاريع والوسائط تُحفظ في تخزين المتصفح على جهازك. تنزيل نسخة احتياطية يحميك من فقدان بيانات المتصفح.</p>
        </section>
      ) : (
        <section className="cinema-editor">
          <header className="cinema-editor-header">
            <div>
              <button className="cinema-back" onClick={() => { replaceProject(null); setEditingTemplateId(null); }}>← المشاريع والقوالب</button>
              <input aria-label="اسم المشروع" className="cinema-project-name" value={project.name} onChange={(event) => updateProject((current) => ({ ...current, name: event.target.value }))} />
              <p>حفظ تلقائي محلي · {project.scenes.length} مشاهد</p>
            </div>
            <div className="cinema-editor-actions">
              <button disabled={!historyState.canUndo} onClick={undoProject}>تراجع</button>
              <button disabled={!historyState.canRedo} onClick={redoProject}>إعادة</button>
              <button onClick={() => saveAsTemplate().catch(reportError)}>حفظ كقالب</button>
              <button onClick={() => exportProjectFile(project).then((blob) => saveDownload(blob, `${project.name}.cinema.json`)).catch(reportError)}>تصدير المشروع</button>
              <button className="cinema-export-button" disabled={busy || !availableFormats.length} onClick={() => exportVideo().catch(reportError)}>{busy ? `تصدير ${exportProgress}%` : `تصدير ${exportFormat.toUpperCase()}`}</button>
              {busy && <button onClick={() => { cancelExport.current = true; }}>إلغاء</button>}
            </div>
          </header>
          <div className="cinema-workspace">
            <aside className="cinema-panel cinema-settings">
              <h2>المشهد</h2>
              {currentScene && (
                <>
                  <label>العنوان<input value={currentScene.headline} onChange={(event) => updateScene(currentScene.id, { headline: event.target.value })} /></label>
                  <label>الوصف<input value={currentScene.caption} onChange={(event) => updateScene(currentScene.id, { caption: event.target.value })} /></label>
                  <label>المدة (ثانية)<input type="number" min="0.5" step="0.5" value={currentScene.duration} onChange={(event) => updateScene(currentScene.id, { duration: Math.max(0.5, Number(event.target.value) || 0.5) })} /></label>
                  <label>الحركة<select value={currentScene.effect} onChange={(event) => updateScene(currentScene.id, { effect: event.target.value as CinemaScene["effect"] })}>
                    <option value="zoom-in">تقريب سينمائي</option><option value="pan-left">تحريك لليسار</option><option value="pan-right">تحريك لليمين</option><option value="none">ثابت</option>
                  </select></label>
                  <label>الانتقال إلى المشهد التالي<select value={currentScene.transition ?? "crossfade"} onChange={(event) => updateScene(currentScene.id, { transition: event.target.value as NonNullable<CinemaScene["transition"]> })}>
                    <option value="crossfade">تلاشي متداخل</option><option value="wipe-left">مسح لليسار</option><option value="wipe-right">مسح لليمين</option><option value="cut">قطع مباشر</option>
                  </select></label>
                  <label>مدة الانتقال (ثانية)<input type="number" min="0" step="0.1" value={currentScene.transitionDuration ?? 0.6} onChange={(event) => updateScene(currentScene.id, { transitionDuration: Math.max(0, Number(event.target.value) || 0) })} /></label>
                  <div className="cinema-color-row"><label>الخلفية<input type="color" value={currentScene.background} onChange={(event) => updateScene(currentScene.id, { background: event.target.value })} /></label><label>لون العنوان<input type="color" value={currentScene.accent} onChange={(event) => updateScene(currentScene.id, { accent: event.target.value })} /></label></div>
                  <label>نسبة الفيديو<select value={project.ratio} onChange={(event) => updateProject((current) => ({ ...current, ratio: event.target.value as CinemaRatio }))}>
                    <option>16:9</option><option>9:16</option><option>1:1</option><option>4:5</option>
                  </select></label>
                  <label className="cinema-file-button">إضافة صورة للمشهد<input type="file" accept="image/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "image").catch(reportError)} /></label>
                  {currentImage && <span className="cinema-muted">الصورة: {currentImage.name}</span>}
                  <label className="cinema-file-button">استيراد خط محلي<input type="file" accept=".woff,.woff2,.ttf,.otf,font/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "font").catch(reportError)} /></label>
                  {project.fontFamily && <label>معاينة الخط<select value={project.fontFamily} onChange={(event) => { updateProject((current) => ({ ...current, fontFamily: event.target.value })); setFontPreview(event.target.value); }}>
                    {project.assets.filter((asset) => /\.(woff2?|ttf|otf)$/i.test(asset.name)).map((font) => {
                      const family = font.name.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]/gi, "-").slice(0, 50);
                      return <option key={font.id} value={family}>{font.name}</option>;
                    })}
                  </select></label>}
                  {fontPreview && <small className="cinema-font-sample" style={{ fontFamily: `"${fontPreview}", sans-serif` }}>البراء السينمائي · 123 ABC</small>}
                </>
              )}
            </aside>
            <section className="cinema-preview-panel" aria-label="معاينة الإعلان">
              <div className="cinema-preview-top"><span>المعاينة الحية</span><span>{project.ratio} · WebM</span></div>
              <canvas ref={canvasRef} className="cinema-preview-canvas" />
              <div className="cinema-preview-tools">
                <button type="button" className="cinema-file-button" onClick={() => captureWebsite().catch(reportError)}>التقاط صفحة مفتوحة</button>
                <label className="cinema-file-button">إضافة موسيقى محلية<input type="file" accept="audio/*" onChange={(event) => event.target.files?.[0] && addAsset(event.target.files[0], "audio").catch(reportError)} /></label>
              </div>
              <p className="cinema-muted">WebM يُنتج في الزمن الحقيقي عبر MediaRecorder، وتتوقف الدقة على إمكانيات المتصفح والجهاز.</p>
            </section>
            <aside className="cinema-panel cinema-assets">
              <h2>المواد المحلية</h2>
              <p>الصور والموسيقى والخطوط تبقى في تخزين هذا المتصفح.</p>
              {project.assets.length === 0 && <span className="cinema-muted">لم تُضف مواد بعد.</span>}
              {project.assets.map((asset) => (
                <div className="cinema-asset-row" key={asset.id}>
                  <span title={asset.name}>{asset.type.startsWith("image/") ? "▧" : asset.type.startsWith("audio/") ? "♫" : asset.type.startsWith("video/") ? "▣" : "Aa"} {asset.name}</span>
                  {asset.type.startsWith("image/") && <button onClick={() => currentScene && updateScene(currentScene.id, { assetId: asset.id })}>استخدم</button>}
                  <button aria-label={`إزالة ${asset.name}`} onClick={() => updateProject((current) => ({
                    ...current,
                    assets: current.assets.filter((item) => item.id !== asset.id),
                    scenes: current.scenes.map((scene) => scene.assetId === asset.id ? { ...scene, assetId: undefined } : scene),
                    audioAssetId: current.audioAssetId === asset.id ? undefined : current.audioAssetId,
                  }))}>×</button>
                </div>
              ))}
            </aside>
          </div>
          <section className="cinema-export-settings">
            <div className="cinema-section-title"><h2>إعدادات الإخراج المحلي</h2><span>{availableFormats.length ? "الصيغ المتاحة على هذا المتصفح" : "لا يوجد مسجل فيديو مدعوم"}</span></div>
            <div className="cinema-export-fields">
              <label>الدقة<select value={resolution} onChange={(event) => {
                const next = event.target.value as CinemaResolution;
                setResolution(next);
                setExportSetting("resolution", next);
              }}>
                {availableResolutions.map((item) => <option key={item}>{item}</option>)}
              </select></label>
              <label>معدل الإطارات<select value={frameRate} onChange={(event) => {
                const next = Number(event.target.value);
                setFrameRate(next);
                setExportSetting("frameRate", next);
              }}>
                {availableFrameRates.map((item) => <option key={item} value={item}>{item} FPS</option>)}
              </select></label>
              <label>الصيغة<select value={exportFormat} onChange={(event) => {
                const next = event.target.value as "webm" | "mp4";
                setExportFormat(next);
                setExportSetting("format", next);
              }}>
                {availableFormats.map((item) => <option key={item} value={item}>{item.toUpperCase()}</option>)}
              </select></label>
              <label>معدل البت: {(bitrate / 1_000_000).toFixed(1)} Mbps<input type="range" min="500000" max="20000000" step="500000" value={bitrate} onChange={(event) => {
                const next = Number(event.target.value);
                setBitrate(next);
                setExportSetting("bitrate", next);
              }} /></label>
              <label className="cinema-check"><input type="checkbox" checked={lowPerformance} onChange={(event) => setLowPerformance(event.target.checked)} /> وضع الأداء المنخفض للمعاينة</label>
            </div>
            {busy && <div className="cinema-export-progress"><progress max="100" value={exportProgress} /><span>{exportProgress}% · {message}</span></div>}
            <p className="cinema-muted">الدقات العالية قد تزيد استهلاك الذاكرة. الحفظ التلقائي مستقل عن التصدير، ويُبقى المشروع محلياً عند فشل العملية.</p>
          </section>
          <CinemaTimeline
            tracks={project.tracks}
            clips={project.clips}
            duration={duration}
            playhead={playhead}
            selectedClipId={selectedClipId}
            playing={playing}
            onPlayPause={togglePlayback}
            onSeek={seekTo}
            onAddMedia={(file, kind) => addAsset(file, kind).catch(reportError)}
            onAddText={addTextClip}
            onSelectClip={setSelectedClipId}
            onChangeClip={updateClip}
            onTrimClip={trimClip}
            onMoveClip={moveClip}
            onToggleMute={toggleTrackMute}
            onSplitClip={splitClipAtPlayhead}
            onMergeClip={mergeClipWithNext}
            onDeleteClip={deleteClip}
          />
          <div className="cinema-timeline cinema-scenes-panel">
            <div className="cinema-section-title"><h2>السيناريو والـ Timeline</h2><button onClick={addScene}>＋ إضافة مشهد</button></div>
            <div className="cinema-scene-track">
              {project.scenes.map((scene, index) => (
                <article className={`cinema-scene-card ${scene.id === currentScene?.id ? "is-active" : ""}`} key={scene.id}>
                  <button className="cinema-scene-select" onClick={() => setActiveSceneId(scene.id)} style={{ borderColor: scene.accent }}>
                    <small>مشهد {index + 1} · {scene.duration} ث</small><b>{scene.headline || "مشهد بلا عنوان"}</b><span>{scene.caption}</span>
                  </button>
                  <div className="cinema-scene-actions">
                    <button aria-label={`تحريك المشهد ${index + 1} للأعلى`} disabled={!index} onClick={() => moveScene(index, -1)}>↑</button>
                    <button aria-label={`تحريك المشهد ${index + 1} للأسفل`} disabled={index === project.scenes.length - 1} onClick={() => moveScene(index, 1)}>↓</button>
                    <button aria-label={`حذف المشهد ${index + 1}`} disabled={project.scenes.length === 1} onClick={() => {
                      const next = project.scenes.filter((item) => item.id !== scene.id);
                      updateProject((current) => ({ ...current, scenes: next }));
                      if (activeSceneId === scene.id) setActiveSceneId(next[0].id);
                    }}>حذف</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
          {message && <p className="cinema-status" role="status">{message}</p>}
          <p className="cinema-storage-note">لا توجد نسخ احتياطية على خادم. احفظ نسخة المشروع JSON قبل مسح بيانات المتصفح.</p>
        </section>
      )}
    </main>
  );
}
