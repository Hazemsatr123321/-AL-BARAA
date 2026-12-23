import { describe, it, expect } from "vitest";
import { amountInWords } from "@/tools/_business/doc/words-line";
import { money, totals, blankItem, type DocState } from "@/tools/_business/doc/model";
import { KINDS } from "@/tools/_business/doc/kinds";
import { isolateNumbers } from "@/tools/_business/doc/bidi-iso";

const w = (n: number) => amountInWords(n, "IQD", "rtl");
describe("Arabic amount in words (Iraqi dinar)", () => {
  it.each([
    [1, "فقط دينار عراقي واحد لا غير"], [2, "فقط ديناران عراقيان لا غير"], [3, "فقط ثلاثة دنانير عراقية لا غير"], [10, "فقط عشرة دنانير عراقية لا غير"],
    [11, "فقط أحد عشر ديناراً عراقياً لا غير"], [100, "فقط مائة دينار عراقي لا غير"], [1000, "فقط ألف دينار عراقي لا غير"], [2000, "فقط ألفا دينار عراقي لا غير"],
    [250000, "فقط مائتان وخمسون ألف دينار عراقي لا غير"], [1250000, "فقط مليون ومائتان وخمسون ألف دينار عراقي لا غير"], [2000000, "فقط مليونا دينار عراقي لا غير"],
    [12345678, "فقط اثنا عشر مليوناً وثلاثمائة وخمسة وأربعون ألفاً وستمائة وثمانية وسبعون ديناراً عراقياً لا غير"],
  ])("%i", (n, s) => expect(w(n)).toBe(s));
  it("rounds to whole dinars (no fils)", () => expect(w(1000.4)).toBe(w(1000)));
  it("falls back to English when the document is left-to-right", () => expect(amountInWords(1250, "IQD", "ltr")).toContain("Iraqi dinars"));
  it("returns nothing for a currency with no wording rather than guessing", () => expect(amountInWords(5, "XYZ", "rtl")).toBe(""));
});
describe("dinar formatting and totals", () => {
  it("shows whole dinars with the Arabic symbol and groups thousands", () => { expect(money(1250000, "IQD")).toBe("1,250,000 د.ع"); expect(money(1250000.6, "IQD", false)).toBe("1,250,001 IQD"); });
  it("invoice totals: discount then no tax", () => {
    const s = { currency: "IQD", items: [blankItem({ qty: "1200", rate: "250" }), blankItem({ qty: "35", rate: "1500" })], taxRate: "", taxInclusive: false, discountType: "pct", discount: "5", shipping: "", paid: "100000" } as unknown as DocState;
    const t = totals(KINDS.invoice, s);
    expect(t.subtotal).toBe(352500);
    expect(t.total).toBe(334875);
  });
  it("receipt and payment vouchers exist with three signature lines", () => { for (const k of ["receipt-voucher", "payment-voucher"] as const) { expect(KINDS[k].signatures).toHaveLength(3); expect(KINDS[k].cols).toEqual(["desc", "rate"]); } });
  it("phone numbers are isolated only in right-to-left text", () => { expect(isolateNumbers("+964 770 000 0000", true)).toContain("\u2066"); expect(isolateNumbers("+964 770 000 0000", false)).toBe("+964 770 000 0000"); });
});
