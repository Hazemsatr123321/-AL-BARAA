// Twenty general, editable templates for Iraqi offices. They are NOT official forms of any ministry or department and use no
// government emblem; each department may require its own wording or form, so check with it before submitting.
import type { Dir } from "./rich-model";

export type Field = { key: string; label: string; type?: "text" | "textarea" | "date"; ph?: string };
export type Group = "letters" | "requests" | "records" | "forms" | "cv";
export type Template = { id: string; group: Group; title: string; desc: string; fields: Field[]; dir?: Dir; build: (v: Record<string, string>) => string };

export const GROUPS: { id: Group; label: string }[] = [
  { id: "letters", label: "كتب ومخاطبات" },
  { id: "requests", label: "طلبات" },
  { id: "records", label: "محاضر وتعهدات" },
  { id: "forms", label: "نماذج واستمارات" },
  { id: "cv", label: "سيرة ذاتية" },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const BLANK = "……………………………";
const val = (v: Record<string, string>, k: string, blank = BLANK) => (v[k]?.trim() ? esc(v[k].trim()) : blank);
const multi = (v: Record<string, string>, k: string) => esc(v[k] ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const p = (t: string, style = "") => `<p${style ? ` style="${style}"` : ""}>${t}</p>`;
const h = (t: string) => `<h2 style="text-align:center">${t}</h2>`;
const para = (v: Record<string, string>, k: string, blankLines = 3) => {
  const ls = multi(v, k);
  return (ls.length ? ls : Array.from({ length: blankLines }, () => BLANK + BLANK + BLANK)).map((l) => p(l)).join("");
};
const list = (v: Record<string, string>, k: string, n = 3, ordered = true) => {
  const ls = multi(v, k);
  const items = (ls.length ? ls : Array.from({ length: n }, () => BLANK + BLANK)).map((l) => `<li>${l}</li>`).join("");
  return ordered ? `<ol>${items}</ol>` : `<ul>${items}</ul>`;
};
const table = (rows: string[][], head?: string[]) =>
  `<table>${head ? `<tr>${head.map((x) => `<th>${x}</th>`).join("")}</tr>` : ""}${rows.map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;
const closing = "وتفضلوا بقبول فائق الاحترام والتقدير،";
const sign = (v: Record<string, string>, nameKey = "sender", titleKey = "title") =>
  p("&nbsp;") + p(`<b>${val(v, nameKey, "الاسم: ……………………")}</b>`, "text-align:left") + (titleKey === "none" ? "" : p(val(v, titleKey, "الصفة / المنصب: ……………………"), "text-align:left")) + p("التوقيع: ……………………", "text-align:left");
const to = (v: Record<string, string>) => p(`<b>السيد / ${val(v, "to", "…………………………")} المحترم</b>`) + p("تحية طيبة،") ;
const subject = (s: string) => p(`<b>م / ${s}</b>`);

const T = (id: string, group: Group, title: string, desc: string, fields: Field[], build: Template["build"], dir?: Dir): Template => ({ id, group, title, desc, fields, build, dir });
const TO: Field = { key: "to", label: "الجهة المخاطبة (مثلاً: مدير دائرة ...)", ph: "مدير الدائرة" };
const SENDER: Field = { key: "sender", label: "اسم المقدّم / الموقّع" };
const TITLE: Field = { key: "title", label: "الصفة / المنصب (اختياري)" };

export const TEMPLATES: Template[] = [
  T("official-letter", "letters", "كتاب رسمي", "كتاب صادر بصيغة المخاطبات الرسمية العامة.", [TO, { key: "subject", label: "الموضوع" }, { key: "body", label: "نص الكتاب", type: "textarea" }, SENDER, TITLE, { key: "copies", label: "نسخة منه إلى (سطر لكل جهة)", type: "textarea" }],
    (v) => to(v) + subject(val(v, "subject")) + para(v, "body") + p(closing) + sign(v) + (multi(v, "copies").length ? p("<b>نسخة منه إلى:</b>") + list(v, "copies", 0, false) : "")),

  T("gov-request", "requests", "طلب إلى دائرة حكومية", "طلب عام يقدَّم إلى دائرة أو جهة.", [TO, { key: "subject", label: "موضوع الطلب" }, { key: "name", label: "اسم مقدّم الطلب" }, { key: "address", label: "العنوان" }, { key: "phone", label: "الهاتف", ph: "+964 7XX XXX XXXX" }, { key: "body", label: "نص الطلب", type: "textarea" }, { key: "attach", label: "المرفقات (سطر لكل مرفق)", type: "textarea" }],
    (v) => to(v) + subject(val(v, "subject")) + p(`أتقدم إليكم أنا <b>${val(v, "name")}</b>، الساكن في ${val(v, "address")}، هاتف: ${val(v, "phone")}، بطلبي هذا راجياً التفضل بالموافقة على ما يأتي:`) + para(v, "body") + (multi(v, "attach").length ? p("<b>المرفقات:</b>") + list(v, "attach", 0) : "") + p("شاكراً لكم حسن تعاونكم.") + sign({ ...v, sender: v.name }, "sender", "none")),

  T("endorsement", "requests", "طلب تأييد", "طلب تأييد أو تزكية لشخص أو جهة.", [TO, { key: "person", label: "اسم الشخص / الجهة المراد تأييدها" }, { key: "relation", label: "صلة مقدّم الطلب به (مثلاً: موظف لدينا)" }, { key: "purpose", label: "الغرض من التأييد" }, { key: "body", label: "ما يُراد تأييده (اختياري)", type: "textarea" }, SENDER, TITLE],
    (v) => to(v) + subject("طلب تأييد") + p(`نرجو التفضل بتأييد <b>${val(v, "person")}</b>، ${val(v, "relation", "وهو ممن نعرفهم")}، وذلك ${val(v, "purpose", "لتقديمه إلى من يهمه الأمر")}.`) + para(v, "body", 1) + p(closing) + sign(v)),

  T("leave", "requests", "طلب إجازة", "طلب إجازة اعتيادية أو مرضية أو غيرها.", [TO, { key: "name", label: "اسم الموظف" }, { key: "job", label: "الوظيفة / القسم" }, { key: "kind", label: "نوع الإجازة", ph: "اعتيادية / مرضية / دراسية" }, { key: "from", label: "من تاريخ", type: "date" }, { key: "until", label: "إلى تاريخ", type: "date" }, { key: "days", label: "عدد الأيام" }, { key: "reason", label: "السبب", type: "textarea" }, { key: "phone", label: "هاتف التواصل أثناء الإجازة" }],
    (v) => to(v) + subject(`طلب إجازة ${val(v, "kind", "")}`) + p(`أرجو التفضل بالموافقة على منحي إجازة <b>${val(v, "kind", "اعتيادية")}</b> لمدة (${val(v, "days", "…")}) يوماً، اعتباراً من ${val(v, "from", "…/…/……")} ولغاية ${val(v, "until", "…/…/……")}.`) + p(`مقدّم الطلب: ${val(v, "name")}، ${val(v, "job")}.`) + p(`السبب: ${val(v, "reason")}`) + p(`هاتف التواصل أثناء الإجازة: ${val(v, "phone")}`) + p("مع الشكر والتقدير.") + sign({ ...v, sender: v.name }, "sender", "job")),

  T("transfer", "requests", "طلب نقل", "طلب نقل موظف من جهة أو قسم إلى آخر.", [TO, { key: "name", label: "اسم الموظف" }, { key: "job", label: "الوظيفة" }, { key: "from", label: "مكان العمل الحالي" }, { key: "dest", label: "مكان النقل المطلوب" }, { key: "reason", label: "أسباب الطلب", type: "textarea" }],
    (v) => to(v) + subject("طلب نقل") + p(`أنا الموظف <b>${val(v, "name")}</b>، ${val(v, "job")} في ${val(v, "from")}، أرجو التفضل بالموافقة على نقلي إلى ${val(v, "dest")}.`) + p("<b>أسباب الطلب:</b>") + para(v, "reason", 2) + p("راجياً التفضل بالموافقة، مع فائق الاحترام.") + sign({ ...v, sender: v.name }, "sender", "job")),

  T("extension", "requests", "طلب تمديد", "طلب تمديد مهلة أو مدة أو عقد.", [TO, { key: "what", label: "ما المطلوب تمديده (مهلة، عقد، إجازة ...)" }, { key: "old", label: "التاريخ الحالي للانتهاء", type: "date" }, { key: "new", label: "التاريخ الجديد المطلوب", type: "date" }, { key: "reason", label: "مبررات التمديد", type: "textarea" }, SENDER, TITLE],
    (v) => to(v) + subject(`طلب تمديد ${val(v, "what", "")}`) + p(`نرجو التفضل بالموافقة على تمديد <b>${val(v, "what")}</b> الذي ينتهي بتاريخ ${val(v, "old", "…/…/……")} إلى تاريخ ${val(v, "new", "…/…/……")}.`) + p("<b>المبررات:</b>") + para(v, "reason", 2) + p(closing) + sign(v)),

  T("appeal", "requests", "طلب استرحام", "طلب رجاء بالنظر بعين الرأفة في موضوع معين.", [TO, { key: "name", label: "اسم مقدّم الطلب" }, { key: "case", label: "موضوع الطلب باختصار" }, { key: "body", label: "تفاصيل الحال والمبررات الإنسانية", type: "textarea" }, { key: "ask", label: "ما يُرجى النظر فيه" }],
    (v) => to(v) + subject("طلب استرحام") + p(`أتقدم إليكم أنا <b>${val(v, "name")}</b> بهذا الطلب بخصوص: ${val(v, "case")}.`) + para(v, "body") + p(`وعليه أرجو التفضل بالنظر بعين العطف والرأفة في طلبي، ${val(v, "ask", "والموافقة على ما أروم إليه")}.`) + p("ولكم جزيل الشكر والامتنان.") + sign({ ...v, sender: v.name }, "sender", "none")),

  T("data-correction", "requests", "طلب تصحيح بيانات", "طلب تصحيح معلومة خاطئة في وثيقة أو سجل.", [TO, { key: "name", label: "اسم مقدّم الطلب" }, { key: "doc", label: "الوثيقة أو السجل المراد تصحيحه" }, { key: "wrong", label: "البيان الخاطئ" }, { key: "right", label: "البيان الصحيح" }, { key: "evidence", label: "المستندات المؤيدة (سطر لكل مستند)", type: "textarea" }],
    (v) => to(v) + subject("طلب تصحيح بيانات") + p(`أنا <b>${val(v, "name")}</b>، أرجو التفضل بتصحيح البيانات الواردة في ${val(v, "doc")} وفق الآتي:`) + table([[val(v, "wrong"), val(v, "right")]], ["البيان الخاطئ", "البيان الصحيح"]) + p("<b>المستندات المؤيدة:</b>") + list(v, "evidence", 3) + p("شاكراً لكم تعاونكم.") + sign({ ...v, sender: v.name }, "sender", "none")),

  T("thanks", "letters", "كتاب شكر وتقدير", "كتاب شكر لشخص أو جهة على جهد أو تعاون.", [TO, { key: "reason", label: "سبب الشكر", type: "textarea" }, SENDER, TITLE],
    (v) => to(v) + subject("شكر وتقدير") + p("يسرنا أن نتقدم إليكم بأسمى آيات الشكر والتقدير لما بذلتموه من جهد وتعاون، وذلك:") + para(v, "reason", 2) + p("وإننا إذ نثمّن هذا الجهد، نتمنى لكم دوام التوفيق والنجاح.") + p(closing) + sign(v)),

  T("meeting-minutes", "records", "محضر اجتماع", "محضر رسمي عام لاجتماع مع الحضور والقرارات.", [{ key: "topic", label: "موضوع الاجتماع" }, { key: "date", label: "التاريخ", type: "date" }, { key: "time", label: "الوقت" }, { key: "place", label: "المكان" }, { key: "attendees", label: "الحضور (سطر لكل اسم)", type: "textarea" }, { key: "agenda", label: "جدول الأعمال (سطر لكل بند)", type: "textarea" }, { key: "decisions", label: "القرارات والتوصيات (سطر لكل قرار)", type: "textarea" }, { key: "next", label: "موعد الاجتماع القادم" }, { key: "sender", label: "كاتب المحضر" }],
    (v) => h("محضر اجتماع") + p(`عُقد اجتماع بشأن <b>${val(v, "topic")}</b> بتاريخ ${val(v, "date", "…/…/……")} الساعة ${val(v, "time", "……")} في ${val(v, "place")}.`) + p("<b>أولاً: الحضور</b>") + list(v, "attendees", 4) + p("<b>ثانياً: جدول الأعمال</b>") + list(v, "agenda", 3) + p("<b>ثالثاً: القرارات والتوصيات</b>") + list(v, "decisions", 3) + p(`موعد الاجتماع القادم: ${val(v, "next")}`) + p("&nbsp;") + p(`كاتب المحضر: <b>${val(v, "sender")}</b> &nbsp;&nbsp;&nbsp; التوقيع: ……………`) + p("توقيعات الحاضرين:") + table([["", ""], ["", ""]], ["الاسم والتوقيع", "الاسم والتوقيع"])),

  T("handover", "records", "محضر استلام وتسليم", "محضر تسليم مواد أو أجهزة أو مستندات بين طرفين.", [{ key: "date", label: "التاريخ", type: "date" }, { key: "place", label: "المكان" }, { key: "giver", label: "المسلِّم (الاسم والصفة)" }, { key: "receiver", label: "المستلِم (الاسم والصفة)" }, { key: "items", label: "المواد المسلَّمة (سطر لكل مادة: الوصف - العدد)", type: "textarea" }, { key: "notes", label: "ملاحظات على الحالة", type: "textarea" }],
    (v) => { const it = multi(v, "items"); return h("محضر استلام وتسليم") + p(`في يوم ${val(v, "date", "…/…/……")} وفي ${val(v, "place")} جرى تسليم المواد المبينة أدناه من <b>${val(v, "giver")}</b> (المسلِّم) إلى <b>${val(v, "receiver")}</b> (المستلِم):`) + table((it.length ? it : ["", "", ""]).map((l, i) => { const [a, b] = l.split(/\s+-\s+/); return [String(i + 1), a ?? "", b ?? ""]; }), ["ت", "الوصف", "العدد / الملاحظة"]) + p("<b>ملاحظات على حالة المواد:</b>") + para(v, "notes", 1) + p("وقد جرى التسليم والاستلام بحالة جيدة ما لم يُذكر خلاف ذلك أعلاه، وحُرر هذا المحضر بنسختين.") + table([["", ""]], ["المسلِّم (الاسم والتوقيع)", "المستلِم (الاسم والتوقيع)"]); }),

  T("undertaking", "records", "تعهد خطي", "تعهد خطي عام يوقّعه الشخص بنفسه.", [{ key: "name", label: "اسم المتعهِّد" }, { key: "address", label: "العنوان" }, { key: "body", label: "نص التعهد (ما يتعهد به)", type: "textarea" }, { key: "date", label: "التاريخ", type: "date" }, { key: "witness", label: "الشاهد (اختياري)" }],
    (v) => h("تعهد خطي") + p(`أنا المتعهِّد <b>${val(v, "name")}</b>، الساكن في ${val(v, "address")}، أتعهد بكامل قواي العقلية وبإرادتي الحرة بما يأتي:`) + para(v, "body", 3) + p("وأتحمل كامل المسؤولية القانونية عن أي إخلال بما ورد في هذا التعهد.") + p(`التاريخ: ${val(v, "date", "…/…/……")}`) + p("&nbsp;") + p(`المتعهِّد: <b>${val(v, "name")}</b> &nbsp;&nbsp; التوقيع: ……………`, "text-align:left") + (v.witness?.trim() ? p(`الشاهد: ${val(v, "witness")} &nbsp;&nbsp; التوقيع: ……………`, "text-align:left") : "")),

  T("declaration", "records", "إقرار خطي", "إقرار خطي عام بواقعة أو حالة.", [{ key: "name", label: "اسم المُقرّ" }, { key: "address", label: "العنوان" }, { key: "body", label: "نص الإقرار", type: "textarea" }, { key: "date", label: "التاريخ", type: "date" }, { key: "witness", label: "الشاهد (اختياري)" }],
    (v) => h("إقرار خطي") + p(`أقرّ أنا <b>${val(v, "name")}</b>، الساكن في ${val(v, "address")}، بما يأتي:`) + para(v, "body", 3) + p("وهذا إقرار مني بصحة ما ورد أعلاه، وأتحمل المسؤولية القانونية عن صحته.") + p(`التاريخ: ${val(v, "date", "…/…/……")}`) + p("&nbsp;") + p(`المُقرّ: <b>${val(v, "name")}</b> &nbsp;&nbsp; التوقيع: ……………`, "text-align:left") + (v.witness?.trim() ? p(`الشاهد: ${val(v, "witness")} &nbsp;&nbsp; التوقيع: ……………`, "text-align:left") : "")),

  T("personal-data", "forms", "استمارة بيانات شخصية", "استمارة جدولية تُملأ بالقلم أو من هنا ثم تُطبع.", [{ key: "name", label: "الاسم الرباعي واللقب" }, { key: "mother", label: "اسم الأم الثلاثي" }, { key: "birth", label: "تاريخ ومحل الولادة" }, { key: "marital", label: "الحالة الاجتماعية" }, { key: "kids", label: "عدد الأولاد" }, { key: "address", label: "عنوان السكن" }, { key: "phone", label: "رقم الهاتف", ph: "+964 7XX XXX XXXX" }, { key: "edu", label: "التحصيل الدراسي" }, { key: "job", label: "الوظيفة / المهنة" }],
    (v) => h("استمارة بيانات شخصية") + table([["الاسم الرباعي واللقب", val(v, "name", "")], ["اسم الأم الثلاثي", val(v, "mother", "")], ["تاريخ ومحل الولادة", val(v, "birth", "")], ["الحالة الاجتماعية", val(v, "marital", "")], ["عدد الأولاد", val(v, "kids", "")], ["عنوان السكن", val(v, "address", "")], ["رقم الهاتف", val(v, "phone", "")], ["التحصيل الدراسي", val(v, "edu", "")], ["الوظيفة / المهنة", val(v, "job", "")]].map(([a, b]) => [`<b>${a}</b>`, b || "&nbsp;"])) + p("أقرّ بصحة البيانات أعلاه.") + p("التاريخ: …/…/…… &nbsp;&nbsp;&nbsp; التوقيع: ……………", "text-align:left")),

  T("referral", "forms", "نموذج إحالة", "إحالة معاملة أو كتاب من جهة إلى أخرى مع التوجيه.", [{ key: "to", label: "المحال إليه" }, { key: "from", label: "المحيل" }, { key: "item", label: "المحال (رقم المعاملة / الموضوع)" }, { key: "instr", label: "التوجيه المطلوب", type: "textarea" }, { key: "sender", label: "اسم الموقّع" }, TITLE],
    (v) => h("إحالة") + p(`إلى: <b>${val(v, "to")}</b>`) + p(`من: ${val(v, "from")}`) + p(`الموضوع المحال: ${val(v, "item")}`) + p("<b>التوجيه:</b>") + para(v, "instr", 2) + p("للتفضل بالاطلاع واتخاذ ما يلزم.") + sign(v)),

  T("admin-memo", "letters", "نموذج مخاطبة إدارية", "مخاطبة داخلية بين الأقسام والشعب.", [{ key: "to", label: "إلى (القسم / الشعبة)" }, { key: "via", label: "عن طريق (اختياري)" }, { key: "subject", label: "الموضوع" }, { key: "body", label: "نص المخاطبة", type: "textarea" }, SENDER, TITLE],
    (v) => p(`<b>إلى / ${val(v, "to")}</b>`) + (v.via?.trim() ? p(`<b>عن طريق / ${val(v, "via")}</b>`) : "") + subject(val(v, "subject")) + para(v, "body") + p("للتفضل بالاطلاع وإجراء ما يلزم، مع التقدير.") + sign(v)),

  T("job-application", "requests", "طلب تقديم وظيفة", "طلب توظيف مع نبذة عن المؤهلات.", [{ key: "to", label: "الجهة / الشركة" }, { key: "position", label: "الوظيفة المطلوبة" }, { key: "name", label: "الاسم" }, { key: "edu", label: "المؤهل العلمي" }, { key: "exp", label: "الخبرات (سطر لكل خبرة)", type: "textarea" }, { key: "phone", label: "الهاتف" }, { key: "email", label: "البريد الإلكتروني" }],
    (v) => to(v) + subject(`التقدم لوظيفة ${val(v, "position", "")}`) + p(`أتقدم إليكم أنا <b>${val(v, "name")}</b> راغباً بالعمل لديكم في وظيفة <b>${val(v, "position")}</b>، وأحمل ${val(v, "edu", "المؤهل العلمي المطلوب")}.`) + p("<b>أبرز خبراتي:</b>") + list(v, "exp", 3, false) + p(`للتواصل: هاتف ${val(v, "phone")}، بريد إلكتروني: ${val(v, "email")}`) + p("أرفقت سيرتي الذاتية، وأرجو التفضل بإتاحة فرصة المقابلة، مع الشكر.") + sign({ ...v, sender: v.name }, "sender", "none")),

  T("training-request", "requests", "طلب تدريب", "طلب الانضمام إلى برنامج تدريب أو تدرّب ميداني.", [TO, { key: "name", label: "الاسم" }, { key: "edu", label: "المرحلة الدراسية / التخصص" }, { key: "field", label: "مجال التدريب المطلوب" }, { key: "period", label: "مدة التدريب المقترحة" }, { key: "reason", label: "الدافع والأهداف", type: "textarea" }, { key: "phone", label: "الهاتف" }],
    (v) => to(v) + subject("طلب تدريب") + p(`أرجو التفضل بقبولي للتدرّب لديكم في مجال <b>${val(v, "field")}</b> لمدة ${val(v, "period")}. أنا <b>${val(v, "name")}</b>، ${val(v, "edu")}.`) + p("<b>الدافع والأهداف:</b>") + para(v, "reason", 2) + p(`للتواصل: ${val(v, "phone")}`) + p("شاكراً لكم حسن اهتمامكم.") + sign({ ...v, sender: v.name }, "sender", "none")),

  T("cv-ar", "cv", "سيرة ذاتية (عربي)", "سيرة ذاتية عربية منظمة.", [{ key: "name", label: "الاسم" }, { key: "jobtitle", label: "المسمى المهني" }, { key: "phone", label: "الهاتف" }, { key: "email", label: "البريد الإلكتروني" }, { key: "address", label: "المدينة / العنوان" }, { key: "summary", label: "نبذة مختصرة", type: "textarea" }, { key: "exp", label: "الخبرات (سطر لكل خبرة: المسمى - الجهة - المدة)", type: "textarea" }, { key: "edu", label: "التعليم (سطر لكل شهادة)", type: "textarea" }, { key: "skills", label: "المهارات (سطر لكل مهارة)", type: "textarea" }, { key: "langs", label: "اللغات (سطر لكل لغة)", type: "textarea" }],
    (v) => `<h1 style="text-align:center">${val(v, "name", "الاسم الكامل")}</h1>` + p(`<b>${val(v, "jobtitle", "المسمى المهني")}</b>`, "text-align:center") + p(`${val(v, "address", "")} &nbsp;|&nbsp; ${val(v, "phone", "")} &nbsp;|&nbsp; ${val(v, "email", "")}`, "text-align:center") + "<hr>" + "<h3>نبذة</h3>" + para(v, "summary", 2) + "<h3>الخبرات</h3>" + list(v, "exp", 3, false) + "<h3>التعليم</h3>" + list(v, "edu", 2, false) + "<h3>المهارات</h3>" + list(v, "skills", 4, false) + "<h3>اللغات</h3>" + list(v, "langs", 2, false)),

  T("cv-en", "cv", "سيرة ذاتية (إنجليزي)", "English CV, left-to-right.", [{ key: "name", label: "Name" }, { key: "jobtitle", label: "Job title" }, { key: "phone", label: "Phone" }, { key: "email", label: "Email" }, { key: "address", label: "City / address" }, { key: "summary", label: "Summary", type: "textarea" }, { key: "exp", label: "Experience (one per line: title - company - period)", type: "textarea" }, { key: "edu", label: "Education (one per line)", type: "textarea" }, { key: "skills", label: "Skills (one per line)", type: "textarea" }, { key: "langs", label: "Languages (one per line)", type: "textarea" }],
    (v) => `<h1 style="text-align:center">${val(v, "name", "Full Name")}</h1>` + p(`<b>${val(v, "jobtitle", "Job Title")}</b>`, "text-align:center") + p(`${val(v, "address", "")} &nbsp;|&nbsp; ${val(v, "phone", "")} &nbsp;|&nbsp; ${val(v, "email", "")}`, "text-align:center") + "<hr>" + "<h3>Summary</h3>" + para(v, "summary", 2) + "<h3>Experience</h3>" + list(v, "exp", 3, false) + "<h3>Education</h3>" + list(v, "edu", 2, false) + "<h3>Skills</h3>" + list(v, "skills", 4, false) + "<h3>Languages</h3>" + list(v, "langs", 2, false), "ltr"),
];
