// Built-in wording for the features added for Iraqi offices, so every document tool (and every language) has labels
// without each pack repeating them. A tool's own strings (t) win when present.
const AR: Record<string, string> = {
  wordsLabel: "المبلغ كتابةً", wordsOption: "كتابة المبلغ بالحروف", sealTitle: "الختم والتوقيع", sealHint: "ارفع صورة ختمك وتوقيعك أو ارسم التوقيع. تبقى الصور في متصفحك ولا تُرفع إلى أي خادم، ولا تُنشأ أختام من الأداة.",
  stampAdd: "رفع صورة الختم", stampLabel: "الختم", signAdd: "رفع صورة التوقيع", signDraw: "رسم التوقيع", signLabel: "التوقيع", signClear: "مسح", signSave: "اعتماد التوقيع", signCancel: "إلغاء", signPad: "ارسم توقيعك هنا بإصبعك أو بالفأرة",
  remove: "إزالة", pageOf: "صفحة {n} من {total}", sig_issuer: "التوقيع والختم", sig_manager: "المدير / المخوّل", sig_accountant: "المحاسب", sig_receiver: "المستلم", badImage: "تعذرت قراءة هذه الصورة.",
};
const EN: Record<string, string> = {
  wordsLabel: "Amount in words", wordsOption: "Write the amount in words", sealTitle: "Stamp and signature", sealHint: "Upload an image of your stamp and signature, or draw the signature. Images stay in your browser and are never uploaded; the tool never creates stamps.",
  stampAdd: "Upload stamp image", stampLabel: "Stamp", signAdd: "Upload signature image", signDraw: "Draw signature", signLabel: "Signature", signClear: "Clear", signSave: "Use signature", signCancel: "Cancel", signPad: "Draw your signature here with a finger or mouse",
  remove: "Remove", pageOf: "Page {n} of {total}", sig_issuer: "Signature and stamp", sig_manager: "Manager / authorized", sig_accountant: "Accountant", sig_receiver: "Receiver", badImage: "This image could not be read.",
};
/** Label lookup: the tool's strings first, then the built-in Arabic or English wording. */
export function lab(t: Record<string, string>, key: string, rtl: boolean): string {
  return t[key] ?? (rtl ? AR[key] : EN[key]) ?? EN[key] ?? key;
}
