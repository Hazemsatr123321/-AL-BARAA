// The "amount in words" line for a document (Arabic tafqeet for dinars and other Arabic currencies, English otherwise).
import { langById, type LangId, type Opts } from "../amount-langs";
/** Currencies shown without decimals (the Iraqi dinar has no everyday subunit). */
const WHOLE = new Set(["IQD"]);
export const isWhole = (cur: string) => WHOLE.has(cur);

const OPTS: Opts = { style: "words", only: true, and: false, indian: false, mia: "مائة", mn: false };

/** Words for `amount` in `cur`, in the document's language. "" when the currency has no wording in either language. */
export function amountInWords(amount: number, cur: string, dir: "ltr" | "rtl"): string {
  const order: LangId[] = dir === "rtl" ? ["ar", "en"] : ["en", "ar"];
  for (const id of order) {
    const lang = langById(id);
    const c = lang.curs.find((x) => x.code === cur);
    if (!c) continue;
    const digits = isWhole(cur) ? 0 : c.digits;
    const neg = amount < 0;
    const scaled = Math.round(Math.abs(amount) * 10 ** digits);
    const major = BigInt(Math.floor(scaled / 10 ** digits));
    const minor = scaled % 10 ** digits;
    if (major > 10n ** 15n) return "";
    return lang.amount(neg, major, minor, { ...c, digits }, OPTS);
  }
  return "";
}
