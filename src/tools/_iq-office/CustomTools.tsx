"use client";
// Small interactive tools of the office suite (file organizer, office report, selling price, price labels, trip cost).
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorText, Field, Panel, type ToolProps } from "../kit";
import { cardPdf } from "./pdf-list";
import { planFiles, type OrgOptions } from "./organizer";
import { esc, printHtml, saveBlob, useLang } from "./print";
import { sellingPrice, discountPrice } from "./pricing";
import { buildReport } from "./report";
import { fmtMoney, fmtNum, isoToday, loadProfile, loadRows, toNum } from "./store";
import { tripCost, type Line } from "./tripcost";

const btn = "rounded-lg border border-border bg-surface-card px-2.5 py-1.5 text-[13px] font-medium text-text-primary hover:border-border-hover focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-50";
const inp = "w-full rounded-lg border border-border bg-surface-card px-3 py-2 text-sm text-text-primary focus-visible:shadow-focus focus-visible:outline-none";
const csv = (rows: (string | number)[][]) => "\ufeff" + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
const dirOf = (l: string) => (l === "ar" ? "rtl" : "ltr");

/** Organise files by date or type and tidy their names. The browser cannot rename files on disk, so the result is a ZIP built here (nothing is uploaded) or a CSV plan. */
export function FileOrganizer({ t }: ToolProps) {
  const lang = useLang(); const A = lang === "ar";
  const T = (ar: string, en: string) => (A ? ar : en);
  const [files, setFiles] = useState<File[]>([]);
  const [o, setO] = useState<OrgOptions>({ group: "month", name: "date", prefix: "", sort: "name" });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const plan = useMemo(() => planFiles(files.map((f) => ({ name: f.name, size: f.size, type: f.type, lastModified: f.lastModified })), o, lang), [files, o, lang]);
  const total = files.reduce((a, f) => a + f.size, 0);
  const zip = async () => {
    if (total > 800 * 1024 * 1024) return setErr(T("الحجم الكلي كبير جداً على المتصفح (أكثر من 800 ميغابايت). قسّم الملفات.", "Total size is too large for the browser (over 800 MB). Split the files."));
    setBusy(true); setErr("");
    try { const { default: JSZip } = await import("jszip"); const z = new JSZip(); for (const p of plan) z.file(p.path, files[p.index]); saveBlob(await z.generateAsync({ type: "blob" }), "organized-files.zip", "application/zip"); } catch (e) { setErr(String((e as Error).message || e)); } finally { setBusy(false); }
  };
  const sel = "w-auto " + inp;
  return (
    <div className="space-y-4" dir={dirOf(lang)}>
      <ErrorText msg={err} />
      <Panel className="space-y-3">
        <p className="text-xs text-text-secondary">{T("اختر ملفاتك أو مجلداً كاملاً. تُعالَج داخل متصفحك ولا تُرفع إلى أي خادم. النتيجة ملف ZIP مرتّب في مجلدات بأسماء منظّمة، أو جدول CSV بخطة إعادة التسمية.", "Choose your files or a whole folder. They are processed in your browser and never uploaded. The result is a ZIP with tidy folders and names, or a CSV rename plan.")}</p>
        <div className="flex flex-wrap gap-2">
          <label className={`${btn} cursor-pointer`}>{T("اختيار ملفات", "Choose files")}<input type="file" multiple hidden onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} /></label>
          <label className={`${btn} cursor-pointer`}>{T("اختيار مجلد", "Choose folder")}<input type="file" hidden {...({ webkitdirectory: "", directory: "" } as object)} onChange={(e) => { setFiles([...files, ...Array.from(e.target.files ?? [])]); e.target.value = ""; }} /></label>
          {files.length ? <button className={btn} onClick={() => setFiles([])}>{T("مسح القائمة", "Clear")}</button> : null}
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label={T("التجميع في مجلدات", "Folders")}><select className={sel} value={o.group} onChange={(e) => setO({ ...o, group: e.target.value as OrgOptions["group"] })}><option value="none">{T("بلا مجلدات", "None")}</option><option value="month">{T("حسب الشهر", "By month")}</option><option value="year">{T("حسب السنة", "By year")}</option><option value="type">{T("حسب النوع", "By type")}</option></select></Field>
          <Field label={T("الاسم الجديد", "New name")}><select className={sel} value={o.name} onChange={(e) => setO({ ...o, name: e.target.value as OrgOptions["name"] })}><option value="keep">{T("كما هو", "Keep")}</option><option value="date">{T("التاريخ_الاسم", "date_name")}</option><option value="seq">{T("رقم تسلسلي_الاسم", "number_name")}</option></select></Field>
          <Field label={T("بادئة (اختياري)", "Prefix (optional)")}><input className={inp} value={o.prefix} onChange={(e) => setO({ ...o, prefix: e.target.value })} /></Field>
          <Field label={T("الترتيب", "Order")}><select className={sel} value={o.sort} onChange={(e) => setO({ ...o, sort: e.target.value as OrgOptions["sort"] })}><option value="name">{T("بالاسم", "By name")}</option><option value="date">{T("بالتاريخ", "By date")}</option><option value="size">{T("بالحجم", "By size")}</option></select></Field>
        </div>
      </Panel>
      {files.length ? (
        <Panel className="space-y-3">
          <div className="flex flex-wrap gap-2"><Button onClick={zip} disabled={busy}>{busy ? T("جارٍ التجهيز…", "Preparing…") : T("تنزيل ZIP مرتّب", "Download organised ZIP")}</Button>
            <button className={btn} onClick={() => saveBlob(csv([[T("الاسم القديم", "Old name"), T("الاسم الجديد", "New name"), T("المجلد", "Folder"), T("التاريخ", "Date"), T("الحجم", "Size")], ...plan.map((p) => [p.from, p.to, p.folder, p.date, p.size])]), "rename-plan.csv", "text/csv;charset=utf-8")}>{T("خطة CSV", "CSV plan")}</button></div>
          <div className="overflow-x-auto"><table className="w-full text-[13px]"><thead><tr className="text-text-secondary"><th className="p-2 text-start">{T("القديم", "Old")}</th><th className="p-2 text-start">{T("الجديد (مع المجلد)", "New (with folder)")}</th><th className="p-2 text-start">{T("التاريخ", "Date")}</th></tr></thead>
            <tbody>{plan.slice(0, 300).map((p) => <tr key={p.index} className="border-t border-border"><td className="p-2">{p.from}</td><td className="p-2" dir="auto">{p.path}</td><td className="p-2" dir="ltr">{p.date}</td></tr>)}</tbody></table>{plan.length > 300 ? <p className="p-2 text-xs text-text-tertiary">… {plan.length}</p> : null}</div>
        </Panel>
      ) : null}
      <p className="hidden">{t.name}</p>
    </div>
  );
}

