// @vitest-environment jsdom
// Builds every template (empty and filled), parses it, and writes real PDFs through the production writer.
// Needs AL_BARAA_FONT_DIR / AL_BARAA_HB (see pdf-ar.test.ts); otherwise the PDF part is skipped. Parsing always runs.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { TEMPLATES } from "@/tools/_iq-docs/templates";
import { parseHtml, blocksText, type RichDoc } from "@/tools/_iq-docs/rich-model";
import { exportRichPdf } from "@/tools/_iq-docs/rich-pdf";
import { fontUrl, type FontSource, type Family, type Weight } from "@/tools/_business/doc/fonts";
import { sanitizeHtml } from "@/tools/_iq-docs/sanitize";

const DIR = process.env.AL_BARAA_FONT_DIR, HB = process.env.AL_BARAA_HB, OUT = process.env.AL_BARAA_OUT || "/tmp";
const source: FontSource = {
  font: async (f: Family, w: Weight) => { const m = /@expo-google-fonts\/([^@/]+)@[^/]+\/([^/]+)\/(.+)$/.exec(fontUrl(f, w))!; return new Uint8Array(fs.readFileSync(path.join(DIR!, m[1], m[2], m[3]))); },
  harfbuzz: async () => (await import(/* @vite-ignore */ HB!)) as never,
};
const sample = (key: string, type?: string, en = false) => {
  if (key === "phone") return "+964 770 000 0000";
  if (key === "email") return "info@example.com";
  if (type === "date") return "19/12/2026";
  if (type === "textarea") return en ? "First line of the item\nSecond line - 2020\nThird line" : "السطر الأول من النص التجريبي\nالسطر الثاني - 2020\nالسطر الثالث مع رقم 1500 دينار";
  return en ? "Sample value" : "قيمة تجريبية";
};
const doc = (html: string, dir: "rtl" | "ltr"): RichDoc => ({ v: 1, paper: "a4", landscape: false, margin: 20, font: "", size: 13, lineHeight: 1.6, dir, accent: "#ea580c",
  letterhead: { enabled: true, org: "مكتب الرافدين للخدمات", sub: "للطباعة والاستنساخ والمعاملات", line: "بغداد - الكرادة - شارع 62 | +964 770 000 0000", logo: "", ref: "12/ب/2026", date: "19/12/2026", everyPage: true }, footerText: "مكتب الرافدين - بغداد", pageNumbers: true, html });

describe("templates", () => {
  it("there are exactly 20 with unique ids", () => { expect(TEMPLATES).toHaveLength(20); expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(20); });
  for (const t of TEMPLATES) {
    it(`${t.id}: empty and filled build parse to blocks`, () => {
      const filled = Object.fromEntries(t.fields.map((f) => [f.key, sample(f.key, f.type, t.dir === "ltr")]));
      for (const v of [{}, filled]) { const html = t.build(v); const bs = parseHtml(html, t.dir ?? "rtl"); expect(bs.length).toBeGreaterThan(1); expect(blocksText(bs).length).toBeGreaterThan(20); }
      expect(t.build({ [t.fields[0].key]: "<img src=x onerror=alert(1)>" })).not.toContain("<img");   // user text is escaped
    });
  }
  it("sanitizer strips scripts, handlers and javascript links", () => {
    const s = sanitizeHtml('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:alert(1)">b</a><img src="x" onerror="y()"><iframe src="//e"></iframe>');
    expect(s).not.toMatch(/script|onclick|onerror|javascript:|iframe/i);
  });
});

(DIR && HB ? describe : describe.skip)("templates -> real PDF", () => {
  for (const t of TEMPLATES) {
    it(`${t.id}`, async () => {
      const en = t.dir === "ltr";
      const filled = Object.fromEntries(t.fields.map((f) => [f.key, sample(f.key, f.type, en)]));
      const d = doc(t.build(filled), t.dir ?? "rtl");
      if (en) d.letterhead = { ...d.letterhead, org: "Al-Rafidain Office", sub: "Printing and services", line: "Baghdad | +964 770 000 0000", ref: "", date: "19/12/2026" }, d.footerText = "Al-Rafidain Office";
      const r = await exportRichPdf(d, { source });
      expect(Buffer.from(r.bytes.slice(0, 5)).toString()).toBe("%PDF-");
      expect(r.lossy).toBe(false);
      fs.writeFileSync(path.join(OUT, `tpl-${t.id}.pdf`), r.bytes);
    }, 30000);
  }
  it("a long document paginates with page numbers and a table", async () => {
    const html = Array.from({ length: 40 }, (_, i) => `<p>${i + 1}. هذه فقرة طويلة لاختبار الانتقال بين الصفحات والتفاف الأسطر بالعربية مع <b>نص عريض</b> وأرقام مثل 1,250,000 دينار وكلمات English داخل الجملة وتاريخ 19/12/2026.</p>`).join("") + "<table><tr><th>البند</th><th>الكمية</th><th>السعر</th></tr><tr><td>طباعة</td><td>1200</td><td>250</td></tr><tr><td>تغليف</td><td>35</td><td>1,500</td></tr></table><ul><li>نقطة أولى</li><li>نقطة ثانية</li></ul><div data-pb='1'></div><h1>عنوان بعد فاصل الصفحة</h1>";
    const r = await exportRichPdf(doc(html, "rtl"), { source });
    expect(r.pages).toBeGreaterThanOrEqual(3);
    fs.writeFileSync(path.join(OUT, "long-doc.pdf"), r.bytes);
  }, 60000);
});
