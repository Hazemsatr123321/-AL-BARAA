// @vitest-environment jsdom
// Real PDFs for the register outputs (list, property ad card, trip card, catalogue, office report) with Arabic text.
import { describe, it, expect } from "vitest";
import fs from "node:fs"; import path from "node:path";
import { CONFIGS } from "@/tools/_iq-office/configs";
import { cardPdf, catalogHtml, columns, listHtml, listPdf } from "@/tools/_iq-office/pdf-list";
import { fmtDate, fmtMoney, toNum } from "@/tools/_iq-office/store";
import { fontUrl, type FontSource, type Family, type Weight } from "@/tools/_business/doc/fonts";
import type { Rec } from "@/tools/_iq-office/types";

const DIR = process.env.AL_BARAA_FONT_DIR, HB = process.env.AL_BARAA_HB, OUT = process.env.AL_BARAA_OUT || "/tmp";
const source: FontSource = { font: async (f: Family, w: Weight) => { const m = /@expo-google-fonts\/([^@/]+)@[^/]+\/([^/]+)\/(.+)$/.exec(fontUrl(f, w))!; return new Uint8Array(fs.readFileSync(path.join(DIR!, m[1], m[2], m[3]))); }, harfbuzz: async () => (await import(/* @vite-ignore */ HB!)) as never };
const R = (o: Record<string, string>): Rec => ({ id: Math.random().toString(36), _t: "1", ...o });
const profile = { org: "مكتب الرافدين للخدمات", sub: "للطباعة والمعاملات", line: "بغداد - الكرادة | +964 770 000 0000", logo: "", currency: "IQD" as const };
const money = (n: number) => fmtMoney(n, "IQD", "ar");
const display = (c: typeof CONFIGS[string]) => (f: { type: string; options?: { v: string; label: { ar: string } }[] }, v: string) => (f.type === "money" ? (v ? money(toNum(v)) : "") : f.type === "date" ? fmtDate(v) : f.type === "select" ? f.options?.find((o) => o.v === v)?.label.ar ?? v : v);

(DIR && HB ? describe : describe.skip)("register PDFs", () => {
  it("orders list (landscape, Arabic table with totals)", async () => {
    const c = CONFIGS["orders-tracker"];
    const rows = Array.from({ length: 30 }, (_, i) => R({ number: `O-${String(i + 1).padStart(4, "0")}`, client: `العميل ${i + 1}`, description: "طباعة وتصوير مستندات وتغليف", received: "2026-12-0" + ((i % 9) + 1), due: "2026-12-20", status: ["new", "inprogress", "ready", "delivered"][i % 4], total: String(100000 + i * 12500), paid: String(50000 + i * 5000) }));
    const cols = columns(c, "ar", display(c) as never, (cc, r) => String(cc.fn(r)));
    const html = listHtml(c.pdfTitle.ar, cols, rows, "المجاميع: المبلغ الكلي 5,000,000 د.ع", `${rows.length} سجل`);
    const r = await listPdf("ar", profile, html, true, source);
    expect(r.pages).toBeGreaterThanOrEqual(1); expect(r.lossy).toBe(false);
    fs.writeFileSync(path.join(OUT, "reg-orders.pdf"), r.bytes);
  }, 60000);
  it("property ad, trip card, catalogue", async () => {
    const prop = CONFIGS["property-register"].card!(R({ ref: "P-0001", kind: "apartment", purpose: "sale", governorate: "baghdad", area: "المنصور", address: "قرب شارع 14 رمضان", price: "185000000", size: "150", rooms: "3", description: "شقة مجددة بالكامل، الطابق الثاني، إطلالة جيدة، قريبة من الخدمات." }), "ar", money);
    const a = await cardPdf("ar", profile, prop, source); fs.writeFileSync(path.join(OUT, "reg-property.pdf"), a.bytes); expect(a.lossy).toBe(false);
    const trip = CONFIGS["trips-schedule"].card!(R({ name: "رحلة إسطنبول 5 أيام", destination: "إسطنبول - تركيا", departure: "2027-01-10", return: "2027-01-15", price: "950000", seats: "30", booked: "12", includes: "تذكرة طيران\nفندق 4 نجوم\nنقل من وإلى المطار" }), "ar", money);
    const b = await cardPdf("ar", profile, trip, source); fs.writeFileSync(path.join(OUT, "reg-trip.pdf"), b.bytes); expect(b.lossy).toBe(false);
    const cat = await cardPdf("ar", profile, catalogHtml("كتالوج المنتجات", [R({ name: "ورق A4 (رزمة)", code: "A4-500", price: "6500", description: "ورق طباعة 80 غرام، 500 ورقة." }), R({ name: "حبر طابعة", price: "35000" })], (r) => money(toNum(r.price))), source);
    fs.writeFileSync(path.join(OUT, "reg-catalog.pdf"), cat.bytes); expect(cat.lossy).toBe(false);
  }, 60000);
});
