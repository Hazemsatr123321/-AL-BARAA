import { parseCinemaTemplate } from "./schema";
import { normalizeCinemaProject } from "./timeline";
import type { CinemaAsset, CinemaClip, CinemaProject, CinemaTemplate, CinemaTrack } from "./types";

const DATABASE = "albaraa-cinema";
const VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") return Promise.reject(new Error("التخزين المحلي غير متاح في هذا المتصفح."));
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("projects")) db.createObjectStore("projects", { keyPath: "id" });
      if (!db.objectStoreNames.contains("templates")) db.createObjectStore("templates", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("تعذر فتح قاعدة المشاريع المحلية."));
    request.onblocked = () => reject(new Error("قاعدة المشاريع مشغولة في تبويب آخر. أغلق التبويبات القديمة ثم أعد المحاولة."));
  });
}

async function requestResult<T>(storeName: string, mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, mode);
    const request = operation(transaction.objectStore(storeName));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("فشلت عملية التخزين المحلي."));
    transaction.onabort = () => reject(transaction.error ?? new Error("تم إلغاء عملية التخزين المحلي."));
    transaction.oncomplete = () => db.close();
    transaction.onerror = () => reject(transaction.error ?? new Error("فشلت معاملة التخزين المحلي."));
  });
}

export function saveCinemaProject(project: CinemaProject): Promise<IDBValidKey> {
  return requestResult("projects", "readwrite", (store) => store.put(project));
}

export function listCinemaProjects(): Promise<CinemaProject[]> {
  return requestResult<CinemaProject[]>("projects", "readonly", (store) => store.getAll())
    .then((projects) => projects.map(normalizeCinemaProject));
}

export function deleteCinemaProject(id: string): Promise<undefined> {
  return requestResult("projects", "readwrite", (store) => store.delete(id));
}

export function saveCinemaTemplate(template: CinemaTemplate): Promise<IDBValidKey> {
  return requestResult("templates", "readwrite", (store) => store.put(parseCinemaTemplate(template)));
}

export function listCinemaTemplates(): Promise<CinemaTemplate[]> {
  return requestResult("templates", "readonly", (store) => store.getAll());
}

export function deleteCinemaTemplate(id: string): Promise<undefined> {
  return requestResult("templates", "readwrite", (store) => store.delete(id));
}

export async function exportProjectFile(project: CinemaProject): Promise<Blob> {
  const assets = await Promise.all(project.assets.map(async (asset) => ({
    id: asset.id,
    name: asset.name,
    type: asset.type,
    data: await blobToDataUrl(asset.blob),
  })));
  return new Blob([JSON.stringify({ format: "albaraa-cinema-project", version: 1, project: { ...project, assets } })], { type: "application/json" });
}