/** Daily or monthly report assembled from the income, expenses, orders and debts registers kept in this browser. */
export function OfficeReports({ t }: ToolProps) {
  const lang = useLang(); const A = lang === "ar"; const T = (ar: string, en: string) => (A ? ar : en);
  const [mode, setMode] = useState<"month" | "day">("month");
  const [day, setDay] = useState(isoToday()); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [data, setData] = useState({ income: [] as ReturnType<typeof loadRows>, expenses: [] as ReturnType<typeof loadRows>, orders: [] as ReturnType<typeof loadRows>, debts: [] as ReturnType<typeof loadRows> });
  useEffect(() => setData({ income: loadRows("income"), expenses: loadRows("expenses"), orders: loadRows("orders"), debts: loadRows("debts") }), []);
  const cur = loadProfile().currency; const m = (n: number) => fmtMoney(n, cur, lang);
  const rep = useMemo(() => buildReport(data, mode === "day" ? { kind: "day", day } : { kind: "month", month: day.slice(0, 7) }), [data, mode, day]);
  const html = () => `<h2 style="text-align:center">${esc(T("تقرير المكتب", "Office report"))} — ${esc(mode === "day" ? day : day.slice(0, 7))}</h2><table><tr><th>${esc(T("البند", "Item"))}</th><th>${esc(T("القيمة", "Value"))}</th></tr><tr><td>${esc(T("الإيرادات", "Income"))}</td><td>${esc(m(rep.income))}</td></tr><tr><td>${esc(T("المصروفات", "Expenses"))}</td><td>${esc(m(rep.expenses))}</td></tr><tr><td><b>${esc(T("الصافي", "Net"))}</b></td><td><b>${esc(m(rep.net))}</b></td></tr><tr><td>${esc(T("طلبات مستلمة / منجزة / قيد التنفيذ", "Orders received / delivered / open"))}</td><td>${rep.orders.received} / ${rep.orders.delivered} / ${rep.orders.open}</td></tr><tr><td>${esc(T("قيمة الطلبات / المدفوع", "Orders value / paid"))}</td><td>${esc(m(rep.orders.value))} / ${esc(m(rep.orders.paid))}</td></tr><tr><td>${esc(T("ديون لي (متبقية)", "Owed to me (left)"))}</td><td>${esc(m(rep.debts.owedToMe))}</td></tr><tr><td>${esc(T("ديون عليّ (متبقية)", "I owe (left)"))}</td><td>${esc(m(rep.debts.iOwe))}</td></tr></table>${rep.daily.length ? `<h3>${esc(T("حسب اليوم", "By day"))}</h3><table><tr><th>${esc(T("اليوم", "Day"))}</th><th>${esc(T("إيراد", "Income"))}</th><th>${esc(T("مصروف", "Expense"))}</th><th>${esc(T("صافي", "Net"))}</th></tr>${rep.daily.map((d) => `<tr><td>${d.day}</td><td>${esc(m(d.income))}</td><td>${esc(m(d.expenses))}</td><td>${esc(m(d.net))}</td></tr>`).join("")}</table>` : ""}${rep.byCategory.length ? `<h3>${esc(T("المصروفات حسب النوع", "Expenses by category"))}</h3><table>${rep.byCategory.map((c) => `<tr><td>${esc(c.category)}</td><td>${esc(m(c.amount))}</td></tr>`).join("")}</table>` : ""}`;
  const card = (l: string, v: string) => <Panel><p className="text-xs text-text-secondary">{l}</p><p className="mt-1 text-lg font-semibold text-text-primary" dir="ltr">{v}</p></Panel>;
  return (
    <div className="space-y-4" dir={dirOf(lang)}>
      <ErrorText msg={err} />
      <Panel className="space-y-2"><p className="text-xs text-text-secondary">{T("يقرأ هذا التقرير بيانات سجلات الإيرادات والمصروفات والطلبات والديون المحفوظة في هذا المتصفح فقط، ولا يرسل شيئاً إلى أي خادم.", "This report reads the income, expenses, orders and debts registers saved in this browser only; nothing is sent to a server.")}</p>
        <div className="flex flex-wrap items-center gap-2"><button className={`${btn} ${mode === "month" ? "!border-brand-primary" : ""}`} onClick={() => setMode("month")}>{T("شهري", "Monthly")}</button><button className={`${btn} ${mode === "day" ? "!border-brand-primary" : ""}`} onClick={() => setMode("day")}>{T("يومي", "Daily")}</button>
          <input type="date" dir="ltr" className={`${inp} !w-auto`} value={day} onChange={(e) => setDay(e.target.value)} /></div></Panel>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{card(T("الإيرادات", "Income"), m(rep.income))}{card(T("المصروفات", "Expenses"), m(rep.expenses))}{card(T("الصافي", "Net"), m(rep.net))}{card(T("الطلبات المستلمة", "Orders received"), String(rep.orders.received))}</div>
      <Panel className="flex flex-wrap gap-2"><Button disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { const r = await cardPdf(lang, loadProfile(), html()); saveBlob(r.bytes as BlobPart, `office-report-${mode === "day" ? day : day.slice(0, 7)}.pdf`, "application/pdf"); } catch (e) { setErr(String((e as Error).message || e)); } finally { setBusy(false); } }}>PDF</Button><button className={btn} onClick={() => printHtml(html(), { dir: dirOf(lang) })}>{T("طباعة", "Print")}</button></Panel>
      <p className="hidden">{t.name}</p>
    </div>
  );
}

