import { describe, it, expect } from "vitest";
import { applyQuery, csvToRows, rowsToCsv, report, sums, toNum, parseDate, nextNumber, backupJson, parseBackup, counts } from "@/tools/_iq-office/store";
import { CONFIGS, TOOL_SLUGS } from "@/tools/_iq-office/configs";
import { planFiles } from "@/tools/_iq-office/organizer";
import { buildReport } from "@/tools/_iq-office/report";
import { sellingPrice, roundUp, discountPrice } from "@/tools/_iq-office/pricing";
import { tripCost } from "@/tools/_iq-office/tripcost";
import type { Rec } from "@/tools/_iq-office/types";

const R = (o: Record<string, string>): Rec => ({ id: Math.random().toString(36), _t: String(Date.now()), ...o });

describe("numbers and dates", () => {
  it("reads Arabic-Indic digits and separators", () => { expect(toNum("١٢٣٬٤٥٠")).toBe(123450); expect(toNum("1,250,000")).toBe(1250000); expect(toNum("٣٫٥")).toBe(3.5); expect(toNum("abc")).toBe(0); });
  it("parses dd/mm/yyyy and Arabic digits to ISO", () => { expect(parseDate("19/12/2026")).toBe("2026-12-19"); expect(parseDate("١٩/١٢/٢٠٢٦")).toBe("2026-12-19"); expect(parseDate("2026-1-5")).toBe("2026-01-05"); });
});
describe("registers", () => {
  it("every register has a unique slug, labels in both languages and valid keys", () => {
    expect(TOOL_SLUGS.length).toBeGreaterThanOrEqual(26);
    for (const [slug, c] of Object.entries(CONFIGS)) {
      expect(c.slug).toBe(slug);
      const keys = c.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const f of c.fields) { expect(f.label.ar && f.label.en).toBeTruthy(); if (f.type === "select") expect(f.options!.length).toBeGreaterThan(1); }
      for (const k of [c.dateKey, c.filter, c.numberKey].filter(Boolean) as string[]) expect(keys).toContain(k);
      for (const k of c.sumKeys ?? []) expect(keys.includes(k) || c.computed?.some((x) => x.key === k)).toBe(true);
    }
  });
  it("orders / in-progress / completed share one store and preset the status filter", () => {
    expect(CONFIGS["orders-tracker"].store).toBe(CONFIGS["work-completed"].store);
    expect(CONFIGS["work-in-progress"].presetFilter).toBe("inprogress"); expect(CONFIGS["work-completed"].presetFilter).toBe("delivered");
  });
  const c = CONFIGS["orders-tracker"];
  const rows = [R({ number: "O-0001", client: "علي", status: "delivered", total: "100000", paid: "100000", received: "2026-12-01" }), R({ number: "O-0002", client: "سارة", status: "inprogress", total: "250000", paid: "50000", received: "2026-12-05", due: "2020-01-01" }), R({ number: "O-0003", client: "كريم", status: "new", total: "75000", paid: "0", received: "2026-11-20" })];
  it("search, status filter, date range and sorting", () => {
    const q = { q: "", filter: "", from: "", to: "", sort: "", dir: "desc" as const };
    expect(applyQuery(c, rows, { ...q, filter: "delivered" })).toHaveLength(1);
    expect(applyQuery(c, rows, { ...q, q: "سارة" })).toHaveLength(1);
    expect(applyQuery(c, rows, { ...q, from: "2026-12-01" })).toHaveLength(2);
    expect(applyQuery(c, rows, { ...q, sort: "total", dir: "desc" }).map((r) => r.number)).toEqual(["O-0002", "O-0001", "O-0003"]);
  });
  it("totals, remaining balance, monthly report and status counts", () => {
    const s = sums(c, rows);
    expect(s.total).toBe(425000); expect(s.paid).toBe(150000); expect(s.remaining).toBe(275000);
    const m = report(c, rows, "month"); expect(m.map((x) => x.key)).toEqual(["2026-12", "2026-11"]); expect(m[0].sums.total).toBe(350000);
    expect(counts(c, rows)).toEqual({ delivered: 1, inprogress: 1, new: 1 });
  });
  it("overdue alert only for open orders past their due date", () => { expect(c.alert!(rows[1], "ar")).toContain("سارة"); expect(c.alert!(rows[0], "ar")).toBeNull(); });
  it("auto numbering continues from the highest number", () => { expect(nextNumber(c, rows)).toBe("O-0004"); expect(nextNumber(c, [])).toBe("O-0001"); });
  it("CSV round trip in Arabic keeps text, numbers and dates", () => {
    const csv = rowsToCsv(c, rows, "ar");
    expect(csv.startsWith("\ufeff")).toBe(true); expect(csv).toContain("العميل");
    const back = csvToRows(c, csv).rows;
    expect(back).toHaveLength(3);
    expect(back.find((r) => r.number === "O-0002")).toMatchObject({ client: "سارة", status: "inprogress", total: "250000", received: "2026-12-05" });
  });
  it("CSV import accepts English headers, semicolons, dd/mm/yyyy dates and Arabic digits", () => {
    const { rows: r } = csvToRows(CONFIGS["daily-expenses"], "Date;Description;Amount;Method\n19/12/2026;قرطاسية;٢٥٬٠٠٠;Cash\n;;;\n");
    expect(r).toHaveLength(1); expect(r[0]).toMatchObject({ date: "2026-12-19", description: "قرطاسية", amount: "25000", method: "cash" });
  });
  it("backup restores only into the same register", () => {
    const b = backupJson(c, rows); expect(parseBackup(c, b)).toHaveLength(3); expect(parseBackup(CONFIGS["clients-register"], b)).toBeNull(); expect(parseBackup(c, "not json")).toBeNull();
  });
  it("inventory: remaining quantity, stock value and the low-stock alert", () => {
    const inv = CONFIGS["inventory-list"]; const r = R({ name: "ورق A4", opening: "100", in: "50", out: "140", min: "20", cost: "5000" });
    expect(inv.computed!.find((x) => x.key === "remaining")!.fn(r)).toBe(10); expect(inv.computed!.find((x) => x.key === "value")!.fn(r)).toBe(50000);
    expect(inv.alert!(r, "ar")).toContain("المخزون منخفض"); expect(inv.alert!({ ...r, out: "10" }, "ar")).toBeNull();
  });
  it("leave days are inclusive and attendance hours are computed", () => {
    expect(CONFIGS["leave-register"].computed![0].fn(R({ from: "2026-12-20", to: "2026-12-24" }))).toBe(5);
    expect(CONFIGS["staff-attendance"].computed![0].fn(R({ in: "08:30", out: "16:00" }))).toBe(7.5);
  });
  it("debts: remaining and overdue", () => { const d = CONFIGS["debts-register"]; const r = R({ person: "أحمد", amount: "500000", paid: "200000", due: "2020-01-01" }); expect(d.computed![0].fn(r)).toBe(300000); expect(d.alert!(r, "ar")).toContain("أحمد"); expect(d.alert!({ ...r, paid: "500000" }, "ar")).toBeNull(); });
  it("trips and bookings computed columns; the property card is built from the record", () => {
    expect(CONFIGS["trips-schedule"].computed![0].fn(R({ seats: "30", booked: "12" }))).toBe(18);
    expect(CONFIGS["bookings-register"].computed![0].fn(R({ sell: "900000", cost: "780000" }))).toBe(120000);
    const html = CONFIGS["property-register"].card!(R({ kind: "apartment", purpose: "sale", governorate: "baghdad", area: "المنصور", price: "185000000", size: "150", rooms: "3" }), "ar", (n) => `${n} د.ع`);
    expect(html).toContain("للبيع"); expect(html).toContain("شقة"); expect(html).toContain("المنصور"); expect(html).toContain("185000000 د.ع");
  });
  it("card html escapes user text", () => { expect(CONFIGS["product-catalog"].card!(R({ name: "<script>x</script>" }), "ar", String)).not.toContain("<script>"); });
});
describe("file organizer plan", () => {
  const files = [{ name: "عقد 1.pdf", size: 10, type: "", lastModified: Date.UTC(2026, 11, 3, 12) }, { name: "صورة.JPG", size: 20, type: "", lastModified: Date.UTC(2026, 10, 15, 12) }, { name: "عقد 1.pdf", size: 11, type: "", lastModified: Date.UTC(2026, 11, 3, 13) }];
  it("groups by month with date-prefixed names and avoids collisions", () => {
    const p = planFiles(files, { group: "month", name: "date", prefix: "", sort: "name" });
    expect(p.map((x) => x.path).sort()).toEqual(["2026-11/2026-11-15_صورة.JPG", "2026-12/2026-12-03_عقد 1 (2).pdf", "2026-12/2026-12-03_عقد 1.pdf"].sort());
  });
  it("groups by type and numbers sequentially with a prefix", () => {
    const p = planFiles(files, { group: "type", name: "seq", prefix: "معاملة", sort: "date" });
    expect(p[0].path).toMatch(/^صور\/معاملة_001_/); expect(new Set(p.map((x) => x.to)).size).toBe(3);
  });
  it("cleans characters that are invalid in file names", () => { expect(planFiles([{ name: 'a:b?c.pdf', size: 1, type: "", lastModified: 0 }], { group: "none", name: "keep", prefix: "", sort: "name" })[0].to).toBe("a_b_c.pdf"); });
});
describe("office report", () => {
  const inc = [R({ date: "2026-12-01", amount: "500000", category: "طباعة" }), R({ date: "2026-12-02", amount: "250000" }), R({ date: "2026-11-30", amount: "999" })];
  const exp = [R({ date: "2026-12-01", amount: "100000", category: "إيجار" }), R({ date: "2026-12-02", amount: "50000", category: "قرطاسية" })];
  it("monthly and daily totals", () => {
    const m = buildReport({ income: inc, expenses: exp, orders: [], debts: [] }, { kind: "month", month: "2026-12" });
    expect(m.income).toBe(750000); expect(m.expenses).toBe(150000); expect(m.net).toBe(600000); expect(m.daily.map((d) => d.day)).toEqual(["2026-12-02", "2026-12-01"]); expect(m.byCategory[0]).toEqual({ category: "إيجار", amount: 100000 });
    expect(buildReport({ income: inc, expenses: exp, orders: [], debts: [] }, { kind: "day", day: "2026-12-01" }).net).toBe(400000);
  });
  it("orders and debts summary", () => {
    const r = buildReport({ income: [], expenses: [], orders: [R({ received: "2026-12-03", status: "delivered", total: "100", paid: "100" }), R({ received: "2026-12-04", status: "new", total: "50", paid: "0" })], debts: [R({ kind: "owed_to_me", amount: "1000", paid: "400" }), R({ kind: "i_owe", amount: "300", paid: "0" })] }, { kind: "month", month: "2026-12" });
    expect(r.orders).toEqual({ received: 2, delivered: 1, open: 1, value: 150, paid: 100 }); expect(r.debts).toEqual({ owedToMe: 600, iOwe: 300 });
  });
});
describe("pricing and trip cost", () => {
  it("selling price from margin or markup, rounded up to a dinar step", () => {
    expect(sellingPrice({ cost: 7000, margin: 30, step: 250 }).price).toBe(10000);       // 7000 / 0.7 = 10000
    expect(sellingPrice({ cost: 7000, markup: 30, step: 250 }).price).toBe(9250);        // 9100 -> 9250
    expect(sellingPrice({ cost: 1000, markup: 0, step: 1 }).profit).toBe(0);
    expect(roundUp(1234, 500)).toBe(1500); expect(roundUp(1500, 500)).toBe(1500); expect(discountPrice(10000, 10, 250)).toBe(9000);
  });
  it("trip cost: per-person lines multiply by travellers; USD uses the given rate; margin on top", () => {
    const r = tripCost([{ name: "طيران", amount: 300, cur: "USD", mode: "per_person", qty: 1 }, { name: "فندق", amount: 50, cur: "USD", mode: "flat", qty: 4 }, { name: "نقل", amount: 100000, cur: "IQD", mode: "flat", qty: 1 }], 1500, 2, 10);
    expect(r.cost).toBe(300 * 1500 * 2 + 50 * 1500 * 4 + 100000); expect(r.total).toBeCloseTo(r.cost * 1.1); expect(r.perPerson).toBeCloseTo(r.total / 2);
  });
});
