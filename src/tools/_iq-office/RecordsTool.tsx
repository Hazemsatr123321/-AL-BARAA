"use client";
// One reusable, local-first register used by dozens of office tools (see configs.ts). Data lives in this browser only:
// add / edit / delete, search and filter, CSV and Excel export, CSV import, JSON backup and restore, daily/monthly report,
// and PDF / print of the list (Arabic, RTL) or of a single record. Nothing is uploaded unless you choose to.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Check, ErrorText, Field, Panel, type ToolProps } from "../kit";
import { catalogHtml, cardPdf, columns, listHtml, listPdf } from "./pdf-list";
import { esc, imageToDataUrl, printHtml, saveBlob, useLang } from "./print";
import { applyQuery, backupJson, clearRows, counts, csvToRows, fmtDate, fmtMoney, fmtNum, isoToday, loadProfile, loadRows, nextNumber, parseBackup, report, rowsToCsv, saveProfile, saveRows, sums, toNum, uid, type Profile } from "./store";
import type { Cfg, Field as F, Lang, Rec } from "./types";

const AR: Record<string, string> = {
  add: "إضافة", save: "حفظ", cancel: "إلغاء", edit: "تعديل", del: "حذف", search: "بحث…", all: "الكل", from: "من تاريخ", to: "إلى تاريخ", sortBy: "الترتيب", count: "العدد", total: "المجموع", none: "لا توجد سجلات بعد. اضغط «إضافة» لتسجيل أول سجل.", noMatch: "لا توجد نتائج مطابقة.",
  csv: "تصدير CSV", xlsx: "تصدير Excel", pdf: "PDF", print: "طباعة", backup: "نسخة احتياطية", restore: "استعادة نسخة", importCsv: "استيراد CSV", clear: "حذف كل بيانات هذا السجل", confirmDel: "حذف هذا السجل؟", confirmClear: "سيُحذف كل ما في هذا السجل من هذا المتصفح نهائياً. هل صدّرت نسخة احتياطية؟ متابعة؟",
  report: "التقرير", records: "السجلات", day: "يومي", month: "شهري", period: "الفترة", byStatus: "حسب الحالة", settings: "إعدادات المكتب والطباعة", org: "اسم المكتب / الجهة", sub: "سطر فرعي", line: "العنوان والهاتف", logo: "شعار المكتب (صورتك أنت)", currency: "العملة", saved: "تم الحفظ.", imported: "تم استيراد {n} سجلاً (تخطّي {s}).", restored: "تمت استعادة النسخة الاحتياطية ({n} سجلاً).", badBackup: "هذا الملف ليس نسخة احتياطية لهذا السجل.", full: "تعذّر الحفظ: ذاكرة المتصفح ممتلئة. صدّر نسخة احتياطية واحذف سجلات قديمة أو صوراً.",
  where: "أين تُحفظ بياناتي؟", whereBody: "تُحفظ هذه البيانات داخل متصفحك على هذا الجهاز فقط، ولا تُرسل إلى أي خادم. لذلك ستُفقد إذا مسحت بيانات المتصفح أو غيّرت الجهاز؛ صدّر نسخة احتياطية بانتظام. الحفظ على خادم خارجي (مثل Supabase) غير مفعّل هنا، ولن يحدث دون موافقتك الصريحة.",
  card: "بطاقة", catalog: "كتالوج PDF", alerts: "تنبيهات", working: "جارٍ التجهيز…", required: "حقل مطلوب", choose: "اختر…", image: "صورة", removeImg: "إزالة الصورة", autoNum: "(تلقائي)", rows: "سجل", noteTotals: "المجاميع", pickFile: "اختر ملفاً",
};
const EN: Record<string, string> = {
  add: "Add", save: "Save", cancel: "Cancel", edit: "Edit", del: "Delete", search: "Search…", all: "All", from: "From date", to: "To date", sortBy: "Sort", count: "Count", total: "Total", none: "No records yet. Press “Add” to create the first one.", noMatch: "No matching records.",
  csv: "Export CSV", xlsx: "Export Excel", pdf: "PDF", print: "Print", backup: "Backup", restore: "Restore backup", importCsv: "Import CSV", clear: "Delete all data in this register", confirmDel: "Delete this record?", confirmClear: "Everything in this register will be permanently removed from this browser. Did you export a backup? Continue?",
  report: "Report", records: "Records", day: "Daily", month: "Monthly", period: "Period", byStatus: "By status", settings: "Office and print settings", org: "Office / organisation name", sub: "Sub line", line: "Address and phone", logo: "Office logo (your own image)", currency: "Currency", saved: "Saved.", imported: "Imported {n} records ({s} skipped).", restored: "Backup restored ({n} records).", badBackup: "This file is not a backup of this register.", full: "Could not save: browser storage is full. Export a backup and delete old records or images.",
  where: "Where is my data saved?", whereBody: "This data is stored in your browser on this device only and is never sent to a server. It is lost if you clear browser data or switch devices, so export a backup regularly. Saving to an external server (such as Supabase) is not enabled here and will not happen without your explicit consent.",
  card: "Card", catalog: "Catalogue PDF", alerts: "Alerts", working: "Preparing…", required: "Required", choose: "Choose…", image: "Image", removeImg: "Remove image", autoNum: "(auto)", rows: "records", noteTotals: "Totals", pickFile: "Choose a file",
};
const btn = "rounded-lg border border-border bg-surface-card px-2.5 py-1.5 text-[13px] font-medium text-text-primary hover:border-border-hover focus-visible:shadow-focus focus-visible:outline-none disabled:opacity-50";
const inp = "w-full rounded-lg border border-border bg-surface-card px-3 py-2 text-sm text-text-primary focus-visible:shadow-focus focus-visible:outline-none";

