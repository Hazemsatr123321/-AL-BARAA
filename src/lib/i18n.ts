// English first, then by language code.
const ALL_LOCALES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "ar", name: "العربية", dir: "rtl" },
  { code: "bho", name: "भोजपुरी", dir: "ltr" },
  { code: "de", name: "Deutsch", dir: "ltr" },
  { code: "es", name: "Español", dir: "ltr" },
  { code: "fr", name: "Français", dir: "ltr" },
  { code: "hi", name: "हिन्दी", dir: "ltr" },
  { code: "ja", name: "日本語", dir: "ltr" },
  { code: "kn", name: "ಕನ್ನಡ", dir: "ltr" },
  { code: "ko", name: "한국어", dir: "ltr" },
  { code: "mai", name: "मैथिली", dir: "ltr" },
  { code: "pl", name: "Polski", dir: "ltr" },
  { code: "pt", name: "Português", dir: "ltr" },
  { code: "skr", name: "سرائیکی", dir: "rtl" },
  { code: "ta", name: "தமிழ்", dir: "ltr" },
  { code: "te", name: "తెలుగు", dir: "ltr" },
  { code: "ur", name: "اردو", dir: "rtl" },
  { code: "vi", name: "Tiếng Việt", dir: "ltr" },
  { code: "zh", name: "简体中文", dir: "ltr" },
] as const;

export type Locale = (typeof ALL_LOCALES)[number]["code"];

// AL-BARAA: Arabic first. NEXT_PUBLIC_LOCALES (e.g. "ar,en") limits which languages are built: the full site is ~38,000
// static pages in 19 languages, too heavy for a default Netlify build; "ar,en" is about 4,000. Unset = all languages.
const ONLY = (process.env.NEXT_PUBLIC_LOCALES || "").split(",").map((x) => x.trim()).filter(Boolean);
export const LOCALES = (ONLY.length ? ALL_LOCALES.filter((l) => ONLY.includes(l.code) || l.code === "en") : ALL_LOCALES) as unknown as typeof ALL_LOCALES;
const wanted = (process.env.NEXT_PUBLIC_DEFAULT_LOCALE || "ar") as Locale;
export const DEFAULT_LOCALE: Locale = LOCALES.some((l) => l.code === wanted) ? wanted : "en";
export const LOCALE_CODES = LOCALES.map((l) => l.code) as Locale[];

export function isLocale(x: string): x is Locale {
  return (LOCALE_CODES as string[]).includes(x);
}
export function localeDir(l: Locale) {
  return LOCALES.find((x) => x.code === l)?.dir ?? "ltr";
}

// Site locales that browsers' Intl data barely covers, mapped to the closest well-supported one.
// Saraiki (skr) has no CLDR month names, plural rules or display names in browsers; Urdu is the closest.
const INTL_FALLBACK: Record<string, string> = { skr: "ur" };

/**
 * The locale to hand to Intl (NumberFormat, DateTimeFormat, PluralRules, DisplayNames, Collator,
 * toLocaleString, weekInfo...) for a site locale or `<html lang>` value. Same code for every locale
 * except the ones in INTL_FALLBACK (skr -> ur); Intl itself falls back to English after that.
 * Regional tags keep their region only when the language is unchanged ("ur-PK" stays, "skr-PK" -> "ur").
 */
export function intlLocale(l: string): string {
  const base = l.split("-")[0].toLowerCase();
  return INTL_FALLBACK[base] ?? l;
}

/** The page's `<html lang>`, ready for Intl (see intlLocale). `fallback` when there is no document. */
export function pageIntlLocale(fallback = "en"): string {
  return intlLocale((typeof document !== "undefined" && document.documentElement.lang) || fallback);
}
