import { parseCinemaTemplate } from "./schema";
import type { CinemaAsset, CinemaProject, CinemaTemplate } from "./types";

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
  return requestResult("projects", "readonly", (store) => store.getAll());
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
    !Array.isArray(candidate.assets)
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
      (scene.assetId !== undefined && (typeof scene.assetId !== "string" || !assetIds.has(scene.assetId)))
    ) throw new Error("إحدى مشاهد المشروع غير صالحة.");
    return {
      id: scene.id, duration: scene.duration, headline: scene.headline, caption: scene.caption,
      background: scene.background, accent: scene.accent, effect: scene.effect as CinemaProject["scenes"][number]["effect"],
      ...(typeof scene.assetId === "string" ? { assetId: scene.assetId } : {}),
    };
  });
  return {
    version: 1,
    id: crypto.randomUUID(),
    name: candidate.name,
    ratio: candidate.ratio as CinemaProject["ratio"],
    scenes,
    assets,
    audioVolume: typeof candidate.audioVolume === "number" ? candidate.audioVolume : 0.75,
    ...(typeof candidate.audioAssetId === "string" && assetIds.has(candidate.audioAssetId) ? { audioAssetId: candidate.audioAssetId } : {}),
    ...(typeof candidate.fontFamily === "string" ? { fontFamily: candidate.fontFamily } : {}),
    updatedAt: Date.now(),
  };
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
