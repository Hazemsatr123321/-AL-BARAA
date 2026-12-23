import type { SupabaseClient } from "@supabase/supabase-js";
import { storageUrl } from "@/lib/supabase-public";

export const BUCKET = "ad-media";
export const LIMITS = { imageMB: 8, videoMB: 50, maxImagePx: 1920 };
const IMG = ["image/png", "image/jpeg", "image/webp"];
const VID = ["video/mp4", "video/webm"];

const mb = (n: number) => n * 1024 * 1024;
const ext = (type: string) => ({ "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" })[type] ?? "bin";
const folder = () => new Date().toISOString().slice(0, 7);

/** Validate, downscale to <=1920 px and re-encode as WebP (keeps transparency). Falls back to the original file if the browser cannot encode WebP. */
export async function prepareImage(file: File): Promise<{ blob: Blob; type: string }> {
  if (!IMG.includes(file.type)) throw new Error("نوع الصورة غير مدعوم. المسموح: JPG وPNG وWebP.");
  if (file.size > mb(LIMITS.imageMB)) throw new Error(`حجم الصورة أكبر من ${LIMITS.imageMB} ميغابايت.`);
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new Error("تعذّر قراءة الصورة (ملف تالف).");
  const k = Math.min(1, LIMITS.maxImagePx / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const webp = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.86));
  if (webp && webp.type === "image/webp" && webp.size < file.size * 1.1) return { blob: webp, type: "image/webp" };
  return { blob: file, type: file.type };
}

/** Check the video really plays in this browser, read its size/length and grab a poster frame. Throws if it cannot be played. */
export async function probeVideo(file: File): Promise<{ duration: number; width: number; height: number; poster: Blob | null }> {
  if (!VID.includes(file.type)) throw new Error("نوع الفيديو غير مدعوم. المسموح: MP4 وWebM.");
  if (file.size > mb(LIMITS.videoMB)) throw new Error(`حجم الفيديو أكبر من ${LIMITS.videoMB} ميغابايت (حدّ الخطة المجانية في Supabase). اضغط الفيديو أو قصّره.`);
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true; v.preload = "metadata"; v.playsInline = true; v.src = url;
    await new Promise<void>((ok, bad) => { const t = setTimeout(() => bad(new Error("انتهت مهلة قراءة الفيديو.")), 15000); v.onloadedmetadata = () => { clearTimeout(t); ok(); }; v.onerror = () => { clearTimeout(t); bad(new Error("الفيديو غير صالح أو الترميز غير مدعوم في هذا المتصفح (استخدم MP4 بترميز H.264).")); }; });
    let poster: Blob | null = null;
    try {
      v.currentTime = Math.min(1, (v.duration || 2) / 2);
      await new Promise<void>((ok) => { v.onseeked = () => ok(); setTimeout(ok, 4000); });
      const k = Math.min(1, 960 / (v.videoWidth || 960));
      const c = document.createElement("canvas"); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
      poster = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
    } catch { poster = null; }
    return { duration: v.duration, width: v.videoWidth, height: v.videoHeight, poster };
  } finally { URL.revokeObjectURL(url); }
}

export async function uploadBlob(sb: SupabaseClient, blob: Blob, type: string, sub: "images" | "videos" | "posters" | "logos"): Promise<string> {
  const path = `${sub}/${folder()}/${crypto.randomUUID()}.${ext(type)}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return storageUrl(BUCKET, path);
}

/** Best-effort removal of a file we uploaded (ignored for external URLs). */
export async function removeByUrl(sb: SupabaseClient, url: string | null | undefined) {
  const m = url?.match(new RegExp(`/object/public/${BUCKET}/(.+)$`));
  if (m) await sb.storage.from(BUCKET).remove([m[1]]);
}
