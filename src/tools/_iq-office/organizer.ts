// Plan for organising files by date / type with tidy names. Pure and tested; the ZIP is built in the tool.
export type FileInfo = { name: string; size: number; type: string; lastModified: number };
export type OrgOptions = { group: "none" | "month" | "year" | "type"; name: "keep" | "date" | "seq"; prefix: string; sort: "name" | "date" | "size" };
export type PlanRow = { from: string; to: string; folder: string; path: string; date: string; size: number; index: number };

const TYPES: [string, string, RegExp][] = [
  ["pdf", "PDF", /\.pdf$/i], ["images", "صور", /\.(jpe?g|png|gif|webp|bmp|heic|tiff?)$/i], ["docs", "مستندات", /\.(docx?|odt|rtf|txt|pptx?)$/i], ["sheets", "جداول", /\.(xlsx?|csv|ods)$/i], ["media", "صوت وفيديو", /\.(mp3|wav|m4a|mp4|mov|avi|mkv|webm)$/i], ["archives", "مضغوطات", /\.(zip|rar|7z)$/i],
];
export const typeFolder = (name: string, lang: "ar" | "en" = "ar") => { const t = TYPES.find((x) => x[2].test(name)); return t ? (lang === "ar" || t[0] === "pdf" ? t[1] : t[0]) : lang === "ar" ? "أخرى" : "other"; };
const clean = (s: string) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\s+/g, " ").trim();
const iso = (ms: number) => new Date(ms).toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });

export function planFiles(files: FileInfo[], o: OrgOptions, lang: "ar" | "en" = "ar"): PlanRow[] {
  const order = files.map((f, index) => ({ f, index }));
  order.sort((a, b) => (o.sort === "date" ? a.f.lastModified - b.f.lastModified : o.sort === "size" ? a.f.size - b.f.size : a.f.name.localeCompare(b.f.name, "ar", { numeric: true })) || a.index - b.index);
  const used = new Map<string, number>();
  const width = String(files.length).length;
  return order.map(({ f, index }, i) => {
    const date = iso(f.lastModified);
    const dot = f.name.lastIndexOf(".");
    const stem = clean(dot > 0 ? f.name.slice(0, dot) : f.name), ext = dot > 0 ? f.name.slice(dot) : "";
    const pre = o.prefix.trim() ? clean(o.prefix) + "_" : "";
    let base = o.name === "date" ? `${pre}${date}_${stem}` : o.name === "seq" ? `${pre}${String(i + 1).padStart(Math.max(3, width), "0")}_${stem}` : `${pre}${stem}`;
    const folder = o.group === "month" ? date.slice(0, 7) : o.group === "year" ? date.slice(0, 4) : o.group === "type" ? typeFolder(f.name, lang) : "";
    const key = `${folder}/${base}${ext}`.toLowerCase();
    const n = (used.get(key) ?? 0) + 1;
    used.set(key, n);
    if (n > 1) base += ` (${n})`;
    const to = base + ext;
    return { from: f.name, to, folder, path: folder ? `${folder}/${to}` : to, date, size: f.size, index };
  });
}
