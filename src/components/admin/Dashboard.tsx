"use client";
import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, TOOLS } from "@/lib/tools";
import type { PanelProps } from "./AdminApp";
import { Card, fmt, Msg } from "./ui";

type Stats = Record<string, number> & { top_tools: { slug: string; n: number }[]; top_pages: { path: string; n: number }[]; tool_counts_30d: Record<string, number> };

/** Real numbers from site_events (first-party, anonymous). Zero visits shows zeros: there is no demo data. */
export default function Dashboard({ sb }: PanelProps) {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { sb.rpc("admin_stats").then(({ data, error }) => (error ? setErr(error.message) : setS(data as Stats))); }, [sb]);
  const cats = useMemo(() => {
    const cat = new Map(TOOLS.map((t) => [t.slug, t.category as string]));
    const sum: Record<string, number> = {};
    for (const [slug, n] of Object.entries(s?.tool_counts_30d ?? {})) { const c = cat.get(slug); if (c) sum[c] = (sum[c] ?? 0) + n; }
    return Object.entries(sum).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [s]);
  if (err) return <Msg kind="err">{err}</Msg>;
  if (!s) return <p className="text-text-secondary">…</p>;
  const boxes: [string, unknown][] = [["زوار اليوم", s.visitors_today], ["زوار الأسبوع (7 أيام)", s.visitors_week], ["زوار الشهر (30 يوماً)", s.visitors_month], ["مشاهدات الصفحات (الكل)", s.pageviews_total], ["الزوار الفريدون (الكل)", s.unique_total], ["إعلانات الشركاء النشطة", s.ads_active], ["مرات ظهور الإعلانات", s.ad_views], ["نقرات الإعلانات", s.ad_clicks]];
  const list = (rows: { k: string; n: number }[]) => (rows.length ? <ol className="grid gap-1 text-[13px]">{rows.map((r) => <li key={r.k} className="flex justify-between gap-3"><span dir="ltr" className="truncate">{r.k}</span><b>{fmt(r.n)}</b></li>)}</ol> : <p className="text-[13px] text-text-secondary">لا توجد بيانات بعد.</p>);
  return (
    <div className="grid gap-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{boxes.map(([l, v]) => <Card key={l}><p className="text-[12px] text-text-secondary">{l}</p><p className="mt-1 text-[24px] font-semibold text-text-primary">{fmt(v)}</p></Card>)}</div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="أكثر الأدوات استخداماً (30 يوماً)">{list(s.top_tools.map((t) => ({ k: t.slug, n: t.n })))}</Card>
        <Card title="أكثر الصفحات زيارة (30 يوماً)">{list(s.top_pages.map((t) => ({ k: t.path, n: t.n })))}</Card>
        <Card title="أكثر التصنيفات استخداماً (30 يوماً)">{list(cats.map(([k, n]) => ({ k: CATEGORIES.includes(k as never) ? k : k, n })))}</Card>
      </div>
      <p className="text-[12px] text-text-tertiary">الأرقام تأتي من عدّاد زيارات داخلي مجهول (بلا ملفات تعريف ارتباط ولا IP). الزائر الفريد = جلسة متصفح واحدة، وليس شخصاً محدداً.</p>
    </div>
  );
}
