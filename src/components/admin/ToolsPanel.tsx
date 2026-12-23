"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CATEGORIES, TOOLS } from "@/lib/tools";
import type { PanelProps } from "./AdminApp";
import { Card, inputCls, Msg } from "./ui";

type O = { slug: string; enabled: boolean; featured: boolean; is_free: boolean; needs_service: boolean; show_on_home: boolean; note: string | null };
const def = (slug: string): O => ({ slug, enabled: true, featured: false, is_free: true, needs_service: false, show_on_home: true, note: null });

/**
 * Per-tool switches stored in `tool_overrides`. The public site reads `enabled=false` rows (ToolGate) and hides those tools
 * and shows "temporarily unavailable" on their page. Other flags (featured, free, needs service, note) are saved now and
 * are for the admin's own tracking until the public pages are wired to show them.
 */
export default function ToolsPanel({ sb }: PanelProps) {
  const [ov, setOv] = useState<Record<string, O>>({}); const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [err, setErr] = useState(""); const [limit, setLimit] = useState(60);
  const load = useCallback(async () => { const { data, error } = await sb.from("tool_overrides").select("*"); if (error) setErr(error.message); setOv(Object.fromEntries(((data as O[]) ?? []).map((r) => [r.slug, r]))); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => TOOLS.filter((t) => (!cat || t.category === cat) && (!q || t.slug.includes(q.toLowerCase()))), [q, cat]);
  async function patch(slug: string, p: Partial<O>) {
    const next = { ...(ov[slug] ?? def(slug)), ...p };
    setOv((o) => ({ ...o, [slug]: next }));
    const { error } = await sb.from("tool_overrides").upsert({ ...next, updated_at: new Date().toISOString() });
    if (error) { setErr(error.message); void load(); } else setErr("");
  }
  const chk = (slug: string, k: "enabled" | "featured" | "is_free" | "needs_service") => <input type="checkbox" checked={(ov[slug] ?? def(slug))[k]} onChange={(e) => void patch(slug, { [k]: e.target.checked })} />;
  return (
    <Card title={`الأدوات (${TOOLS.length})`}>
      {err ? <Msg kind="err">{err}</Msg> : null}
      <div className="my-3 flex flex-wrap gap-2">
        <input className={`${inputCls} max-w-xs`} dir="ltr" placeholder="بحث بالمعرّف…" value={q} onChange={(e) => { setQ(e.target.value); setLimit(60); }} />
        <select className={`${inputCls} max-w-[200px]`} value={cat} onChange={(e) => { setCat(e.target.value); setLimit(60); }}><option value="">كل التصنيفات</option>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
      </div>
      <div className="overflow-x-auto"><table className="w-full text-[13px]">
        <thead><tr><th className="p-2 text-start">الأداة</th><th className="p-2 text-start">التصنيف</th><th className="p-2">مفعّلة</th><th className="p-2">مميّزة</th><th className="p-2">مجانية</th><th className="p-2">تحتاج خدمة خارجية</th></tr></thead>
        <tbody>{rows.slice(0, limit).map((t) => <tr key={t.slug} className="border-t border-border"><td className="p-2" dir="ltr">{t.slug}</td><td className="p-2" dir="ltr">{t.category}</td><td className="p-2 text-center">{chk(t.slug, "enabled")}</td><td className="p-2 text-center">{chk(t.slug, "featured")}</td><td className="p-2 text-center">{chk(t.slug, "is_free")}</td><td className="p-2 text-center">{chk(t.slug, "needs_service")}</td></tr>)}</tbody>
      </table></div>
      {rows.length > limit ? <button className="mt-3 rounded-lg border border-border px-3 py-2 text-[13px]" onClick={() => setLimit((l) => l + 120)}>عرض المزيد ({rows.length - limit})</button> : null}
    </Card>
  );
}