/** Selling price from cost and margin/markup, with the dinar rounding shops use. */
export function SellingPrice({ t }: ToolProps) {
  const lang = useLang(); const A = lang === "ar"; const T = (ar: string, en: string) => (A ? ar : en);
  const [v, setV] = useState({ cost: "", margin: "30", mode: "margin", vat: "0", step: "250", disc: "0" });
  const cost = toNum(v.cost);
  const r = sellingPrice({ cost, margin: v.mode === "margin" ? toNum(v.margin) : undefined, markup: v.mode === "markup" ? toNum(v.margin) : undefined, vat: toNum(v.vat), step: Number(v.step) });
  const ok = cost > 0 && Number.isFinite(r.price);
  const m = (n: number) => fmtMoney(n, loadProfile().currency, lang);
  return (
    <div className="space-y-4" dir={dirOf(lang)}>
      <Panel className="grid gap-3 sm:grid-cols-3">
        <Field label={T("سعر الكلفة", "Cost price")}><input inputMode="decimal" dir="ltr" className={inp} value={v.cost} onChange={(e) => setV({ ...v, cost: e.target.value })} /></Field>
        <Field label={T("الاحتساب على أساس", "Based on")}><select className={inp} value={v.mode} onChange={(e) => setV({ ...v, mode: e.target.value })}><option value="margin">{T("هامش الربح (من سعر البيع)", "Margin (of selling price)")}</option><option value="markup">{T("نسبة الإضافة (على الكلفة)", "Markup (on cost)")}</option></select></Field>
        <Field label="%"><input inputMode="decimal" dir="ltr" className={inp} value={v.margin} onChange={(e) => setV({ ...v, margin: e.target.value })} /></Field>
        <Field label={T("ضريبة أو رسوم % (اختياري، حسب ما تحدده أنت)", "Tax or fees % (optional, as you set it)")}><input inputMode="decimal" dir="ltr" className={inp} value={v.vat} onChange={(e) => setV({ ...v, vat: e.target.value })} /></Field>
        <Field label={T("تقريب السعر إلى", "Round up to")}><select className={inp} value={v.step} onChange={(e) => setV({ ...v, step: e.target.value })}>{[["1", T("بلا تقريب", "No rounding")], ["250", "250"], ["500", "500"], ["1000", "1,000"], ["5000", "5,000"]].map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select></Field>
        <Field label={T("خصم للعرض %", "Offer discount %")}><input inputMode="decimal" dir="ltr" className={inp} value={v.disc} onChange={(e) => setV({ ...v, disc: e.target.value })} /></Field>
      </Panel>
      {ok ? (
        <Panel className="grid gap-3 sm:grid-cols-3">
          {[[T("سعر البيع", "Selling price"), m(r.price)], [T("الربح للوحدة", "Profit per unit"), m(r.profit)], [T("الهامش الفعلي", "Actual margin"), `${fmtNum(r.marginPct, 1)}%`], [T("نسبة الإضافة الفعلية", "Actual markup"), `${fmtNum(r.markupPct, 1)}%`], [T("الضريبة / الرسوم", "Tax / fees"), m(r.vatAmount)], [T("بعد الخصم", "After discount"), m(discountPrice(r.price, toNum(v.disc), Number(v.step)))]].map(([a, b]) => <div key={a}><p className="text-xs text-text-secondary">{a}</p><p className="text-lg font-semibold text-text-primary" dir="ltr">{b}</p></div>)}
        </Panel>
      ) : <p className="text-sm text-text-secondary">{T("أدخل سعر الكلفة (والهامش أقل من 100%).", "Enter the cost (and a margin below 100%).")}</p>}
      <p className="text-xs text-text-tertiary">{T("الحساب تنظيمي مساعد. لا يعتمد أي نسبة ضريبية رسمية؛ أدخل النسبة التي تنطبق عليك.", "A helper calculation. No official tax rate is assumed; enter the rate that applies to you.")}</p>
      <p className="hidden">{t.name}</p>
    </div>
  );
}

/** Printable price labels: type or paste lines "name | price | code", or load your price list, choose the grid and print. */
export function PriceLabels({ t }: ToolProps) {
  const lang = useLang(); const A = lang === "ar"; const T = (ar: string, en: string) => (A ? ar : en);
  const [text, setText] = useState(""); const [cols, setCols] = useState(3); const [height, setHeight] = useState(32); const [showCode, setShowCode] = useState(true); const [border, setBorder] = useState(true); const [copies, setCopies] = useState(1);
  const cur = typeof window === "undefined" ? "IQD" : loadProfile().currency;
  const items = useMemo(() => text.split(/\r?\n/).map((l) => l.split(/[|;\t]/).map((x) => x.trim())).filter((p) => p[0]).map((p) => ({ name: p[0], price: p[1] ? fmtMoney(toNum(p[1]), cur, lang) : "", code: p[2] ?? "" })), [text, cur, lang]);
  const labels = items.flatMap((i) => Array.from({ length: Math.max(1, copies) }, () => i));
  const loadList = () => { const rows = loadRows("pricelist"); if (rows.length) setText(rows.map((r) => `${r.name} | ${r.price ?? ""} | ${r.code ?? ""}`).join("\n")); };
  const html = `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:0">${labels.map((i) => `<div style="height:${height}mm;box-sizing:border-box;${border ? "border:1px dashed #9ca3af;" : ""}padding:2mm;text-align:center;display:flex;flex-direction:column;justify-content:center;break-inside:avoid"><div style="font-size:11pt;font-weight:600">${esc(i.name)}</div><div style="font-size:18pt;font-weight:800">${esc(i.price)}</div>${showCode && i.code ? `<div style="font-size:8pt;color:#4b5563" dir="ltr">${esc(i.code)}</div>` : ""}</div>`).join("")}</div>`;
  return (
    <div className="space-y-4" dir={dirOf(lang)}>
      <Panel className="space-y-3">
        <Field label={T("سطر لكل ملصق: الاسم | السعر | الرمز (الرمز اختياري)", "One label per line: name | price | code (code optional)")}><textarea rows={6} className={inp} value={text} onChange={(e) => setText(e.target.value)} placeholder={"ورق A4 (رزمة) | 6500 | A4-500\nقلم حبر أزرق | 250"} /></Field>
        <div className="grid gap-3 sm:grid-cols-4">
          <Field label={T("عدد الأعمدة", "Columns")}><input type="number" min={1} max={6} className={inp} value={cols} onChange={(e) => setCols(Math.min(6, Math.max(1, Number(e.target.value) || 3)))} /></Field>
          <Field label={T("ارتفاع الملصق (ملم)", "Label height (mm)")}><input type="number" min={15} max={120} className={inp} value={height} onChange={(e) => setHeight(Math.min(120, Math.max(15, Number(e.target.value) || 32)))} /></Field>
          <Field label={T("نسخ لكل ملصق", "Copies each")}><input type="number" min={1} max={50} className={inp} value={copies} onChange={(e) => setCopies(Math.min(50, Math.max(1, Number(e.target.value) || 1)))} /></Field>
          <div className="flex flex-col gap-1 pt-6 text-sm"><label><input type="checkbox" checked={showCode} onChange={(e) => setShowCode(e.target.checked)} /> {T("إظهار الرمز", "Show code")}</label><label><input type="checkbox" checked={border} onChange={(e) => setBorder(e.target.checked)} /> {T("حدود للقص", "Cut borders")}</label></div>
        </div>
        <div className="flex flex-wrap gap-2"><button className={btn} onClick={loadList}>{T("تحميل من قائمة الأسعار", "Load from my price list")}</button><Button disabled={!labels.length} onClick={() => printHtml(html, { dir: dirOf(lang), margin: 8 })}>{T("طباعة", "Print")}</Button></div>
        <p className="text-xs text-text-tertiary">{T("تستخدم الطباعة نافذة المتصفح؛ اختر «حفظ بصيغة PDF» لتنزيل ملف. ضبط حجم الورق من نافذة الطباعة.", "Printing uses the browser dialog; choose “Save as PDF” to get a file. Set the paper size there.")}</p>
      </Panel>
      {labels.length ? <Panel><div className="mb-2 text-xs text-text-secondary">{labels.length} {T("ملصق", "labels")}</div><div className="overflow-auto" dangerouslySetInnerHTML={{ __html: html }} /></Panel> : null}
      <p className="hidden">{t.name}</p>
    </div>
  );
}

/** Trip cost with margin: per-person and flat lines, USD lines converted at the rate you type. */
export function TripCost({ t }: ToolProps) {
  const lang = useLang(); const A = lang === "ar"; const T = (ar: string, en: string) => (A ? ar : en);
  const [lines, setLines] = useState<(Omit<Line, "amount" | "qty"> & { amount: string; qty: string })[]>([{ name: A ? "تذكرة طيران" : "Flight", amount: "", cur: "USD", mode: "per_person", qty: "1" }, { name: A ? "فندق (ليالٍ)" : "Hotel (nights)", amount: "", cur: "USD", mode: "flat", qty: "1" }, { name: A ? "تأشيرة" : "Visa", amount: "", cur: "USD", mode: "per_person", qty: "1" }, { name: A ? "نقل" : "Transport", amount: "", cur: "IQD", mode: "flat", qty: "1" }]);
  const [rate, setRate] = useState(""); const [trav, setTrav] = useState("2"); const [margin, setMargin] = useState("10"); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const usd = lines.some((l) => l.cur === "USD" && toNum(l.amount) > 0);
  const r = tripCost(lines.map((l) => ({ ...l, amount: toNum(l.amount), qty: toNum(l.qty) || 1 })), toNum(rate), toNum(trav), toNum(margin));
  const m = (n: number) => fmtMoney(n, "IQD", lang);
  const set = (i: number, p: Partial<(typeof lines)[number]>) => setLines(lines.map((l, k) => (k === i ? { ...l, ...p } : l)));
  const html = () => `<h2 style="text-align:center">${esc(T("تكلفة الرحلة", "Trip cost"))}</h2><table><tr><th>${esc(T("البند", "Item"))}</th><th>${esc(T("السعر", "Price"))}</th><th>${esc(T("الإجمالي (د.ع)", "Total (IQD)"))}</th></tr>${r.rows.filter((x) => x.totalIqd > 0).map((x) => `<tr><td>${esc(x.name)}${x.mode === "per_person" ? ` × ${r.travelers}` : ""}${x.qty > 1 ? ` × ${x.qty}` : ""}</td><td>${esc(x.cur === "USD" ? `${x.amount} USD` : m(x.amount))}</td><td>${esc(m(x.totalIqd))}</td></tr>`).join("")}</table><p>${esc(T("الكلفة", "Cost"))}: <b>${esc(m(r.cost))}</b></p><p>${esc(T("الربح", "Margin"))} (${esc(margin)}%): <b>${esc(m(r.profit))}</b></p><h3>${esc(T("الإجمالي", "Total"))}: ${esc(m(r.total))}</h3><h3>${esc(T("للفرد", "Per person"))} (${r.travelers}): ${esc(m(r.perPerson))}</h3>${usd ? `<p>${esc(T("سعر الصرف المستخدم", "Exchange rate used"))}: 1 USD = ${esc(rate)} IQD</p>` : ""}`;
  return (
    <div className="space-y-4" dir={dirOf(lang)}>
      <ErrorText msg={err} />
      <Panel className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={T("عدد المسافرين", "Travellers")}><input type="number" min={1} className={inp} value={trav} onChange={(e) => setTrav(e.target.value)} /></Field>
          <Field label={T("هامش الربح %", "Margin %")}><input inputMode="decimal" dir="ltr" className={inp} value={margin} onChange={(e) => setMargin(e.target.value)} /></Field>
          <Field label={T("سعر صرف الدولار (دينار لكل 1$) — أدخله بنفسك", "USD rate (IQD per $1) — enter it yourself")}><input inputMode="decimal" dir="ltr" className={inp} value={rate} onChange={(e) => setRate(e.target.value)} /></Field>
        </div>
        {lines.map((l, i) => (
          <div key={i} className="grid items-end gap-2 sm:grid-cols-[1.4fr_1fr_90px_1fr_70px_auto]">
            <input className={inp} value={l.name} aria-label={T("البند", "Item")} onChange={(e) => set(i, { name: e.target.value })} />
            <input inputMode="decimal" dir="ltr" className={inp} placeholder={T("السعر", "Price")} value={l.amount} onChange={(e) => set(i, { amount: e.target.value })} />
            <select className={inp} value={l.cur} onChange={(e) => set(i, { cur: e.target.value as "IQD" | "USD" })}><option>IQD</option><option>USD</option></select>
            <select className={inp} value={l.mode} onChange={(e) => set(i, { mode: e.target.value as Line["mode"] })}><option value="per_person">{T("لكل مسافر", "per person")}</option><option value="flat">{T("مبلغ ثابت", "flat")}</option></select>
            <input inputMode="numeric" dir="ltr" className={inp} title={T("الكمية (مثل عدد الليالي)", "Quantity (e.g. nights)")} value={l.qty} onChange={(e) => set(i, { qty: e.target.value })} />
            <button className={btn} aria-label="remove" onClick={() => setLines(lines.filter((_, k) => k !== i))}>×</button>
          </div>
        ))}
        <button className={btn} onClick={() => setLines([...lines, { name: "", amount: "", cur: "IQD", mode: "flat", qty: "1" }])}>+ {T("بند", "Line")}</button>
      </Panel>
      {usd && !toNum(rate) ? <p className="text-sm text-semantic-warning">{T("أدخل سعر الصرف ليُحتسب بند الدولار (لا نفترض سعراً).", "Enter the exchange rate so USD lines are counted (no rate is assumed).")}</p> : null}
      <Panel className="grid gap-3 sm:grid-cols-4">{[[T("الكلفة", "Cost"), m(r.cost)], [T("الربح", "Margin"), m(r.profit)], [T("الإجمالي", "Total"), m(r.total)], [T("للفرد", "Per person"), m(r.perPerson)]].map(([a, b]) => <div key={a}><p className="text-xs text-text-secondary">{a}</p><p className="text-lg font-semibold text-text-primary" dir="ltr">{b}</p></div>)}</Panel>
      <Panel className="flex flex-wrap gap-2"><Button disabled={busy || r.cost <= 0} onClick={async () => { setBusy(true); setErr(""); try { const x = await cardPdf(lang, loadProfile(), html()); saveBlob(x.bytes as BlobPart, "trip-cost.pdf", "application/pdf"); } catch (e) { setErr(String((e as Error).message || e)); } finally { setBusy(false); } }}>PDF</Button><button className={btn} disabled={r.cost <= 0} onClick={() => printHtml(html(), { dir: dirOf(lang) })}>{T("طباعة", "Print")}</button></Panel>
      <p className="hidden">{t.name}</p>
    </div>
  );
}
