// @vitest-environment node
// Real PDF generation with Arabic text through the production code path (pdf-lib + HarfBuzz shaping), using local font
// files instead of the CDN. Skipped unless AL_BARAA_FONT_DIR points at a folder holding the @expo-google-fonts packages and
// AL_BARAA_HB points at harfbuzzjs/dist/index.mjs. Output PDFs go to AL_BARAA_OUT for visual inspection.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { renderPdf } from "@/tools/_business/doc/pdf";
import { KINDS } from "@/tools/_business/doc/kinds";
import { fontUrl, type FontSource, type Family, type Weight } from "@/tools/_business/doc/fonts";
import { blankItem, totals, money, type DocState } from "@/tools/_business/doc/model";
import { amountInWords } from "@/tools/_business/doc/words-line";

// sharp ships with Next.js (transitive dependency): load it from the pnpm store.
function loadSharp() {
  const root = path.join(process.cwd(), "node_modules/.pnpm");
  const v = fs.readdirSync(root).find((x) => x.startsWith("sharp@"))!;
  return createRequire(import.meta.url)(path.join(root, v, "node_modules/sharp")) as (b: Buffer) => { png(): { toBuffer(): Promise<Buffer> } };
}
const DIR = process.env.AL_BARAA_FONT_DIR, HB = process.env.AL_BARAA_HB, OUT = process.env.AL_BARAA_OUT || "/tmp";
const run = DIR && HB ? describe : describe.skip;

const source: FontSource = {
  font: async (f: Family, w: Weight) => {
    const m = /@expo-google-fonts\/([^@/]+)@[^/]+\/([^/]+)\/(.+)$/.exec(fontUrl(f, w))!;
    return new Uint8Array(fs.readFileSync(path.join(DIR!, m[1], m[2], m[3])));
  },
  harfbuzz: async () => (await import(/* @vite-ignore */ HB!)) as never,
};

const tools = JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/messages/tools/business/ar.json"), "utf8"));
const png = async (svg: string) => `data:image/png;base64,${(await loadSharp()(Buffer.from(svg)).png().toBuffer()).toString("base64")}`;
const stamp = () => png(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><circle cx="150" cy="150" r="140" fill="none" stroke="#1d4ed8" stroke-width="8"/><circle cx="150" cy="150" r="104" fill="none" stroke="#1d4ed8" stroke-width="3"/><text x="150" y="160" font-size="40" text-anchor="middle" fill="#1d4ed8" font-family="sans-serif">STAMP</text></svg>`);
const sign = () => png(`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="150"><path d="M10 110 C60 20 90 140 140 60 S220 130 260 50 S340 110 390 40" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/></svg>`);

const base = (over: Partial<DocState>): DocState => ({
  v: 1, title: "فاتورة بيع", from: "مكتب الرافدين للخدمات\nبغداد - الكرادة - شارع 62\nهاتف: +964 770 000 0000", to: "شركة دجلة للتجارة\nعناية: السيد أحمد علي\nبغداد - المنصور", ship: "",
  meta: { number: "INV-0007", date: "2026-12-19", due: "2027-01-02", ref: "" },
  items: [blankItem({ desc: "طباعة وتصوير مستندات (A4)", qty: "1200", rate: "250" }), blankItem({ desc: "تغليف حراري", qty: "35", rate: "1500" }), blankItem({ desc: "تصميم وطباعة بطاقات تعريف", qty: "1", rate: "125000" })],
  currency: "IQD", taxLabel: "الضريبة", taxRate: "", taxInclusive: false, discountType: "pct", discount: "5", shipping: "", paid: "100000", notes: "شكراً لتعاملكم معنا.", terms: "الدفع خلال 14 يوماً من تاريخ الفاتورة.",
  logo: "", accent: "#ea580c", paper: "a4", defaultRate: "", dir: "rtl", words: true, ...over,
});

run("Arabic documents (real PDF)", () => {
  it("invoice in dinars with words, stamp, signature and page numbers", async () => {
    const s = base({ stamp: await stamp(), signature: await sign() });
    const { bytes, lossy } = await renderPdf(KINDS.invoice, s, tools["invoice-generator"].t, { dir: "rtl", source });
    fs.writeFileSync(path.join(OUT, "invoice-ar.pdf"), bytes);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(lossy).toBe(false);
    const tot = totals(KINDS.invoice, s);
    expect(money(tot.total, "IQD")).toMatch(/د\.ع$/);
  });
  it("receipt voucher with three signature lines", async () => {
    const s = base({ title: "سند قبض", items: [blankItem({ desc: "أجور طباعة وتصوير مستندات", qty: "1", rate: "375000" })], paid: "", discount: "", meta: { number: "RV-0001", date: "2026-12-19", method: "نقداً", ref: "" }, stamp: await stamp(), signature: await sign() });
    const { bytes } = await renderPdf(KINDS["receipt-voucher"], s, tools["receipt-voucher"].t, { dir: "rtl", source });
    fs.writeFileSync(path.join(OUT, "voucher-ar.pdf"), bytes);
    expect(bytes.length).toBeGreaterThan(5000);
  });
  it("words are right", () => {
    expect(amountInWords(2_000_000, "IQD", "rtl")).toBe("فقط مليونا دينار عراقي لا غير");
    expect(amountInWords(1250, "IQD", "ltr")).toContain("Iraqi dinars");
  });
});
