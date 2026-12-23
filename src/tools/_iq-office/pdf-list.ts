// Table / card / catalog PDFs for the registers, drawn with the Arabic document writer (real text, correct RTL).
import { exportRichPdf } from "../_iq-docs/rich-pdf";
import type { FontSource } from "../_business/doc/fonts";
import type { RichDoc } from "../_iq-docs/rich-model";
import { esc } from "./print";
import { fmtDate, type Profile } from "./store";
import type { Cfg, Computed, Field, Lang, Rec } from "./types";

export const letterheadOf = (p: Profile): RichDoc["letterhead"] => ({ enabled: !!p.org.trim(), org: p.org, sub: p.sub, line: p.line, logo: p.logo, ref: "", date: "", everyPage: false });
const base = (lang: Lang, p: Profile, html: string, over: Partial<RichDoc> = {}): RichDoc => ({
  v: 1, paper: "a4", landscape: false, margin: 14, font: "", size: 11, lineHeight: 1.5, dir: lang === "ar" ? "rtl" : "ltr", accent: "#ea580c",
  letterhead: letterheadOf(p), footerText: "", pageNumbers: true, html, ...over,
});

export type Col = { head: string; get: (r: Rec) => string };
export function columns(cfg: Cfg, lang: Lang, display: (f: Field, v: string) => string, comp: (c: Computed, r: Rec) => string): Col[] {
  return [
    ...cfg.fields.filter((f) => f.list && f.type !== "image").map((f) => ({ head: f.label[lang], get: (r: Rec) => display(f, r[f.key] ?? "") })),
    ...(cfg.computed ?? []).filter((c) => c.list).map((c) => ({ head: c.label[lang], get: (r: Rec) => comp(c, r) })),
  ];
}
export function listHtml(title: string, cols: Col[], rows: Rec[], totals: string, note: string): string {
  const today = new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad" });
  return `<h2 style="text-align:center">${esc(title)}</h2><p style="text-align:center">${esc(today)}</p><table><tr>${cols.map((c) => `<th>${esc(c.head)}</th>`).join("")}</tr>${rows.map((r) => `<tr>${cols.map((c) => `<td>${esc(c.get(r))}</td>`).join("")}</tr>`).join("")}</table>${totals ? `<p><b>${esc(totals)}</b></p>` : ""}${note ? `<p>${esc(note)}</p>` : ""}`;
}
export const listPdf = (lang: Lang, p: Profile, html: string, wide: boolean, source?: FontSource) => exportRichPdf(base(lang, p, html, { landscape: wide, size: 9.5, margin: 10 }), { source });
export const cardPdf = (lang: Lang, p: Profile, html: string, source?: FontSource) => exportRichPdf(base(lang, p, html, { size: 13, margin: 16 }), { source });

/** Product catalogue: one block per product (picture, name, price, description). Needs an `image` field and a `name`/`price`. */
export function catalogHtml(title: string, rows: Rec[], price: (r: Rec) => string): string {
  return `<h1 style="text-align:center">${esc(title)}</h1>` + rows.map((r) => `<hr><h3>${esc(r.name ?? "")}${r.code ? ` (${esc(r.code)})` : ""} — ${esc(price(r))}</h3>${r.image?.startsWith("data:image/jpeg") ? `<p style="text-align:center"><img src="${r.image}" width="220"></p>` : ""}${r.description ? `<p>${esc(r.description)}</p>` : ""}`).join("");
}
export { fmtDate };
