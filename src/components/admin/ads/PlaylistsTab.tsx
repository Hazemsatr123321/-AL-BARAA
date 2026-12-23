"use client";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isVideo, type Ad, type AdsData } from "@/lib/ad-signage";
import { DISPLAY_DEFAULTS } from "@/lib/ad-signage";
import VideoScreen from "@/components/ads/signage/VideoScreen";
import "@/components/ads/signage/signage.css";
import type { Me } from "../AdminApp";
import { btn2Cls, btnCls, Card, dangerCls, inputCls, Msg } from "../ui";

type PL = { id: string; name: string; loop: boolean; active: boolean };
type Item = { id: string; playlist_id: string; ad_id: string; position: number; enabled: boolean };
export const T = { label: "إعلان", cta: "اعرف المزيد", play: "تشغيل", pause: "إيقاف مؤقت", mute: "كتم", unmute: "صوت", skip: "تخطي", replay: "إعادة", tapToPlay: "تشغيل" };

/** Playlists for the single video screen: create, add ads, drag (or use the arrows) to reorder, enable/disable items, preview, save. */
export default function PlaylistsTab({ sb, ads }: { sb: SupabaseClient; me: Me; ads: Ad[] }) {
  const [pls, setPls] = useState<PL[]>([]); const [sel, setSel] = useState(""); const [items, setItems] = useState<Item[]>([]);
  const [name, setName] = useState(""); const [add, setAdd] = useState(""); const [drag, setDrag] = useState<number | null>(null); const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null); const [dirty, setDirty] = useState(false);
  const byId = new Map(ads.map((a) => [a.id, a]));
  const loadPl = useCallback(async () => { const { data } = await sb.from("ad_playlists").select("*").order("created_at"); const l = (data as PL[]) ?? []; setPls(l); setSel((s) => s || l[0]?.id || ""); }, [sb]);
  const loadItems = useCallback(async (id: string) => { if (!id) return setItems([]); const { data } = await sb.from("ad_playlist_items").select("*").eq("playlist_id", id).order("position"); setItems((data as Item[]) ?? []); setDirty(false); }, [sb]);
  useEffect(() => { void loadPl(); }, [loadPl]);
  useEffect(() => { void loadItems(sel); }, [sel, loadItems]);
  const cur = pls.find((p) => p.id === sel);
  const err = (e: { message: string } | null) => { if (e) setMsg({ k: "err", t: e.message }); return !!e; };

  const move = (from: number, to: number) => { if (to < 0 || to >= items.length || from === to) return; const l = [...items]; const [x] = l.splice(from, 1); l.splice(to, 0, x); setItems(l); setDirty(true); };
  async function saveOrder() {
    const rows = items.map((it, i) => ({ ...it, position: i }));
    const { error } = await sb.from("ad_playlist_items").upsert(rows); if (err(error)) return;
    setItems(rows); setDirty(false); setMsg({ k: "ok", t: "تم حفظ الترتيب." });
  }
  const status = (a?: Ad) => (!a ? "محذوف" : a.media_status !== "ready" ? (a.media_status === "uploading" ? "قيد الرفع" : "غير صالح") : !a.active ? "متوقف" : a.ends_at && Date.parse(a.ends_at) < Date.now() ? "منتهي" : "جاهز");

  const previewData: AdsData | null = cur ? { display: { ...DISPLAY_DEFAULTS, enabled: true, mode: "screen" }, ads: ads.map((a) => ({ ...a, active: true, archived: false, starts_at: null, ends_at: null, media_status: "ready" })), playlist: { id: cur.id, loop: cur.loop, adIds: items.filter((i) => i.enabled).map((i) => i.ad_id) } } : null;
  const prevAds = previewData ? previewData.playlist!.adIds.map((id) => previewData.ads.find((a) => a.id === id)).filter((a): a is Ad => !!a) : [];

  return (
    <div className="grid gap-4">
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      <Card title="قوائم التشغيل">
        <div className="flex flex-wrap items-center gap-2">
          <select className={`${inputCls} max-w-xs`} value={sel} onChange={(e) => { setSel(e.target.value); setPreview(false); }} aria-label="القائمة">{pls.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (متوقفة)"}</option>)}{!pls.length ? <option value="">لا توجد قوائم</option> : null}</select>
          <input className={`${inputCls} max-w-[200px]`} placeholder="اسم قائمة جديدة" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
          <button className={btnCls} onClick={async () => { if (!name.trim()) return; const { data, error } = await sb.from("ad_playlists").insert({ name: name.trim() }).select().single(); if (err(error)) return; setName(""); await loadPl(); setSel((data as PL).id); }}>إنشاء</button>
        </div>
        {cur ? (
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px]">
            <label><input type="checkbox" checked={cur.loop} onChange={async (e) => { err((await sb.from("ad_playlists").update({ loop: e.target.checked }).eq("id", cur.id)).error); void loadPl(); }} /> تكرار القائمة تلقائياً</label>
            <label><input type="checkbox" checked={cur.active} onChange={async (e) => { err((await sb.from("ad_playlists").update({ active: e.target.checked }).eq("id", cur.id)).error); void loadPl(); }} /> القائمة مفعّلة</label>
            <button className={btn2Cls} onClick={async () => { const n = prompt("الاسم الجديد:", cur.name); if (n?.trim()) { err((await sb.from("ad_playlists").update({ name: n.trim() }).eq("id", cur.id)).error); void loadPl(); } }}>إعادة تسمية</button>
            <button className={dangerCls} onClick={async () => { if (confirm("حذف القائمة؟ (الإعلانات نفسها لا تُحذف)")) { err((await sb.from("ad_playlists").delete().eq("id", cur.id)).error); setSel(""); void loadPl(); } }}>حذف القائمة</button>
          </div>
        ) : null}
      </Card>
      {cur ? (
        <Card title={`عناصر القائمة (${items.length})`} actions={<div className="flex gap-2"><button className={btn2Cls} onClick={() => setPreview((p) => !p)}>{preview ? "إخفاء المعاينة" : "معاينة القائمة"}</button><button className={btnCls} disabled={!dirty} onClick={saveOrder}>حفظ الترتيب</button></div>}>
          <p className="mb-2 text-[12px] text-text-tertiary">العنصر الأول يبدأ منه العرض. اسحب الصفوف أو استخدم الأسهم. الفيديو التالي يبدأ فقط بعد انتهاء الحالي.</p>
          <ol className="grid gap-1.5">
            {items.map((it, i) => {
              const a = byId.get(it.ad_id); const st = status(a);
              return (
                <li key={it.id} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }} className={`flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface-card p-2 text-[13px] ${drag === i ? "opacity-50" : ""}`}>
                  <span aria-hidden="true" className="cursor-grab select-none px-1 text-text-tertiary">⋮⋮</span><b className="w-6 text-center">{i + 1}</b>
                  <span className="min-w-0 flex-1 truncate">{a ? `${a.company} — ${a.title}` : "(إعلان محذوف)"} <span className="text-text-tertiary">· {a ? (isVideo(a) ? "فيديو" : "صورة") : ""}</span></span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] ${st === "جاهز" ? "bg-semantic-success-muted text-semantic-success-muted-foreground" : "bg-semantic-error-muted text-semantic-error-muted-foreground"}`}>{st}</span>
                  <label><input type="checkbox" checked={it.enabled} onChange={async (e) => { err((await sb.from("ad_playlist_items").update({ enabled: e.target.checked }).eq("id", it.id)).error); void loadItems(sel); }} /> مفعّل</label>
                  <button className={btn2Cls} aria-label="أعلى" disabled={i === 0} onClick={() => move(i, i - 1)}>▲</button>
                  <button className={btn2Cls} aria-label="أسفل" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>▼</button>
                  <button className={dangerCls} onClick={async () => { err((await sb.from("ad_playlist_items").delete().eq("id", it.id)).error); void loadItems(sel); }}>إزالة</button>
                </li>
              );
            })}
          </ol>
          {!items.length ? <p className="text-[13px] text-text-secondary">القائمة فارغة. أضف إعلانات من الأسفل.</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <select className={`${inputCls} max-w-sm`} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="إضافة إعلان"><option value="">اختر إعلاناً للإضافة…</option>{ads.filter((a) => !a.archived && !items.some((i) => i.ad_id === a.id)).map((a) => <option key={a.id} value={a.id}>{isVideo(a) ? "🎬" : "🖼"} {a.company} — {a.title}</option>)}</select>
            <button className={btn2Cls} disabled={!add} onClick={async () => { err((await sb.from("ad_playlist_items").insert({ playlist_id: sel, ad_id: add, position: items.length }).select()).error); setAdd(""); void loadItems(sel); }}>إضافة</button>
          </div>
          {preview && previewData ? <div className="mt-5"><p className="mb-2 text-[12px] text-text-tertiary">معاينة (لا تُحسب في الإحصاءات):</p>{prevAds.length ? <VideoScreen ads={prevAds} display={previewData.display} loop={cur.loop} t={T} preview /> : <p className="text-[13px] text-text-secondary">لا توجد عناصر مفعّلة للمعاينة.</p>}</div> : null}
        </Card>
      ) : null}
    </div>
  );
}