export async function importProjectFile(file: File): Promise<CinemaProject> {
  const parsed: unknown = JSON.parse(await file.text());
  if (!isRecord(parsed) || parsed.format !== "albaraa-cinema-project" || parsed.version !== 1 || !isRecord(parsed.project)) {
    throw new Error("ملف المشروع غير معروف أو غير مدعوم.");
  }
  const candidate = parsed.project;
  if (
    candidate.version !== 1 ||
    typeof candidate.id !== "string" ||
    typeof candidate.name !== "string" ||
    !["16:9", "9:16", "1:1", "4:5"].includes(String(candidate.ratio)) ||
    (candidate.audioVolume !== undefined && (typeof candidate.audioVolume !== "number" || candidate.audioVolume < 0 || candidate.audioVolume > 1)) ||
    !Array.isArray(candidate.scenes) ||
    candidate.scenes.length === 0 ||
    !Array.isArray(candidate.assets) ||
    (candidate.tracks !== undefined && !Array.isArray(candidate.tracks)) ||
    (candidate.clips !== undefined && !Array.isArray(candidate.clips))
  ) throw new Error("بيانات المشروع غير مكتملة أو غير صالحة.");

  const assets: CinemaAsset[] = candidate.assets.map((asset): CinemaAsset => {
    if (!isRecord(asset) || typeof asset.id !== "string" || typeof asset.name !== "string" || typeof asset.type !== "string" || typeof asset.data !== "string") {
      throw new Error("بيانات أحد الملفات المضمنة في المشروع غير صالحة.");
    }
    return { id: asset.id, name: asset.name, type: asset.type, blob: dataUrlToBlob(asset.data) };
  });
  const assetIds = new Set(assets.map((asset) => asset.id));
  const scenes = candidate.scenes.map((scene) => {
    if (!isRecord(scene) ||
      typeof scene.id !== "string" ||
      typeof scene.duration !== "number" || !Number.isFinite(scene.duration) || scene.duration < 0.5 ||
      typeof scene.headline !== "string" || typeof scene.caption !== "string" ||
      !isHexColor(scene.background) || !isHexColor(scene.accent) ||
      !["zoom-in", "pan-left", "pan-right", "none"].includes(String(scene.effect)) ||
      (scene.transition !== undefined && !["crossfade", "cut", "wipe-left", "wipe-right"].includes(String(scene.transition))) ||
      (scene.transitionDuration !== undefined &&
        (typeof scene.transitionDuration !== "number" || !Number.isFinite(scene.transitionDuration) || scene.transitionDuration < 0)) ||
      (scene.assetId !== undefined && (typeof scene.assetId !== "string" || !assetIds.has(scene.assetId)))
    ) throw new Error("إحدى مشاهد المشروع غير صالحة.");
    return {
      id: scene.id, duration: scene.duration, headline: scene.headline, caption: scene.caption,
      background: scene.background, accent: scene.accent, effect: scene.effect as CinemaProject["scenes"][number]["effect"],
      ...(typeof scene.transition === "string" ? { transition: scene.transition as CinemaProject["scenes"][number]["transition"] } : {}),
      ...(typeof scene.transitionDuration === "number" ? { transitionDuration: scene.transitionDuration } : {}),
      ...(typeof scene.assetId === "string" ? { assetId: scene.assetId } : {}),
    };
  });
  const tracks: CinemaTrack[] = (candidate.tracks ?? []).map((track): CinemaTrack => {
    if (!isRecord(track) ||     typeof track.id !== "string" || track.id.length > 120 || typeof track.name !== "string" || track.name.length > 200 ||
      !["video", "image", "text", "logo", "audio"].includes(String(track.kind)) ||
      typeof track.muted !== "boolean" || typeof track.volume !== "number" || track.volume < 0 || track.volume > 1
    ) throw new Error("إحدى مسارات المشروع غير صالحة.");
    return { id: track.id, name: track.name, kind: track.kind as CinemaTrack["kind"], muted: track.muted, volume: track.volume };
  });
  const trackIds = new Set(tracks.map((track) => track.id));
  const clips: CinemaClip[] = (candidate.clips ?? []).map((clip): CinemaClip => {
    if (!isRecord(clip) || typeof clip.id !== "string" || typeof clip.trackId !== "string" || !trackIds.has(clip.trackId) ||
      typeof clip.start !== "number" || !Number.isFinite(clip.start) || clip.start < 0 ||
      typeof clip.duration !== "number" || !Number.isFinite(clip.duration) || clip.duration < 0.1
    ) throw new Error("إحدى مقاطع المشروع غير صالحة.");
    if (clip.assetId !== undefined && (typeof clip.assetId !== "string" || !assetIds.has(clip.assetId))) {
      throw new Error("أحد مقاطع المشروع يشير إلى ملف غير موجود.");
    }
    const numeric = ["sourceStart", "sourceDuration", "speed", "x", "y", "width", "height", "opacity", "fadeIn", "fadeOut", "volume"] as const;
    for (const key of numeric) {
      const value = clip[key];
      if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
        throw new Error("تحتوي إعدادات أحد مقاطع المشروع على قيمة رقمية غير صالحة.");
      }
    }
    if (clip.speed !== undefined && (Number(clip.speed) < 0.25 || Number(clip.speed) > 4)) throw new Error("سرعة المقطع خارج النطاق المسموح.");
    if (clip.volume !== undefined && Number(clip.volume) > 1) throw new Error("مستوى صوت المقطع غير صالح.");
    if (clip.opacity !== undefined && Number(clip.opacity) > 1) throw new Error("شفافية المقطع غير صالحة.");
    if (clip.x !== undefined && Number(clip.x) > 1 || clip.y !== undefined && Number(clip.y) > 1 ||
      clip.width !== undefined && Number(clip.width) > 1 || clip.height !== undefined && Number(clip.height) > 1) {
      throw new Error("أبعاد المقطع أو موضعه غير صالحة.");
    }
    if (clip.muted !== undefined && typeof clip.muted !== "boolean") throw new Error("حالة كتم المقطع غير صالحة.");
    if (clip.text !== undefined && typeof clip.text !== "string") throw new Error("نص المقطع غير صالح.");
    if (clip.color !== undefined && !isHexColor(clip.color)) throw new Error("لون المقطع غير صالح.");
    const track = tracks.find((item) => item.id === clip.trackId)!;
    if (track.kind === "text" ? typeof clip.text !== "string" : typeof clip.assetId !== "string") {
      throw new Error("نوع المقطع لا يتوافق مع مساره.");
    }
    if (track.kind !== "text") {
      const assetType = assets.find((asset) => asset.id === clip.assetId)?.type ?? "";
      const compatible = track.kind === "video" ? assetType.startsWith("video/")
        : track.kind === "audio" ? assetType.startsWith("audio/")
          : assetType.startsWith("image/");
      if (!compatible) throw new Error("نوع الملف لا يتوافق مع المسار.");
    }
    const numberValue = (key: typeof numeric[number]) => typeof clip[key] === "number" ? clip[key] as number : undefined;
    return {
      id: clip.id, trackId: clip.trackId, start: clip.start, duration: clip.duration,
      ...(typeof clip.assetId === "string" ? { assetId: clip.assetId } : {}),
      sourceStart: numberValue("sourceStart"),
      sourceDuration: numberValue("sourceDuration"),
      speed: numberValue("speed"),
      x: numberValue("x"),
      y: numberValue("y"),
      width: numberValue("width"),
      height: numberValue("height"),
      opacity: numberValue("opacity"),
      fadeIn: numberValue("fadeIn"),
      fadeOut: numberValue("fadeOut"),
      volume: numberValue("volume"),
      ...(typeof clip.muted === "boolean" ? { muted: clip.muted } : {}),
      ...(typeof clip.text === "string" ? { text: clip.text } : {}),
      ...(typeof clip.color === "string" ? { color: clip.color } : {}),
    };
  });
  const audioAssetId = candidate.audioAssetId;
  if (audioAssetId !== undefined && (typeof audioAssetId !== "string" || !assetIds.has(audioAssetId))) {
    throw new Error("ملف الصوت المرتبط بالمشروع غير موجود.");
  }
  let exportSettings: CinemaProject["exportSettings"];
  if (candidate.exportSettings !== undefined) {
    if (!isRecord(candidate.exportSettings) ||
      !["720p", "1080p", "1440p", "4K"].includes(String(candidate.exportSettings.resolution)) ||
      ![24, 25, 30, 60].includes(Number(candidate.exportSettings.frameRate)) ||
      typeof candidate.exportSettings.bitrate !== "number" || candidate.exportSettings.bitrate < 500_000 || candidate.exportSettings.bitrate > 50_000_000 ||
      !["webm", "mp4"].includes(String(candidate.exportSettings.format))
    ) throw new Error("إعدادات تصدير الفيديو غير صالحة.");
    exportSettings = {
      resolution: candidate.exportSettings.resolution as NonNullable<CinemaProject["exportSettings"]>["resolution"],
      frameRate: Number(candidate.exportSettings.frameRate),
      bitrate: Number(candidate.exportSettings.bitrate),
      format: candidate.exportSettings.format as NonNullable<CinemaProject["exportSettings"]>["format"],
    };
  }
  return normalizeCinemaProject({
    version: 1,
    id: crypto.randomUUID(),
    name: candidate.name,
    ratio: candidate.ratio as CinemaProject["ratio"],
    scenes,
    assets,
    tracks,
    clips,
    audioVolume: typeof candidate.audioVolume === "number" ? candidate.audioVolume : 0.75,
    ...(typeof audioAssetId === "string" ? { audioAssetId } : {}),
    ...(exportSettings ? { exportSettings } : {}),
    ...(typeof candidate.fontFamily === "string" ? { fontFamily: candidate.fontFamily } : {}),
    updatedAt: Date.now(),
  });
}

export function exportTemplateFile(template: CinemaTemplate): Blob {
  return new Blob([JSON.stringify({ format: "albaraa-cinema-template", template: parseCinemaTemplate(template) }, null, 2)], { type: "application/json" });
}

export async function importTemplateFile(file: File): Promise<CinemaTemplate> {
  const parsed: unknown = JSON.parse(await file.text());
  if (!isRecord(parsed) || parsed.format !== "albaraa-cinema-template") throw new Error("ملف القالب غير معروف.");
  const template = parseCinemaTemplate(parsed.template);
  return { ...template, id: crypto.randomUUID() };
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("تعذرت قراءة ملف المشروع."));
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("تعذر ترميز ملف المشروع."));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(value: string): Blob {
  const match = /^data:([a-z0-9.+/-]+);base64,([a-z0-9+/=\r\n]+)$/i.exec(value);
  if (!match) throw new Error("صيغة الملف المضمن غير صالحة.");
  const binary = atob(match[2].replace(/\s/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: match[1] });
}