export default function RecordsTool({ cfg, t }: ToolProps & { cfg: Cfg }) {
  const lang = useLang();
  const T = (k: string) => t[k] ?? (lang === "ar" ? AR : EN)[k] ?? k;
  const [rows, setRows] = useState<Rec[]>([]);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(() => loadProfile());
  const [tab, setTab] = useState<"records" | "report">("records");
  const [edit, setEdit] = useState<Rec | null>(null);
  const [q, setQ] = useState({ q: "", filter: cfg.presetFilter ?? "", from: "", to: "", sort: "", dir: "desc" as "asc" | "desc" });
  const [by, setBy] = useState<"day" | "month">("month");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const fileIn = useRef<HTMLInputElement>(null);
  const restoreIn = useRef<HTMLInputElement>(null);
  const logoIn = useRef<HTMLInputElement>(null);

  useEffect(() => { setRows(loadRows(cfg.store)); setReady(true); }, [cfg.store]);
  const commit = useCallback((next: Rec[]) => { setRows(next); if (!saveRows(cfg.store, next)) setErr(T("full")); else setErr(""); }, [cfg.store]); // eslint-disable-line react-hooks/exhaustive-deps
  const money = (n: number) => fmtMoney(n, profile.currency, lang);
  const display = useCallback((f: F, v: string) => (f.type === "money" ? (v ? money(toNum(v)) : "") : f.type === "date" ? fmtDate(v) : f.type === "select" ? f.options?.find((o) => o.v === v)?.label[lang] ?? v : v), [lang, profile.currency]); // eslint-disable-line react-hooks/exhaustive-deps
  const comp = (c: NonNullable<Cfg["computed"]>[number], r: Rec) => { const v = c.fn(r); return c.type === "money" ? money(Number(v)) : c.type === "number" ? fmtNum(Number(v), 2) : String(v); };
  const view = useMemo(() => applyQuery(cfg, rows, q), [cfg, rows, q]);
  const tot = useMemo(() => sums(cfg, view), [cfg, view]);
  const cnt = useMemo(() => counts(cfg, rows), [cfg, rows]);
  const alerts = useMemo(() => (cfg.alert ? rows.map((r) => ({ r, m: cfg.alert!(r, lang) })).filter((x) => x.m) : []), [cfg, rows, lang]);
  const filterField = cfg.fields.find((f) => f.key === cfg.filter);
  const label = (k: string) => cfg.fields.find((f) => f.key === k)?.label[lang] ?? cfg.computed?.find((c) => c.key === k)?.label[lang] ?? k;
  const isMoney = (k: string) => cfg.fields.find((f) => f.key === k)?.type === "money" || cfg.computed?.find((c) => c.key === k)?.type === "money";
  const fmtSum = (k: string, n: number) => (isMoney(k) ? money(n) : fmtNum(n, 2));

  const startAdd = () => {
    const r: Rec = { id: uid(), _t: String(Date.now()) };
    for (const f of cfg.fields) { const d = typeof f.def === "function" ? f.def() : f.def; r[f.key] = d ?? (f.type === "date" ? isoToday() : f.type === "select" ? f.options?.[0]?.v ?? "" : ""); }
    if (cfg.filter && q.filter) r[cfg.filter] = q.filter;
    if (cfg.numberKey) r[cfg.numberKey] = nextNumber(cfg, rows);
    setEdit(r); setMsg(""); setErr("");
  };
  const saveEdit = () => {
    if (!edit) return;
    const miss = cfg.fields.find((f) => f.req && !(edit[f.key] ?? "").trim());
    if (miss) return setErr(`${T("required")}: ${miss.label[lang]}`);
    const i = rows.findIndex((r) => r.id === edit.id);
    commit(i >= 0 ? rows.map((r) => (r.id === edit.id ? edit : r)) : [{ ...edit, _t: String(Date.now()) }, ...rows]);
    setEdit(null); setMsg(T("saved"));
  };

  // ---------- output ----------
  const guard = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(String((e as Error).message || e)); } finally { setBusy(false); } };
  const totalsText = () => (cfg.sumKeys?.length ? `${T("noteTotals")}: ` + cfg.sumKeys.map((k) => `${label(k)} ${fmtSum(k, tot[k] ?? 0)}`).join(" | ") : "");
  const cols = () => columns(cfg, lang, display, comp);
  const html = () => listHtml(cfg.pdfTitle[lang], cols(), view, totalsText(), `${view.length} ${T("rows")}`);
  const wide = cfg.wide || cols().length > 6;
  const pdfAll = () => guard(async () => { const r = await listPdf(lang, profile, html(), wide); saveBlob(r.bytes as BlobPart, `${cfg.slug}.pdf`, "application/pdf"); });
  const printAll = () => printHtml(html(), { landscape: wide, dir: lang === "ar" ? "rtl" : "ltr", title: cfg.pdfTitle[lang] });
  const pdfCard = (r: Rec) => guard(async () => { const x = await cardPdf(lang, profile, cfg.card!(r, lang, money)); saveBlob(x.bytes as BlobPart, `${cfg.slug}-${(r.number || r.name || r.id).toString().slice(0, 20)}.pdf`, "application/pdf"); });
  const pdfCatalog = () => guard(async () => {
    const withPrice = view.filter((r) => r.name);
    const x = await cardPdf(lang, profile, catalogHtml(cfg.catalog!.title[lang], withPrice, (r) => money(toNum(r.price))));
    saveBlob(x.bytes as BlobPart, `${cfg.slug}-catalog.pdf`, "application/pdf");
  });
  const exportCsv = () => saveBlob(rowsToCsv(cfg, view, lang), `${cfg.slug}.csv`, "text/csv;charset=utf-8");
  const exportXlsx = () => guard(async () => {
    const XLSX = await import("xlsx");
    const fields = cfg.fields.filter((f) => f.type !== "image");
    const head = [...fields.map((f) => f.label[lang]), ...(cfg.computed ?? []).map((c) => c.label[lang])];
    const body = view.map((r) => [...fields.map((f) => (f.type === "money" || f.type === "number" ? toNum(r[f.key]) : f.type === "select" ? display(f, r[f.key] ?? "") : r[f.key] ?? "")), ...(cfg.computed ?? []).map((c) => c.fn(r))]);
    const ws = XLSX.utils.aoa_to_sheet([head, ...body]);
    const wb = XLSX.utils.book_new(); if (lang === "ar") wb.Workbook = { Views: [{ RTL: true }] };
    XLSX.utils.book_append_sheet(wb, ws, cfg.slug.slice(0, 28));
    const out = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    saveBlob(out, `${cfg.slug}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  });
  const doBackup = () => saveBlob(backupJson(cfg, rows), `${cfg.slug}-backup-${isoToday()}.json`, "application/json");
  const doRestore = async (f: File) => { const b = parseBackup(cfg, await f.text()); if (!b) return setErr(T("badBackup")); commit(b); setMsg(T("restored").replace("{n}", String(b.length))); };
  const doImport = async (f: File) => {
    const { rows: add, skipped } = csvToRows(cfg, await f.text());
    commit([...add, ...rows]); setMsg(T("imported").replace("{n}", String(add.length)).replace("{s}", String(skipped)));
  };

  // ---------- field editors ----------
  const input = (f: F, r: Rec) => {
    const v = r[f.key] ?? "", set = (x: string) => setEdit({ ...r, [f.key]: x });
    switch (f.type) {
      case "longtext": return <textarea rows={3} className={inp} value={v} onChange={(e) => set(e.target.value)} />;
      case "select": return <select className={inp} value={v} onChange={(e) => set(e.target.value)}>{f.options!.map((o) => <option key={o.v} value={o.v}>{o.label[lang]}</option>)}</select>;
      case "date": return <input type="date" className={inp} dir="ltr" value={v} onChange={(e) => set(e.target.value)} />;
      case "time": return <input type="time" className={inp} dir="ltr" value={v} onChange={(e) => set(e.target.value)} />;
      case "money": case "number": return <input inputMode="decimal" className={inp} dir="ltr" value={v} onChange={(e) => set(e.target.value)} />;
      case "phone": return <input type="tel" className={inp} dir="ltr" placeholder="+964 7XX XXX XXXX" value={v} onChange={(e) => set(e.target.value)} />;
      case "image": return (
        <div className="flex flex-wrap items-center gap-2">
          {v ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={v} alt="" className="h-16 w-16 rounded-lg border border-border object-cover" /> : null}
          <label className={`${btn} cursor-pointer`}>{T("image")}<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) { try { set(await imageToDataUrl(file, 480)); } catch { setErr("image"); } } }} /></label>
          {v ? <button type="button" className={btn} onClick={() => set("")}>{T("removeImg")}</button> : null}
        </div>
      );
      default: {
        const list = f.suggest ? Array.from(new Set(rows.map((x) => x[f.key]).filter(Boolean))).slice(0, 50) : [];
        return <><input className={inp} value={v} list={f.suggest ? `dl-${f.key}` : undefined} readOnly={f.key === cfg.numberKey && false} onChange={(e) => set(e.target.value)} />{f.suggest ? <datalist id={`dl-${f.key}`}>{list.map((x) => <option key={x} value={x} />)}</datalist> : null}</>;
      }
    }
  };

  if (!ready) return null;
  const rep = report(cfg, view, by);
  const listCols = cfg.fields.filter((f) => f.list);
  const sortOptions = [{ k: "", l: lang === "ar" ? "الأحدث" : "Newest" }, ...cfg.fields.filter((f) => f.list && f.type !== "image").map((f) => ({ k: f.key, l: f.label[lang] }))];

  return (
    <div className="space-y-4" dir={lang === "ar" ? "rtl" : "ltr"}>
      {msg ? <p role="status" className="rounded-lg bg-surface-muted px-3 py-2 text-xs text-text-secondary">{msg}</p> : null}
      <ErrorText msg={err} />
      <Panel className="space-y-1.5"><p className="text-xs font-semibold text-text-primary">{T("where")}</p><p className="text-xs leading-5 text-text-secondary">{T("whereBody")}</p></Panel>

      {alerts.length ? (
        <Panel className="space-y-1 !border-semantic-warning"><p className="text-sm font-semibold text-text-primary">{T("alerts")} ({alerts.length})</p>
          <ul className="space-y-0.5 text-xs text-text-secondary">{alerts.slice(0, 8).map(({ r, m }) => <li key={r.id}>• {m}</li>)}</ul></Panel>
      ) : null}

      <div className="flex flex-wrap gap-1.5" role="tablist">
        <button role="tab" aria-selected={tab === "records"} className={`${btn} ${tab === "records" ? "!border-brand-primary !text-brand-primary" : ""}`} onClick={() => setTab("records")}>{T("records")} ({rows.length})</button>
        {cfg.dateKey ? <button role="tab" aria-selected={tab === "report"} className={`${btn} ${tab === "report" ? "!border-brand-primary !text-brand-primary" : ""}`} onClick={() => setTab("report")}>{T("report")}</button> : null}
        <button className={`${btn} ms-auto`} onClick={() => setShowSettings((s) => !s)}>{T("settings")}</button>
      </div>

      {showSettings ? (
        <Panel className="grid gap-3 sm:grid-cols-2">
          <Field label={T("org")}><input className={inp} value={profile.org} onChange={(e) => { const p = { ...profile, org: e.target.value }; setProfile(p); saveProfile(p); }} /></Field>
          <Field label={T("sub")}><input className={inp} value={profile.sub} onChange={(e) => { const p = { ...profile, sub: e.target.value }; setProfile(p); saveProfile(p); }} /></Field>
          <Field label={T("line")}><input className={inp} value={profile.line} onChange={(e) => { const p = { ...profile, line: e.target.value }; setProfile(p); saveProfile(p); }} /></Field>
          <Field label={T("currency")}><select className={inp} value={profile.currency} onChange={(e) => { const p = { ...profile, currency: e.target.value as "IQD" | "USD" }; setProfile(p); saveProfile(p); }}><option value="IQD">{lang === "ar" ? "دينار عراقي (IQD)" : "Iraqi dinar (IQD)"}</option><option value="USD">{lang === "ar" ? "دولار (USD)" : "US dollar (USD)"}</option></select></Field>
          <div className="flex items-center gap-2 sm:col-span-2">
            <button className={btn} onClick={() => logoIn.current?.click()}>{T("logo")}</button>
            {profile.logo ? <><button className={btn} onClick={() => { const p = { ...profile, logo: "" }; setProfile(p); saveProfile(p); }}>{T("removeImg")}</button>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={profile.logo} alt="" className="h-10 rounded border border-border" /></> : null}
            <input ref={logoIn} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { const p = { ...profile, logo: await imageToDataUrl(f, 400) }; setProfile(p); saveProfile(p); } }} />
          </div>
        </Panel>
      ) : null}

      {tab === "records" ? (
        <>
          {edit ? (
            <Panel className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                {cfg.fields.map((f) => <Field key={f.key} label={<>{f.label[lang]}{f.req ? " *" : ""}</>} className={f.type === "longtext" || f.type === "image" ? "sm:col-span-2" : ""}>{input(f, edit)}</Field>)}
              </div>
              <div className="flex gap-2"><Button onClick={saveEdit}>{T("save")}</Button><Button variant="secondary" onClick={() => { setEdit(null); setErr(""); }}>{T("cancel")}</Button></div>
            </Panel>
          ) : (
            <Panel className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={startAdd}>+ {T("add")}</Button>
                <input className={`${inp} !w-48`} placeholder={T("search")} aria-label={T("search")} value={q.q} onChange={(e) => setQ({ ...q, q: e.target.value })} />
                {filterField ? <select className={`${inp} !w-auto`} aria-label={filterField.label[lang]} value={q.filter} onChange={(e) => setQ({ ...q, filter: e.target.value })}><option value="">{filterField.label[lang]}: {T("all")}</option>{filterField.options!.map((o) => <option key={o.v} value={o.v}>{o.label[lang]} ({cnt[o.v] ?? 0})</option>)}</select> : null}
                <select className={`${inp} !w-auto`} aria-label={T("sortBy")} value={q.sort} onChange={(e) => setQ({ ...q, sort: e.target.value })}>{sortOptions.map((o) => <option key={o.k} value={o.k}>{o.l}</option>)}</select>
                <button className={btn} aria-label="asc/desc" onClick={() => setQ({ ...q, dir: q.dir === "asc" ? "desc" : "asc" })}>{q.dir === "asc" ? "↑" : "↓"}</button>
                {cfg.dateKey ? <><input type="date" dir="ltr" className={`${inp} !w-auto`} aria-label={T("from")} title={T("from")} value={q.from} onChange={(e) => setQ({ ...q, from: e.target.value })} /><input type="date" dir="ltr" className={`${inp} !w-auto`} aria-label={T("to")} title={T("to")} value={q.to} onChange={(e) => setQ({ ...q, to: e.target.value })} /></> : null}
              </div>
              {cfg.sumKeys?.length ? <p className="text-sm font-semibold text-text-primary">{totalsText()} <span className="font-normal text-text-tertiary">({view.length} {T("rows")})</span></p> : null}
              <div className="overflow-x-auto">
                <table className="w-full text-[13px]">
                  <thead><tr className="text-text-secondary">{listCols.filter((f) => f.type !== "image").map((f) => <th key={f.key} className="p-2 text-start font-medium">{f.label[lang]}</th>)}{(cfg.computed ?? []).filter((c) => c.list).map((c) => <th key={c.key} className="p-2 text-start font-medium">{c.label[lang]}</th>)}<th /></tr></thead>
                  <tbody>
                    {view.map((r) => (
                      <tr key={r.id} className="border-t border-border align-top">
                        {listCols.filter((f) => f.type !== "image").map((f) => <td key={f.key} className="p-2" dir={f.type === "phone" || f.type === "date" ? "ltr" : undefined}>{display(f, r[f.key] ?? "")}</td>)}
                        {(cfg.computed ?? []).filter((c) => c.list).map((c) => <td key={c.key} className="p-2" dir="ltr">{comp(c, r)}</td>)}
                        <td className="whitespace-nowrap p-2 text-end">
                          <button className={btn} onClick={() => { setEdit(r); setMsg(""); }}>{T("edit")}</button>{" "}
                          {cfg.card ? <button className={btn} disabled={busy} onClick={() => pdfCard(r)}>{cfg.cardLabel?.[lang] ?? T("card")}</button> : null}{" "}
                          <button className={btn} onClick={() => { if (confirm(T("confirmDel"))) commit(rows.filter((x) => x.id !== r.id)); }}>{T("del")}</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!view.length ? <p className="p-3 text-sm text-text-secondary">{rows.length ? T("noMatch") : T("none")}</p> : null}
              </div>
            </Panel>
          )}

          <Panel className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <button className={btn} onClick={exportCsv} disabled={!view.length}>{T("csv")}</button>
              <button className={btn} onClick={exportXlsx} disabled={!view.length || busy}>{T("xlsx")}</button>
              <button className={btn} onClick={pdfAll} disabled={!view.length || busy}>{busy ? T("working") : T("pdf")}</button>
              <button className={btn} onClick={printAll} disabled={!view.length}>{T("print")}</button>
              {cfg.catalog ? <button className={btn} onClick={pdfCatalog} disabled={!view.length || busy}>{T("catalog")}</button> : null}
              <button className={btn} onClick={() => fileIn.current?.click()}>{T("importCsv")}</button>
              <button className={btn} onClick={doBackup} disabled={!rows.length}>{T("backup")}</button>
              <button className={btn} onClick={() => restoreIn.current?.click()}>{T("restore")}</button>
              <button className={btn} onClick={() => { if (confirm(T("confirmClear"))) { clearRows(cfg.store); setRows([]); setMsg(""); } }}>{T("clear")}</button>
            </div>
            <input ref={fileIn} type="file" accept=".csv,text/csv" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void doImport(f); }} />
            <input ref={restoreIn} type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void doRestore(f); }} />
          </Panel>
        </>
      ) : (
        <Panel className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            <button className={`${btn} ${by === "day" ? "!border-brand-primary !text-brand-primary" : ""}`} onClick={() => setBy("day")}>{T("day")}</button>
            <button className={`${btn} ${by === "month" ? "!border-brand-primary !text-brand-primary" : ""}`} onClick={() => setBy("month")}>{T("month")}</button>
          </div>
          <div className="overflow-x-auto"><table className="w-full text-[13px]">
            <thead><tr className="text-text-secondary"><th className="p-2 text-start font-medium">{T("period")}</th><th className="p-2 text-start font-medium">{T("count")}</th>{(cfg.sumKeys ?? []).map((k) => <th key={k} className="p-2 text-start font-medium">{label(k)}</th>)}</tr></thead>
            <tbody>{rep.map((r) => <tr key={r.key} className="border-t border-border"><td className="p-2" dir="ltr">{by === "day" ? fmtDate(r.key) : r.key}</td><td className="p-2">{r.count}</td>{(cfg.sumKeys ?? []).map((k) => <td key={k} className="p-2" dir="ltr">{fmtSum(k, r.sums[k] ?? 0)}</td>)}</tr>)}</tbody>
          </table>{!rep.length ? <p className="p-3 text-sm text-text-secondary">{T("none")}</p> : null}</div>
          {cfg.filter && filterField ? <div><p className="mb-1 text-sm font-semibold text-text-primary">{T("byStatus")}</p><p className="text-xs text-text-secondary">{filterField.options!.map((o) => `${o.label[lang]}: ${cnt[o.v] ?? 0}`).join(" | ")}</p></div> : null}
          <div className="flex gap-1.5"><button className={btn} disabled={!rep.length} onClick={() => { const rowsOut = [[T("period"), T("count"), ...(cfg.sumKeys ?? []).map(label)], ...rep.map((r) => [r.key, r.count, ...(cfg.sumKeys ?? []).map((k) => r.sums[k] ?? 0)])]; saveBlob("\ufeff" + rowsOut.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n"), `${cfg.slug}-report-${by}.csv`, "text/csv;charset=utf-8"); }}>{T("csv")}</button>
            <button className={btn} disabled={!rep.length} onClick={() => printHtml(`<h2 style="text-align:center">${esc(cfg.pdfTitle[lang])} — ${esc(T("report"))}</h2><table><tr><th>${esc(T("period"))}</th><th>${esc(T("count"))}</th>${(cfg.sumKeys ?? []).map((k) => `<th>${esc(label(k))}</th>`).join("")}</tr>${rep.map((r) => `<tr><td>${esc(r.key)}</td><td>${r.count}</td>${(cfg.sumKeys ?? []).map((k) => `<td>${esc(fmtSum(k, r.sums[k] ?? 0))}</td>`).join("")}</tr>`).join("")}</table>`, { dir: lang === "ar" ? "rtl" : "ltr" })}>{T("print")}</button></div>
        </Panel>
      )}
      <Check label={lang === "ar" ? "إظهار هذا السجل مع الفلاتر الحالية في كل التصدير" : "Exports use the current filters"} v={true} set={() => {}} disabled />
    </div>
  );
}
