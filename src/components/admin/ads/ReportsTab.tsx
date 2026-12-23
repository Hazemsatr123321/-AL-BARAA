"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Me } from "../AdminApp";
import { btn2Cls, Card, fmt, Msg } from "../ui";

type R = { ad_id: string; company: string; title: string; media_type: string; active: boolean; archived: boolean; starts_at: string | null; ends_at: string | null; views: number; clicks: number; ctr: number; video_starts: number; video_completes: number; completion_rate: number; skips: number; errors: number };
const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Per-ad statistics from the database (views, clicks, CTR, video starts/completions/skips/errors). */
type PR = { playlist_id: string; name: string; active: boolean; loop: boolean; items: number; views: number; clicks: number; ctr: number; video_starts: number; video_completes: number; completion_rate: number; skips: number; errors: number };
export default function ReportsTab({ sb }: { sb: SupabaseClient; me: Me }) {
  const [days, setDays] = useState(30); const [rows, setRows] = useState<R[]>([]); const [err, setErr] = useState(""); const [pls, setPls] = useState<PR[]>([]);
  useEffect(() => {
    const to = new Date(); const from = new Date(Date.now() - (days - 1) * 864e5);
    sb.rpc("playlist_report", { p_from: iso(from), p_to: iso(to) }).then(({ data }) => setPls(((data as PR[]) ?? []).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks), video_starts: Number(r.video_starts), video_completes: Number(r.video_completes), skips: Number(r.skips), errors: Number(r.errors), items: Number(r.items), ctr: Number(r.ctr), completion_rate: Number(r.completion_rate) }))));
    sb.rpc("ad_report", { p_from: iso(from), p_to: iso(to) }).then(({ data, error }) => { setErr(error?.message ?? ""); setRows(((data as R[]) ?? []).map((r) => ({ ...r, views: Number(r.views), clicks: Number(r.clicks), video_starts: Number(r.video_starts), video_completes: Number(r.video_completes), skips: Number(r.skips), errors: Number(r.errors), ctr: Number(r.ctr), completion_rate: Number(r.completion_rate) }))); });
  }, [sb, days]);
  const sum = (k: keyof R) => rows.reduce((s, r) => s + Number(r[k]), 0);
  const tv = sum("views"), tc = sum("clicks"), ts = sum("video_starts"), tcomp = sum("video_completes");
  const maxCtr = Math.max(0.01, ...rows.map((r) => r.ctr));
  const csv = () => {
    const head = ["company", "title", "type", "views", "clicks", "ctr_percent", "video_starts", "video_completes", "completion_percent", "skips", "errors"];
    const q = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const body = rows.map((r) => [r.company, r.title, r.media_type, r.views, r.clicks, r.ctr, r.video_starts, r.video_completes, r.completion_rate, r.skips, r.errors].map(q).join(","));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head.join(","), ...body].join("\n")], { type: "text/csv;charset=utf-8" })); a.download = `ads-report-${days}d.csv`; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <div className="grid gap-4">
      {err ? <Msg kind="err">{err}</Msg> : null}
      <div className="flex flex-wrap items-center gap-2">{[7, 30, 90, 365].map((d) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-lg px-3 py-1.5 text-[13px] ${days === d ? "bg-brand-primary text-white" : "border border-border bg-surface-card"}`}>آخر {d} يوماً</button>)}<button className={btn2Cls} onClick={csv} disabled={!rows.length}>تصدير CSV</button></div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[["مرات الظهور", fmt(tv)], ["النقرات", fmt(tc)], ["CTR", `${tv ? ((tc * 100) / tv).toFixed(2) : "0.00"}%`], ["بدء الفيديو", fmt(ts)], ["اكتمال المشاهدة", `${ts ? ((tcomp * 100) / ts).toFixed(1) : "0.0"}%`]].map(([l, v]) => <Card key={l}><p className="text-[12px] text-text-secondary">{l}</p><p className="mt-1 text-[22px] font-semibold">{v}</p></Card>)}
      </div>
      <Card title="أداء كل إعلان (مرتّب بالظهور)">
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-[13px]">
          <thead><tr className="text-text-secondary"><th className="p-2 text-start">الإعلان</th><th className="p-2 text-start">ظهور</th><th className="p-2 text-start">نقرات</th><th className="p-2 text-start">CTR (مقارنة)</th><th className="p-2 text-start">بدء فيديو</th><th className="p-2 text-start">اكتمل</th><th className="p-2 text-start">نسبة الإكمال</th><th className="p-2 text-start">تخطّي</th><th className="p-2 text-start">أخطاء</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.ad_id} className="border-t border-border">
              <td className="p-2"><b>{r.company}</b><br /><span className="text-text-secondary">{r.title}</span>{r.archived ? " (مؤرشف)" : !r.active ? " (متوقف)" : ""}</td>
              <td className="p-2">{fmt(r.views)}</td><td className="p-2">{fmt(r.clicks)}</td>
              <td className="p-2"><div className="flex items-center gap-2"><span className="w-12">{r.ctr}%</span><span className="h-2 flex-1 rounded-full bg-surface-muted"><span className="block h-2 rounded-full bg-brand-primary" style={{ width: `${(r.ctr / maxCtr) * 100}%` }} /></span></div></td>
              <td className="p-2">{r.media_type === "video" ? fmt(r.video_starts) : "—"}</td><td className="p-2">{r.media_type === "video" ? fmt(r.video_completes) : "—"}</td><td className="p-2">{r.media_type === "video" ? `${r.completion_rate}%` : "—"}</td><td className="p-2">{r.media_type === "video" ? fmt(r.skips) : "—"}</td><td className="p-2">{fmt(r.errors)}</td>
            </tr>))}</tbody>
        </table></div>
        {!rows.length ? <p className="text-[13px] text-text-secondary">لا توجد إعلانات بعد.</p> : null}
      </Card>
      <Card title="أداء قوائم التشغيل (الشاشة الواحدة)">
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[13px]">
          <thead><tr className="text-text-secondary"><th className="p-2 text-start">القائمة</th><th className="p-2 text-start">العناصر</th><th className="p-2 text-start">ظهور</th><th className="p-2 text-start">نقرات</th><th className="p-2 text-start">CTR</th><th className="p-2 text-start">بدء فيديو</th><th className="p-2 text-start">اكتمل</th><th className="p-2 text-start">نسبة الإكمال</th><th className="p-2 text-start">تخطّي</th><th className="p-2 text-start">أخطاء</th></tr></thead>
          <tbody>{pls.map((r) => (<tr key={r.playlist_id} className="border-t border-border"><td className="p-2"><b>{r.name}</b>{r.active ? "" : " (متوقفة)"}</td><td className="p-2">{r.items}</td><td className="p-2">{fmt(r.views)}</td><td className="p-2">{fmt(r.clicks)}</td><td className="p-2">{r.ctr}%</td><td className="p-2">{fmt(r.video_starts)}</td><td className="p-2">{fmt(r.video_completes)}</td><td className="p-2">{r.completion_rate}%</td><td className="p-2">{fmt(r.skips)}</td><td className="p-2">{fmt(r.errors)}</td></tr>))}</tbody>
        </table></div>
        {!pls.length ? <p className="text-[13px] text-text-secondary">لا توجد قوائم تشغيل بعد.</p> : null}
      </Card>
      <p className="text-[12px] text-text-tertiary">طريقة الحساب: الظهور مرة واحدة لكل زائر لكل إعلان كل 30 دقيقة. النقرة مرة كل 5 ثوانٍ. «اكتمل» لا يُسجَّل إلا عند وصول الفيديو فعلياً إلى نهايته وبعد تسجيل بدايته لنفس الزائر. المعاينات داخل لوحة الإدارة لا تُحسب.</p>
    </div>
  );
}
