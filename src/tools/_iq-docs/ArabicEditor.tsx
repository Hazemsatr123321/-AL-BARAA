"use client";
// Arabic document editor: right-to-left by default, letterhead, tables, images, page breaks, 20 fillable templates,
// print, and a real PDF export (selectable Arabic text, page numbers). Documents stay in this browser (localStorage).
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Check, ErrorText, Field, Panel, type ToolProps } from "../kit";
import { PAPERS, type Dir, type Paper, type RichDoc } from "./rich-model";
import { TEMPLATES, GROUPS, type Template } from "./templates";
import { EXTRA_SETS } from "./templates-extra";
import { sanitizeHtml } from "./sanitize";

const KEY = "albaraa:arabic-doc:v1";
const AR: Record<string, string> = {
  gallery: "اختر قالباً أو ابدأ بمستند فارغ", blank: "مستند فارغ", blankDesc: "ابدأ الكتابة من الصفر.", useTpl: "استخدام القالب", fillTitle: "املأ بيانات القالب (يمكنك ترك أي حقل فارغاً وتعبئته بالقلم بعد الطباعة)", create: "إنشاء المستند", back: "رجوع",
  noteTpl: "القوالب عامة وقابلة للتعديل وليست نماذج معتمدة من أي وزارة أو دائرة؛ تحقق من الجهة المختصة قبل التقديم.",
  restored: "تمت استعادة آخر مسودة محفوظة في هذا المتصفح.", newDoc: "مستند جديد", confirmNew: "سيُستبدل المستند الحالي. متابعة؟", wipe: "حذف المسودة المحفوظة", wiped: "حُذفت المسودة من هذا المتصفح.",
  bold: "عريض", underline: "تسطير", right: "يمين", center: "وسط", left: "يسار", justify: "ضبط", ul: "نقاط", ol: "ترقيم", indent: "إزاحة", outdent: "تقليل الإزاحة", table: "جدول", image: "صورة", hr: "خط فاصل", pb: "فاصل صفحة", undo: "تراجع", redo: "إعادة", rtl: "RTL", ltr: "LTR", color: "لون", rows: "صفوف", cols: "أعمدة",
  addRow: "+ صف", addCol: "+ عمود", delTable: "حذف الجدول", p: "فقرة", h1: "عنوان 1", h2: "عنوان 2", h3: "عنوان 3", size: "الحجم",
  lh: "الترويسة (اسم الجهة والشعار)", lhOn: "إظهار الترويسة", org: "اسم الجهة", sub: "سطر فرعي (القسم / النشاط)", line: "العنوان والهاتف", logo: "شعار الجهة (صورتك أنت)", ref: "العدد", date: "التاريخ", today: "اليوم", everyPage: "تكرار الترويسة المختصرة في كل صفحة", removeLogo: "إزالة الشعار",
  page: "الصفحة والتنسيق", paper: "حجم الورق", landscape: "أفقي", margin: "الهوامش (ملم)", fontSize: "حجم الخط (نقطة)", lineHeight: "تباعد الأسطر", dir: "اتجاه المستند", footer: "نص التذييل", pageNums: "ترقيم الصفحات (صفحة 1 من 3)", accent: "لون الترويسة",
  export: "الإخراج", preview: "معاينة PDF", pdf: "تنزيل PDF", print: "طباعة", working: "جارٍ التجهيز…", fontsNote: "يستخدم PDF خط Noto Sans Arabic ويُحمَّل مرة واحدة من الإنترنت ثم يُحفظ في المتصفح.", lossy: "بعض الرموز لا يدعمها الخط وظهرت كعلامة استفهام.",
  printNote: "الطباعة تستخدم نافذة الطباعة في المتصفح وطابعتك المتصلة. لا نتحكم بالطابعة مباشرة. إن لم يظهر ترقيم الصفحات في الطباعة فاستخدم «تنزيل PDF» ثم اطبعه.",
  saved: "يُحفظ تلقائياً في هذا المتصفح فقط، ولا يُرفع أي شيء إلى خادم.", badImage: "تعذرت قراءة الصورة.", close: "إغلاق", ph: "اكتب هنا…",
};
const EN: Record<string, string> = {
  gallery: "Pick a template or start blank", blank: "Blank document", blankDesc: "Start writing from scratch.", useTpl: "Use template", fillTitle: "Fill in the template (leave any field empty to complete it by hand after printing)", create: "Create document", back: "Back",
  noteTpl: "Templates are general and editable, not approved forms of any ministry or department; check with the relevant authority before submitting.",
  restored: "Your last saved draft in this browser was restored.", newDoc: "New document", confirmNew: "The current document will be replaced. Continue?", wipe: "Delete saved draft", wiped: "The draft was deleted from this browser.",
  bold: "Bold", underline: "Underline", right: "Right", center: "Center", left: "Left", justify: "Justify", ul: "Bullets", ol: "Numbered", indent: "Indent", outdent: "Outdent", table: "Table", image: "Image", hr: "Rule", pb: "Page break", undo: "Undo", redo: "Redo", rtl: "RTL", ltr: "LTR", color: "Color", rows: "Rows", cols: "Cols",
  addRow: "+ Row", addCol: "+ Col", delTable: "Delete table", p: "Paragraph", h1: "Heading 1", h2: "Heading 2", h3: "Heading 3", size: "Size",
  lh: "Letterhead (organisation name and logo)", lhOn: "Show letterhead", org: "Organisation name", sub: "Sub line (department / activity)", line: "Address and phone", logo: "Logo (your own image)", ref: "Ref. no.", date: "Date", today: "Today", everyPage: "Repeat a compact letterhead on every page", removeLogo: "Remove logo",
  page: "Page and layout", paper: "Paper size", landscape: "Landscape", margin: "Margins (mm)", fontSize: "Font size (pt)", lineHeight: "Line spacing", dir: "Document direction", footer: "Footer text", pageNums: "Page numbers (Page 1 of 3)", accent: "Letterhead colour",
  export: "Output", preview: "Preview PDF", pdf: "Download PDF", print: "Print", working: "Preparing…", fontsNote: "The PDF uses the Noto Sans Arabic font, downloaded once and then cached in your browser.", lossy: "Some characters are not in the font and show as ?.",
  printNote: "Printing uses your browser's print dialog and your connected printer; we do not control the printer directly. If page numbers are missing in print, use Download PDF and print that.",
  saved: "Saved automatically in this browser only; nothing is uploaded.", badImage: "Could not read the image.", close: "Close", ph: "Type here…",
};

