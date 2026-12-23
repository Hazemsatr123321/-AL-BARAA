// Pure helpers for the office registers: storage, numbers, CSV, filtering and reports. No React here, so they are unit-tested.
import { parseCsv, toCsv } from "../csv";
import type { Cfg, Computed, Field, Lang, Rec } from "./types";

const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩", FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
/** Number from user text: Arabic-Indic digits, thousands separators and the Arabic decimal mark are understood. */
export function toNum(s: string | number | undefined): number {
  if (typeof s === "number") return Number.isFinite(s) ? s : 0;
  if (!s) return 0;
  let t = s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  t = t.replace(/[,٬\s]/g, "").replace("٫", ".");
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : 0;
}
export const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
export const isoToday = (tz = "Asia/Baghdad") => new Date().toLocaleDateString("en-CA", { timeZone: tz });
export const fmtDate = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso || "");
/** dd/mm/yyyy, d-m-yyyy or yyyy-mm-dd (also with Arabic digits) -> ISO; anything else is returned unchanged. */
export function parseDate(s: string): string {
  const t = s.trim().replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(t);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : t;
}
export const fmtNum = (n: number, digits = 0) => n.toLocaleString("en-US", { maximumFractionDigits: digits, minimumFractionDigits: 0 });
export function fmtMoney(n: number, cur: "IQD" | "USD", lang: Lang): string {
  if (cur === "IQD") return `${fmtNum(Math.round(n))} ${lang === "ar" ? "د.ع" : "IQD"}`;
  return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${lang === "ar" ? "دولار" : "USD"}`;
}

// ---------- storage (this browser only) ----------
const KEY = (store: string) => `albaraa:reg:${store}`;
export function loadRows(store: string): Rec[] {
  try {
    const d = JSON.parse(localStorage.getItem(KEY(store)) || "null");
    return d?.v === 1 && Array.isArray(d.rows) ? (d.rows as Rec[]) : [];
  } catch { return []; }
}
export function saveRows(store: string, rows: Rec[]): boolean {
  try { localStorage.setItem(KEY(store), JSON.stringify({ v: 1, rows })); return true; } catch { return false; }
}
export const clearRows = (store: string) => { try { localStorage.removeItem(KEY(store)); } catch { /* ignore */ } };

// ---------- office profile shared by every tool (letterhead of printed lists, currency) ----------
export type Profile = { org: string; sub: string; line: string; logo: string; currency: "IQD" | "USD" };
const PKEY = "albaraa:office-profile";
export const defaultProfile = (): Profile => ({ org: "", sub: "", line: "", logo: "", currency: "IQD" });
export function loadProfile(): Profile {
  try { return { ...defaultProfile(), ...(JSON.parse(localStorage.getItem(PKEY) || "{}") as Partial<Profile>) }; } catch { return defaultProfile(); }
}
export function saveProfile(p: Profile) { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* ignore */ } }

// ---------- computed values, filtering, sorting ----------
export const cval = (c: Computed, r: Rec) => c.fn(r);
export function nextNumber(cfg: Cfg, rows: Rec[]): string {
  if (!cfg.numberKey) return "";
  let max = 0;
  for (const r of rows) { const m = /(\d+)\s*$/.exec(r[cfg.numberKey] ?? ""); if (m) max = Math.max(max, parseInt(m[1], 10)); }
  return `${cfg.numberPrefix ?? ""}${String(max + 1).padStart(4, "0")}`;
}
export type Query = { q: string; filter: string; from: string; to: string; sort: string; dir: "asc" | "desc" };
export function applyQuery(cfg: Cfg, rows: Rec[], q: Query): Rec[] {
  const needle = q.q.trim().toLowerCase();
  let out = rows.filter((r) => {
    if (q.filter && cfg.filter && r[cfg.filter] !== q.filter) return false;
    if (cfg.dateKey) { const d = r[cfg.dateKey] ?? ""; if (q.from && d < q.from) return false; if (q.to && d > q.to) return false; }
    if (!needle) return true;
    return cfg.fields.some((f) => f.type !== "image" && (r[f.key] ?? "").toLowerCase().includes(needle)) || (cfg.numberKey ? false : false);
  });
  const key = q.sort || cfg.dateKey || "_t";
  const num = cfg.fields.find((f) => f.key === key)?.type === "money" || cfg.fields.find((f) => f.key === key)?.type === "number";
  out = [...out].sort((a, b) => {
    const x = key === "_t" ? Number(a._t) : num ? toNum(a[key]) : (a[key] ?? ""), y = key === "_t" ? Number(b._t) : num ? toNum(b[key]) : (b[key] ?? "");
    return (x < y ? -1 : x > y ? 1 : 0) * (q.dir === "asc" ? 1 : -1);
  });
  return out;
}
export function sums(cfg: Cfg, rows: Rec[]): Record<string, number> {
  const o: Record<string, number> = {};
  for (const k of cfg.sumKeys ?? []) {
    const c = cfg.computed?.find((x) => x.key === k);
    o[k] = rows.reduce((a, r) => a + (c ? Number(c.fn(r)) || 0 : toNum(r[k])), 0);
  }
  return o;
}
export type ReportRow = { key: string; count: number; sums: Record<string, number> };
/** Totals per day or per month (by the register's date field) and counts per filter value. */
export function report(cfg: Cfg, rows: Rec[], by: "day" | "month"): ReportRow[] {
  if (!cfg.dateKey) return [];
  const m = new Map<string, ReportRow>();
  for (const r of rows) {
    const d = r[cfg.dateKey] ?? ""; if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    const k = by === "day" ? d : d.slice(0, 7);
    const row = m.get(k) ?? { key: k, count: 0, sums: {} };
    row.count++;
    for (const sk of cfg.sumKeys ?? []) { const c = cfg.computed?.find((x) => x.key === sk); row.sums[sk] = (row.sums[sk] ?? 0) + (c ? Number(c.fn(r)) || 0 : toNum(r[sk])); }
    m.set(k, row);
  }
  return [...m.values()].sort((a, b) => (a.key < b.key ? 1 : -1));
}
export function counts(cfg: Cfg, rows: Rec[]): Record<string, number> {
  const o: Record<string, number> = {};
  if (cfg.filter) for (const r of rows) o[r[cfg.filter] ?? ""] = (o[r[cfg.filter] ?? ""] ?? 0) + 1;
  return o;
}

// ---------- CSV (Excel opens it with the BOM; Arabic headers) ----------
const colLabel = (f: { label: { ar: string; en: string } }, lang: Lang) => f.label[lang];
export function rowsToCsv(cfg: Cfg, rows: Rec[], lang: Lang): string {
  const fields = cfg.fields.filter((f) => f.type !== "image");
  const comps = cfg.computed ?? [];
  const head = [...fields.map((f) => colLabel(f, lang)), ...comps.map((c) => colLabel(c, lang))];
  const body = rows.map((r) => [...fields.map((f) => optLabel(f, r[f.key] ?? "", lang)), ...comps.map((c) => c.fn(r))]);
  return "\ufeff" + toCsv([head, ...body]);
}
const optLabel = (f: Field, v: string, lang: Lang) => (f.type === "select" ? f.options?.find((o) => o.v === v)?.label[lang] ?? v : v);
/** Rows from CSV text. Headers may be the field labels (Arabic or English) or the field keys; unknown columns are ignored. */
export function csvToRows(cfg: Cfg, text: string): { rows: Rec[]; skipped: number } {
  const clean = text.replace(/^\ufeff/, "");
  const delim = clean.split(/\r?\n/, 1)[0].includes(";") && !clean.split(/\r?\n/, 1)[0].includes(",") ? ";" : clean.split(/\r?\n/, 1)[0].includes("\t") ? "\t" : ",";
  const table = parseCsv(clean, delim).filter((r) => r.some((c) => c.trim()));
  if (table.length < 2) return { rows: [], skipped: 0 };
  const head = table[0].map((h) => h.trim().toLowerCase());
  const map = cfg.fields.filter((f) => f.type !== "image").map((f) => ({ f, i: head.findIndex((h) => h === f.label.ar.toLowerCase() || h === f.label.en.toLowerCase() || h === f.key.toLowerCase()) })).filter((x) => x.i >= 0);
  const rows: Rec[] = []; let skipped = 0;
  for (const line of table.slice(1)) {
    const r: Rec = { id: uid(), _t: String(Date.now() + rows.length) };
    let any = false;
    for (const { f, i } of map) {
      let v = (line[i] ?? "").trim();
      if (f.type === "date") v = parseDate(v);
      else if (f.type === "select") v = f.options?.find((o) => o.v === v || o.label.ar === v || o.label.en.toLowerCase() === v.toLowerCase())?.v ?? v;
      else if (f.type === "money" || f.type === "number") v = v ? String(toNum(v)) : "";
      if (v) any = true;
      r[f.key] = v;
    }
    if (any) rows.push(r); else skipped++;
  }
  return { rows, skipped };
}

// ---------- backup ----------
export const backupJson = (cfg: Cfg, rows: Rec[]) => JSON.stringify({ app: "albaraa", store: cfg.store, v: 1, exported: new Date().toISOString(), rows }, null, 1);
export function parseBackup(cfg: Cfg, text: string): Rec[] | null {
  try { const d = JSON.parse(text); if (d?.app === "albaraa" && d.store === cfg.store && Array.isArray(d.rows)) return d.rows.map((r: Rec) => ({ ...r, id: r.id || uid(), _t: r._t || String(Date.now()) })); } catch { /* not a backup */ }
  return null;
}
