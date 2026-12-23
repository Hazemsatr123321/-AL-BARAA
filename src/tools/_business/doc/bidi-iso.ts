/**
 * In a right-to-left paragraph a phone number such as "+964 770 000 0000" is split at its spaces and the groups come out
 * in reverse order. Wrapping each number in a left-to-right isolate (LRI ... PDI) keeps it whole. The marks are invisible
 * and ignored by the PDF text engine's glyph mapping.
 */
const PHONE = /\+?\d[\d ().-]{5,}\d/g;
export const isolateNumbers = (s: string, rtl: boolean): string => (rtl ? s.replace(PHONE, (m) => `\u2066${m}\u2069`) : s);