const blankDoc = (dir: Dir = "rtl"): RichDoc => ({
  v: 1, paper: "a4", landscape: false, margin: 20, font: "", size: 13, lineHeight: 1.6, dir, accent: "#ea580c",
  letterhead: { enabled: true, org: "", sub: "", line: "", logo: "", ref: "", date: "", everyPage: false }, footerText: "", pageNumbers: true, html: "<p><br></p>",
});

const btn = "rounded-lg border border-border bg-surface-card px-2.5 py-1.5 text-[13px] font-medium text-text-primary hover:border-border-hover focus-visible:shadow-focus focus-visible:outline-none";
const input = "w-full rounded-lg border border-border bg-surface-card px-3 py-2 text-sm text-text-primary focus-visible:shadow-focus focus-visible:outline-none";
const today = () => new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Baghdad" });

async function imgToData(file: File, max: number): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const cv = document.createElement("canvas"); cv.width = Math.round(im.naturalWidth * k); cv.height = Math.round(im.naturalHeight * k);
    const ctx = cv.getContext("2d")!;
    if (file.type !== "image/png") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, cv.width, cv.height); }
    ctx.drawImage(im, 0, 0, cv.width, cv.height);
    return file.type === "image/png" || file.type === "image/webp" ? cv.toDataURL("image/png") : cv.toDataURL("image/jpeg", 0.88);
  } finally { URL.revokeObjectURL(url); }
}

