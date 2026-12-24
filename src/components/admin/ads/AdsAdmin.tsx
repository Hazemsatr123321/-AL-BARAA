"use client";
import { useCallback, useEffect, useState } from "react";
import type { Ad } from "@/lib/ad-signage";
import type { PanelProps } from "../AdminApp";
import { btn2Cls, btnCls, Card, dangerCls, fmt, Msg } from "../ui";
import AdEditor, { blankAd } from "./AdEditor";
import PlaylistsTab from "./PlaylistsTab";
import DisplayTab from "./DisplayTab";
import ReportsTab from "./ReportsTab";
import SponsorsTab from "./SponsorsTab";
import { removeByUrl } from "./media";

const TABS = [["ads", "الإعلانات"], ["playlists", "قوائم التشغيل"], ["display", "نمط العرض والمعاينة"], ["sponsors", "الرعاة"], ["reports", "التقارير"]] as const;
type Filter = "all" | "live" | "draft" | "scheduled" | "expired" | "archived";

export function adState(a: Ad, now = Date.now()): Filter {
  if (a.archived) return "archived";
  if (a.ends_at && Date.parse(a.ends_at) < now) return "expired";
  if (!a.active) return "draft";
  if (a.starts_at && Date.parse(a.starts_at) > now) return "scheduled";
  return "live";
}
const STATE_LABEL: Record<Filter, string> = { all: "الكل", live: "يعمل الآن", draft: "متوقف / مسودة", scheduled: "مجدول", expired: "منتهي", archived: "مؤرشف" };

/** Central place for the ad system: ads, playlists, display mode + preview, reports. */
export default function AdsAdmin({ sb, me }: PanelProps) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("ads");
  const [ads, setAds] = useState<Ad[]>([]);
  const [editing, setEditing] = useState<Ad | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const load = useCallback(async () => {
    const { data, error } = await sb.from("partner_ads").select("*").order("sort_order").order("created_at", { ascending: false });
    if (error) setMsg({ k: "err", t: error.message }); setAds((data as Ad[]) ?? []);
  }, [sb]);
  useEffect(() => { void load(); }, [load]);

  const patch = async (id: string, p: Partial<Ad>) => { const { error } = await sb.from("partner_ads").update(p).eq("id", id); if (error) setMsg({ k: "err", t: error.message }); void load(); };
  const rows = ads.filter((a) => filter === "all" || adState(a) === filter);
  const expired = ads.filter((a) => adState(a) === "expired");
  const extend = (a: Ad, days: number) => patch(a.id, { ends_at: new Date(Math.max(Date.now(), a.ends_at ? Date.parse(a.ends_at) : 0) + days * 864e5).toISOString(), archived: false, active: true });

  return (
    <div className="grid gap-4">
      <nav className="flex flex-wrap gap-1.5" aria-label="الإعلانات">
        {TABS.map(([id, l]) => <button key={id} onClick={() => setTab(id)} aria-current={tab === id} className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${tab === id ? "bg-text-primary text-surface-page" : "border border-border bg-surface-card text-text-primary"}`}>{l}</button>)}
      </nav>
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      {tab === "ads" ? (
        editing ? <AdEditor sb={sb} initial={editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); setMsg({ k: "ok", t: "تم الحفظ." }); void load(); }} /> : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button className={btnCls} onClick={() => { setMsg(null); setEditing(blankAd()); }}>+ إعلان جديد</button>
              <select className="rounded-lg border border-border bg-surface-card px-3 py-2 text-[13px]" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="تصفية">{(Object.keys(STATE_LABEL) as Filter[]).map((f) => <option key={f} value={f}>{STATE_LABEL[f]}</option>)}</select>
              {expired.length ? <button className={btn2Cls} onClick={async () => { await sb.from("partner_ads").update({ archived: true, active: false }).in("id", expired.map((a) => a.id)); void load(); }}>أرشفة المنتهية ({expired.length})</button> : null}
            </div>
            <Card title={`الإعلانات (${rows.length})`}>
              {rows.map((a) => {
                const st = adState(a);
                return (
                  <article key={a.id} className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-t-0">
                    <div className="h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-surface-muted">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {(a.poster_url || (a.media_type !== "video" && (a.media_url || a.image_url))) ? <img src={(a.poster_url || a.media_url || a.image_url)!} alt="" className="h-full w-full object-cover" loading="lazy" /> : <span className="flex h-full items-center justify-center text-[11px] text-text-tertiary">{a.media_type === "video" ? "فيديو" : "—"}</span>}
                    </div>
                    <div className="min-w-0 flex-1 text-[13px]">
                      <p className="truncate font-semibold text-text-primary">{a.company} — {a.title}</p>
                      <p className="text-text-secondary"><span className={`rounded-full px-2 py-0.5 text-[11px] ${st === "live" ? "bg-semantic-success-muted text-semantic-success-muted-foreground" : "bg-surface-muted"}`}>{STATE_LABEL[st]}</span> · {a.media_type === "video" ? "فيديو" : a.media_type === "logo" ? "شعار" : "صورة"} · ظهور {fmt(a.views)} · نقرات {fmt(a.clicks)} · ترتيب {a.sort_order}</p>
                      <p className="text-text-tertiary" dir="ltr">{a.starts_at?.slice(0, 10) ?? "—"} → {a.ends_at?.slice(0, 10) ?? "—"} · {[a.show_in_tiles && "tiles", a.show_in_screen && "screen", a.show_in_footer && "footer"].filter(Boolean).join(" / ") || "no placement"}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button className={btn2Cls} onClick={() => patch(a.id, { active: !a.active })}>{a.active ? "إيقاف" : "تفعيل"}</button>
                      <button className={btn2Cls} onClick={() => setEditing(a)}>تعديل</button>
                      <button className={btn2Cls} onClick={() => extend(a, 30)}>تمديد 30 يوماً</button>
                      <button className={btn2Cls} onClick={() => patch(a.id, { archived: !a.archived, ...(a.archived ? {} : { active: false }) })}>{a.archived ? "استرجاع" : "أرشفة"}</button>
                      <button className={dangerCls} onClick={async () => { if (!confirm("حذف الإعلان وملفاته نهائياً؟")) return; await sb.from("partner_ads").delete().eq("id", a.id); await Promise.all([a.media_url, a.poster_url, a.logo_url].map((u) => removeByUrl(sb, u))); void load(); }}>حذف</button>
                    </div>
                  </article>
                );
              })}
              {!rows.length ? <p className="text-[13px] text-text-secondary">لا توجد إعلانات في هذا التصنيف. اضغط «+ إعلان جديد» لإضافة أول إعلان.</p> : null}
            </Card>
          </>
        )
      ) : null}
      {tab === "playlists" ? <PlaylistsTab sb={sb} me={me} ads={ads} /> : null}
      {tab === "display" ? <DisplayTab sb={sb} me={me} ads={ads} /> : null}
      {tab === "sponsors" ? <SponsorsTab sb={sb} /> : null}
      {tab === "reports" ? <ReportsTab sb={sb} me={me} /> : null}
    </div>
  );
}
