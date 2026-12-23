/** Print an HTML page through the browser's print dialog (works with any connected printer; we never control the printer directly). */
export function printHtml(body: string, opt: { landscape?: boolean; paper?: "A4" | "A3" | "A5" | "letter"; margin?: number; dir?: "rtl" | "ltr"; css?: string; title?: string } = {}) {
  const dir = opt.dir ?? "rtl";
  const html = `<!doctype html><html dir="${dir}" lang="${dir === "rtl" ? "ar" : "en"}"><head><meta charset="utf-8"><title>${(opt.title ?? "").replace(/</g, "&lt;")}</title><style>
@page{size:${opt.paper ?? "A4"} ${opt.landscape ? "landscape" : "portrait"};margin:${opt.margin ?? 12}mm}
body{font:12pt/1.5 "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif;color:#111827;margin:0}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #9ca3af;padding:4px 6px;vertical-align:top}th{background:#f3f4f6}img{max-width:100%}${opt.css ?? ""}</style></head><body>${body}</body></html>`;
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;width:0;height:0;border:0;left:-9999px";
  document.body.appendChild(f);
  const d = f.contentDocument!;
  d.open(); d.write(html); d.close();
  setTimeout(() => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60000); }, 400);
}
export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function saveBlob(data: BlobPart, name: string, type: string) {
  const a = document.createElement("a"); const u = URL.createObjectURL(new Blob([data], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
export async function imageToDataUrl(file: File, max: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const ctx = cv.getContext("2d")!; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(im, 0, 0, cv.width, cv.height);
    return cv.toDataURL("image/jpeg", 0.8);
  } finally { URL.revokeObjectURL(url); }
}
/** "ar" for the Arabic site, otherwise "en". Tools render in the browser only (ssr: false), so the page language is known immediately. */
export function useLang(): "ar" | "en" {
  return typeof document !== "undefined" && !document.documentElement.lang.toLowerCase().startsWith("ar") ? "en" : "ar";
}