export default function ArabicEditor({ t, mode = "editor", set }: ToolProps & { mode?: "editor" | "templates"; set?: "realestate" | "travel" }) {
  const LIST = set ? EXTRA_SETS[set] : TEMPLATES;
  const [rtlUi, setRtlUi] = useState(true);
  useEffect(() => setRtlUi(!document.documentElement.lang.startsWith("en")), []);
  const L = (k: string) => t[k] ?? (rtlUi ? AR : EN)[k] ?? k;

  const [phase, setPhase] = useState<"gallery" | "form" | "edit">(mode === "templates" ? "gallery" : "edit");
  const [doc, setDoc] = useState<RichDoc>(blankDoc());
  const [tpl, setTpl] = useState<Template | null>(null);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [group, setGroup] = useState<string>("all");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [pdfUrl, setPdfUrl] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const loadTok = useRef(0);
  const [tok, setTok] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const logoIn = useRef<HTMLInputElement>(null);
  const imgIn = useRef<HTMLInputElement>(null);
  const [tbl, setTbl] = useState({ r: 3, c: 3 });

  const apply = useCallback((d: RichDoc) => { setDoc(d); loadTok.current++; setTok(loadTok.current); }, []);

  // restore the saved draft
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw) as RichDoc; if (d?.v === 1) { d.html = sanitizeHtml(d.html); apply({ ...blankDoc(), ...d, letterhead: { ...blankDoc().letterhead, ...d.letterhead } }); setMsg(L("restored")); } }
    } catch { /* ignore a corrupt draft */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (body.current) body.current.innerHTML = doc.html; }, [tok]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useCallback((d: RichDoc) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* storage full */ } }, 600); }, []);
  const upd = (p: Partial<RichDoc>) => setDoc((d) => { const n = { ...d, ...p }; save(n); return n; });
  const updLh = (p: Partial<RichDoc["letterhead"]>) => setDoc((d) => { const n = { ...d, letterhead: { ...d.letterhead, ...p } }; save(n); return n; });
  const readBody = () => { const html = body.current?.innerHTML ?? doc.html; return html; };
  const onInput = () => upd({ html: readBody() });

  // ---------- editing commands ----------
  const cmd = (c: string, v?: string) => { body.current?.focus(); document.execCommand("styleWithCSS", false, "true"); document.execCommand(c, false, v); onInput(); };
  const block = (tag: string) => cmd("formatBlock", tag);
  const setBlockDir = (d: Dir) => {
    const sel = window.getSelection(); let n: Node | null = sel?.anchorNode ?? null;
    while (n && n !== body.current && !(n instanceof HTMLElement && /^(P|DIV|H[1-6]|LI|TD|TH|BLOCKQUOTE)$/.test(n.tagName))) n = n.parentNode;
    if (n instanceof HTMLElement && n !== body.current) { n.setAttribute("dir", d); onInput(); }
  };
  const cell = () => { const sel = window.getSelection(); let n: Node | null = sel?.anchorNode ?? null; while (n && !(n instanceof HTMLElement && /^(TD|TH)$/.test(n.tagName))) n = n.parentNode; return n as HTMLTableCellElement | null; };
  const insertTable = () => {
    const rows = Math.min(12, Math.max(1, tbl.r)), cols = Math.min(8, Math.max(1, tbl.c));
    const tr = (th: boolean) => `<tr>${Array.from({ length: cols }, () => (th ? "<th><br></th>" : "<td><br></td>")).join("")}</tr>`;
    cmd("insertHTML", `<table>${tr(true)}${Array.from({ length: rows - 1 }, () => tr(false)).join("")}</table><p><br></p>`);
  };
  const tableOp = (op: "row" | "col" | "del") => {
    const c = cell(); if (!c) return;
    const table = c.closest("table")!;
    if (op === "del") table.remove();
    else if (op === "row") { const tr = c.parentElement as HTMLTableRowElement; const n = tr.cloneNode(true) as HTMLTableRowElement; n.querySelectorAll("td,th").forEach((x) => { x.innerHTML = "<br>"; }); tr.after(n); }
    else { const i = (c as HTMLTableCellElement).cellIndex; table.querySelectorAll("tr").forEach((r) => { const src = r.cells[i]; if (!src) return; const n = document.createElement(src.tagName.toLowerCase()); n.innerHTML = "<br>"; src.after(n); }); }
    onInput();
  };
  const pickImage = async (f: File | undefined) => {
    if (!f) return; setErr("");
    try { cmd("insertHTML", `<img src="${await imgToData(f, 1100)}" style="max-width:100%">`); } catch { setErr(L("badImage")); }
  };

  // ---------- templates ----------
  const startTemplate = (tp: Template) => { setTpl(tp); setVals({}); setPhase("form"); };
  const createFromTemplate = () => {
    if (!tpl) return;
    const d = { ...blankDoc(tpl.dir ?? "rtl"), letterhead: doc.letterhead, footerText: doc.footerText, accent: doc.accent, html: tpl.build(vals) };
    d.letterhead = { ...d.letterhead, date: d.letterhead.date || today() };
    apply(d); save(d); setPhase("edit"); setMsg("");
  };
  const fresh = () => { if (!confirm(L("confirmNew"))) return; const d = { ...blankDoc(doc.dir), letterhead: doc.letterhead, footerText: doc.footerText }; apply(d); save(d); setPhase("gallery"); setMsg(""); };

  // ---------- output ----------
  const buildPdf = async (): Promise<Uint8Array | null> => {
    setBusy(true); setErr("");
    try {
      const { exportRichPdf } = await import("./rich-pdf");
      const r = await exportRichPdf({ ...doc, html: readBody() });
      if (r.lossy) setMsg(L("lossy"));
      return r.bytes;
    } catch (e) { setErr(String((e as Error).message || e)); return null; } finally { setBusy(false); }
  };
  const downloadPdf = async () => { const b = await buildPdf(); if (!b) return; const a = document.createElement("a"); const u = URL.createObjectURL(new Blob([b as BlobPart], { type: "application/pdf" })); a.href = u; a.download = "document.pdf"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  const previewPdf = async () => { const b = await buildPdf(); if (!b) return; if (pdfUrl) URL.revokeObjectURL(pdfUrl); setPdfUrl(URL.createObjectURL(new Blob([b as BlobPart], { type: "application/pdf" }))); };
  const printDoc = () => {
    const [pw, ph] = PAPERS[doc.paper]; const lh = doc.letterhead; const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const head = lh.enabled ? `<div class="lh">${lh.logo ? `<img src="${lh.logo}" class="logo">` : ""}<div class="lt"><div class="org">${esc(lh.org)}</div><div>${esc(lh.sub)}</div><div class="sm">${esc(lh.line)}</div></div></div>${lh.ref || lh.date ? `<div class="rd"><b>${lh.ref ? `${doc.dir === "rtl" ? "العدد:" : "Ref:"} ${esc(lh.ref)}` : ""}</b><b>${lh.date ? `${doc.dir === "rtl" ? "التاريخ:" : "Date:"} ${esc(lh.date)}` : ""}</b></div>` : ""}` : "";
    const html = `<!doctype html><html dir="${doc.dir}" lang="${doc.dir === "rtl" ? "ar" : "en"}"><head><meta charset="utf-8"><title>${esc(lh.org || "document")}</title><style>
@page{size:${doc.paper === "letter" ? "letter" : doc.paper.toUpperCase()} ${doc.landscape ? "landscape" : "portrait"};margin:${doc.margin}mm;${doc.pageNumbers ? `@bottom-center{content:"${doc.dir === "rtl" ? "صفحة " : "Page "}" counter(page) "${doc.dir === "rtl" ? " من " : " of "}" counter(pages);font:10px sans-serif;color:#6b7280}` : ""}}
body{font:${doc.size}pt/${doc.lineHeight} "Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif;color:#111827;margin:0}
.lh{display:flex;align-items:center;gap:12px;border-bottom:2px solid ${doc.accent};padding-bottom:8px;margin-bottom:10px;${doc.dir === "rtl" ? "flex-direction:row" : "flex-direction:row-reverse"}}.lt{flex:1;text-align:center}.org{font-size:1.35em;font-weight:700;color:${doc.accent}}.sm{font-size:.8em;color:#4b5563}.logo{max-height:70px;max-width:90px;object-fit:contain}.rd{display:flex;justify-content:space-between;margin:0 0 .8em}
table{border-collapse:collapse;width:100%}td,th{border:1px solid #9ca3af;padding:4px 6px;vertical-align:top}th{background:#f3f4f6}img{max-width:100%}[data-pb]{page-break-after:always;visibility:hidden;height:0}
.ft{position:fixed;bottom:0;left:0;right:0;text-align:center;font-size:9pt;color:#4b5563}</style></head><body>${head}<div>${sanitizeHtml(readBody())}</div>${doc.footerText ? `<div class="ft">${esc(doc.footerText)}</div>` : ""}</body></html>`;
    void pw; void ph;
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;left:-9999px"; document.body.appendChild(f);
    const d = f.contentDocument!; d.open(); d.write(html); d.close();
    f.onload = null;
    setTimeout(() => { f.contentWindow?.focus(); f.contentWindow?.print(); setTimeout(() => f.remove(), 60000); }, 400);
  };

  const [lw, lh2] = PAPERS[doc.paper];
  const sheetW = doc.landscape ? lh2 : lw;
  const lh = doc.letterhead;

  // ---------- views ----------
  if (phase === "gallery") {
    const list = LIST.filter((x) => group === "all" || x.group === group);
    return (
      <div className="space-y-4" dir={rtlUi ? "rtl" : "ltr"}>
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-text-primary">{L("gallery")}</h2>
          <p className="text-xs text-text-tertiary">{L("noteTpl")}</p>
          <div className="flex flex-wrap gap-1.5">
            {(set ? [] : [{ id: "all", label: rtlUi ? "الكل" : "All" }, ...GROUPS]).map((g) => <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => setGroup(g.id)} className={`${btn} ${group === g.id ? "!border-brand-primary !text-brand-primary" : ""}`}>{g.label}</button>)}
          </div>
        </Panel>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" onClick={() => { setPhase("edit"); }} className="rounded-2xl border border-dashed border-border-hover bg-surface-card p-4 text-start hover:border-brand-primary focus-visible:shadow-focus focus-visible:outline-none"><b className="text-text-primary">{L("blank")}</b><p className="mt-1 text-xs text-text-secondary">{L("blankDesc")}</p></button>
          {list.map((x) => (
            <button key={x.id} type="button" onClick={() => startTemplate(x)} className="rounded-2xl border border-border bg-surface-card p-4 text-start hover:border-brand-primary focus-visible:shadow-focus focus-visible:outline-none"><b className="text-text-primary">{x.title}</b><p className="mt-1 text-xs text-text-secondary">{x.desc}</p></button>
          ))}
        </div>
      </div>
    );
  }
  if (phase === "form" && tpl) {
    return (
      <div className="space-y-4" dir={rtlUi ? "rtl" : "ltr"}>
        <Panel className="space-y-4">
          <h2 className="text-sm font-semibold text-text-primary">{tpl.title}</h2>
          <p className="text-xs text-text-tertiary">{L("fillTitle")}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {tpl.fields.map((f) => (
              <Field key={f.key} label={f.label} className={f.type === "textarea" ? "sm:col-span-2" : ""}>
                {f.type === "textarea" ? <textarea rows={3} className={input} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} /> : <input type={f.type === "date" ? "text" : "text"} placeholder={f.type === "date" ? "dd/mm/yyyy" : f.ph} className={input} dir={f.type === "date" || f.key === "phone" || f.key === "email" ? "ltr" : undefined} value={vals[f.key] ?? ""} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />}
              </Field>
            ))}
          </div>
          <div className="flex gap-2"><Button onClick={createFromTemplate}>{L("create")}</Button><Button variant="secondary" onClick={() => setPhase("gallery")}>{L("back")}</Button></div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="space-y-4" dir={rtlUi ? "rtl" : "ltr"}>
      <style>{`.iqdoc table{border-collapse:collapse;width:100%}.iqdoc td,.iqdoc th{border:1px solid #9ca3af;padding:4px 6px;vertical-align:top;min-width:30px}.iqdoc th{background:#f3f4f6}.iqdoc ul{list-style:disc;padding-inline-start:1.5em}.iqdoc ol{list-style:decimal;padding-inline-start:1.5em}.iqdoc h1{font-size:1.7em;font-weight:700}.iqdoc h2{font-size:1.4em;font-weight:700}.iqdoc h3{font-size:1.2em;font-weight:700}.iqdoc img{max-width:100%}.iqdoc:empty:before{content:attr(data-ph);color:#9ca3af}.iqdoc [data-pb]{border-top:2px dashed #9ca3af;text-align:center;font-size:11px;color:#9ca3af;margin:.6em 0}`}</style>
      {msg ? <p role="status" className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-text-secondary">{msg}</p> : null}
      <ErrorText msg={err} />

      <Panel className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="toolbar">
          <select aria-label="block" className={`${btn} w-auto`} defaultValue="p" onChange={(e) => { block(e.target.value); e.target.value = "p"; }}><option value="p">{L("p")}</option><option value="h1">{L("h1")}</option><option value="h2">{L("h2")}</option><option value="h3">{L("h3")}</option></select>
          <select aria-label={L("size")} className={`${btn} w-auto`} defaultValue="" onChange={(e) => { if (e.target.value) cmd("fontSize", e.target.value); e.target.value = ""; }}><option value="">{L("size")}</option>{[["1", "8"], ["2", "10"], ["3", "12"], ["4", "14"], ["5", "18"], ["6", "24"], ["7", "36"]].map(([v, pt]) => <option key={v} value={v}>{pt}</option>)}</select>
          <button type="button" className={`${btn} font-bold`} onClick={() => cmd("bold")}>{L("bold")}</button>
          <button type="button" className={`${btn} underline`} onClick={() => cmd("underline")}>{L("underline")}</button>
          <label className={`${btn} inline-flex cursor-pointer items-center gap-1`}>{L("color")}<input type="color" className="h-4 w-5 border-0 bg-transparent p-0" onChange={(e) => cmd("foreColor", e.target.value)} /></label>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          {[["justifyRight", "right"], ["justifyCenter", "center"], ["justifyLeft", "left"], ["justifyFull", "justify"]].map(([c, k]) => <button key={c} type="button" className={btn} onClick={() => cmd(c)}>{L(k)}</button>)}
          <button type="button" className={btn} onClick={() => cmd("insertUnorderedList")}>{L("ul")}</button>
          <button type="button" className={btn} onClick={() => cmd("insertOrderedList")}>{L("ol")}</button>
          <button type="button" className={btn} onClick={() => cmd("indent")}>{L("indent")}</button>
          <button type="button" className={btn} onClick={() => cmd("outdent")}>{L("outdent")}</button>
          <button type="button" className={btn} onClick={() => setBlockDir("rtl")}>{L("rtl")}</button>
          <button type="button" className={btn} onClick={() => setBlockDir("ltr")}>{L("ltr")}</button>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
          <button type="button" className={btn} onClick={() => imgIn.current?.click()}>{L("image")}</button>
          <input ref={imgIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { void pickImage(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className={btn} onClick={() => cmd("insertHorizontalRule")}>{L("hr")}</button>
          <button type="button" className={btn} onClick={() => cmd("insertHTML", `<div data-pb="1" contenteditable="false">— ${L("pb")} —</div><p><br></p>`)}>{L("pb")}</button>
          <button type="button" className={btn} onClick={() => cmd("undo")}>{L("undo")}</button>
          <button type="button" className={btn} onClick={() => cmd("redo")}>{L("redo")}</button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-secondary">
          <button type="button" className={btn} onClick={insertTable}>{L("table")}</button>
          <input aria-label={L("rows")} type="number" min={1} max={12} className={`${input} !w-16 !py-1`} value={tbl.r} onChange={(e) => setTbl({ ...tbl, r: Number(e.target.value) })} />×
          <input aria-label={L("cols")} type="number" min={1} max={8} className={`${input} !w-16 !py-1`} value={tbl.c} onChange={(e) => setTbl({ ...tbl, c: Number(e.target.value) })} />
          <button type="button" className={btn} onClick={() => tableOp("row")}>{L("addRow")}</button>
          <button type="button" className={btn} onClick={() => tableOp("col")}>{L("addCol")}</button>
          <button type="button" className={btn} onClick={() => tableOp("del")}>{L("delTable")}</button>
          <span className="ms-auto flex gap-1.5"><button type="button" className={btn} onClick={fresh}>{L("newDoc")}</button></span>
        </div>
      </Panel>

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface-muted p-2 sm:p-4">
        <div className="mx-auto bg-white text-[#111827] shadow-md" style={{ width: "100%", maxWidth: `${sheetW}mm`, minHeight: "60vh", padding: `${Math.min(doc.margin, 25)}mm ${Math.min(doc.margin, 25)}mm`, fontFamily: '"Noto Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif', fontSize: `${doc.size}pt`, lineHeight: doc.lineHeight }}>
          {lh.enabled ? (
            <div className="mb-3">
              <div className={`flex items-center gap-3 border-b-2 pb-2 ${doc.dir === "rtl" ? "flex-row" : "flex-row-reverse"}`} style={{ borderColor: doc.accent }}>
                {lh.logo ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={lh.logo} alt="" style={{ maxHeight: 70, maxWidth: 90, objectFit: "contain" }} /> : null}
                <div className="flex-1 text-center"><div className="text-[1.35em] font-bold" style={{ color: doc.accent }}>{lh.org || (rtlUi ? "اسم الجهة" : "Organisation name")}</div><div>{lh.sub}</div><div className="text-[.8em] text-gray-600">{lh.line}</div></div>
              </div>
              {lh.ref || lh.date ? <div className="mt-2 flex justify-between font-bold" dir={doc.dir}><span>{lh.ref ? `${doc.dir === "rtl" ? "العدد:" : "Ref:"} ${lh.ref}` : ""}</span><span>{lh.date ? `${doc.dir === "rtl" ? "التاريخ:" : "Date:"} ${lh.date}` : ""}</span></div> : null}
            </div>
          ) : null}
          <div ref={body} className="iqdoc outline-none" dir={doc.dir} contentEditable suppressContentEditableWarning spellCheck data-ph={L("ph")} onInput={onInput}
            onPaste={(e) => { const h = e.clipboardData.getData("text/html"); if (h) { e.preventDefault(); document.execCommand("insertHTML", false, sanitizeHtml(h)); onInput(); } }} />
          {doc.footerText ? <div className="mt-6 border-t pt-1 text-center text-[.75em] text-gray-600">{doc.footerText}</div> : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-text-primary">{L("lh")}</h2>
          <Check label={L("lhOn")} v={lh.enabled} set={(v) => updLh({ enabled: v })} />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={L("org")}><input className={input} value={lh.org} onChange={(e) => updLh({ org: e.target.value })} /></Field>
            <Field label={L("sub")}><input className={input} value={lh.sub} onChange={(e) => updLh({ sub: e.target.value })} /></Field>
            <Field label={L("line")} className="sm:col-span-2"><input className={input} value={lh.line} onChange={(e) => updLh({ line: e.target.value })} placeholder="بغداد - ... | +964 7XX XXX XXXX" /></Field>
            <Field label={L("ref")}><input className={input} value={lh.ref} onChange={(e) => updLh({ ref: e.target.value })} /></Field>
            <Field label={L("date")}><div className="flex gap-1.5"><input className={input} dir="ltr" value={lh.date} onChange={(e) => updLh({ date: e.target.value })} /><button type="button" className={btn} onClick={() => updLh({ date: today() })}>{L("today")}</button></div></Field>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => logoIn.current?.click()}>{L("logo")}</Button>
            {lh.logo ? <Button variant="ghost" onClick={() => updLh({ logo: "" })}>{L("removeLogo")}</Button> : null}
            <input ref={logoIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { try { updLh({ logo: await imgToData(f, 500) }); } catch { setErr(L("badImage")); } } }} />
          </div>
          <Check label={L("everyPage")} v={lh.everyPage} set={(v) => updLh({ everyPage: v })} />
        </Panel>

        <Panel className="space-y-3">
          <h2 className="text-sm font-semibold text-text-primary">{L("page")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={L("paper")}><select className={input} value={doc.paper} onChange={(e) => upd({ paper: e.target.value as Paper })}>{(["a4", "a3", "a5", "letter"] as Paper[]).map((p) => <option key={p} value={p}>{p === "letter" ? "Letter" : p.toUpperCase()}</option>)}</select></Field>
            <Field label={L("dir")}><select className={input} value={doc.dir} onChange={(e) => upd({ dir: e.target.value as Dir })}><option value="rtl">RTL</option><option value="ltr">LTR</option></select></Field>
            <Field label={L("margin")}><input type="number" min={8} max={40} className={input} value={doc.margin} onChange={(e) => upd({ margin: Math.min(40, Math.max(8, Number(e.target.value) || 20)) })} /></Field>
            <Field label={L("fontSize")}><input type="number" min={9} max={20} className={input} value={doc.size} onChange={(e) => upd({ size: Math.min(20, Math.max(9, Number(e.target.value) || 13)) })} /></Field>
            <Field label={L("lineHeight")}><input type="number" step={0.1} min={1.1} max={2.4} className={input} value={doc.lineHeight} onChange={(e) => upd({ lineHeight: Math.min(2.4, Math.max(1.1, Number(e.target.value) || 1.6)) })} /></Field>
            <Field label={L("accent")}><input type="color" className="h-10 w-full rounded-lg border border-border bg-surface-card" value={doc.accent} onChange={(e) => upd({ accent: e.target.value })} /></Field>
            <Field label={L("footer")} className="sm:col-span-2"><input className={input} value={doc.footerText} onChange={(e) => upd({ footerText: e.target.value })} /></Field>
          </div>
          <Check label={L("landscape")} v={doc.landscape} set={(v) => upd({ landscape: v })} />
          <Check label={L("pageNums")} v={doc.pageNumbers} set={(v) => upd({ pageNumbers: v })} />
        </Panel>
      </div>

      <Panel className="space-y-3">
        <h2 className="text-sm font-semibold text-text-primary">{L("export")}</h2>
        <div className="flex flex-wrap gap-2">
          <Button onClick={downloadPdf} disabled={busy}>{busy ? L("working") : L("pdf")}</Button>
          <Button variant="secondary" onClick={previewPdf} disabled={busy}>{L("preview")}</Button>
          <Button variant="secondary" onClick={printDoc}>{L("print")}</Button>
          <Button variant="ghost" onClick={() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } setMsg(L("wiped")); }}>{L("wipe")}</Button>
        </div>
        <p className="text-xs text-text-tertiary">{L("fontsNote")}</p>
        <p className="text-xs text-text-tertiary">{L("printNote")}</p>
        <p className="text-xs text-text-tertiary">{L("saved")}</p>
        {pdfUrl ? (
          <div className="space-y-2">
            <iframe title="PDF" src={pdfUrl} className="h-[70vh] w-full rounded-xl border border-border bg-white" />
            <a className="text-sm text-brand-primary underline" href={pdfUrl} target="_blank" rel="noopener">{L("preview")}</a>{" "}
            <button type="button" className={btn} onClick={() => { URL.revokeObjectURL(pdfUrl); setPdfUrl(""); }}>{L("close")}</button>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
