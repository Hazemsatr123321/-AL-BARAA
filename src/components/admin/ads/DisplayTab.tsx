"use client";
import { useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mergeDisplay, type Ad, type AdDisplay, type AdsData } from "@/lib/ad-signage";
import { AdsFooter, AdsStage } from "@/components/ads/signage/AdsStage";
import { stageLabels } from "@/lib/ad-labels";
import type { Me } from "../AdminApp";
import { btnCls, Card, Field, inputCls, Msg } from "../ui";

const LABELS = stageLabels({ adsSection: "الإعلانات", adsSub: "إعلانات الشركاء", adLabel: "إعلان", adsCta: "اعرف المزيد", adsNext: "التالي", adsPrev: "السابق", adsPlay: "تشغيل", adsPause: "إيقاف مؤقت", adsMute: "كتم", adsUnmute: "صوت", adsSkip: "تخطي", adsReplay: "إعادة التشغيل", adsTapToPlay: "تشغيل", adsFooterTitle: "إعلانات الشركاء" });
type Flags = "showLogo" | "showTitle" | "showDescription" | "showCta";
const FLAG_LABELS: [Flags, string][] = [["showLogo", "إظهار شعار المعلن"], ["showTitle", "إظهار العنوان"], ["showDescription", "إظهار الوصف"], ["showCta", "إظهار زر الرابط"]];

/** Display mode, motion, timing, backgrounds, footer strip. Saved to site_settings.ad_display and applied to the live site immediately. */
export default function DisplayTab({ sb, ads }: { sb: SupabaseClient; me: Me; ads: Ad[] }) {
  const [d, setD] = useState<AdDisplay>(mergeDisplay(null));
  const [pls, setPls] = useState<{ id: string; name: string; loop: boolean }[]>([]);
  const [items, setItems] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    sb.from("site_settings").select("value").eq("key", "ad_display").maybeSingle().then(({ data }) => { setD(mergeDisplay(data?.value)); setLoaded(true); });
    sb.from("ad_playlists").select("id,name,loop").eq("active", true).then(({ data }) => setPls(data ?? []));
  }, [sb]);
  useEffect(() => {
    const id = d.screen.playlist_id; if (!id) return setItems([]);
    sb.from("ad_playlist_items").select("ad_id").eq("playlist_id", id).eq("enabled", true).order("position").then(({ data }) => setItems((data ?? []).map((r: { ad_id: string }) => r.ad_id)));
  }, [sb, d.screen.playlist_id]);

  const set = (p: Partial<AdDisplay>) => setD((x) => ({ ...x, ...p }));
  const sub = <K extends "tiles" | "screen" | "footer">(k: K, p: Partial<AdDisplay[K]>) => setD((x) => ({ ...x, [k]: { ...x[k], ...p } }));

  // Preview shows every non-archived ad as if it were live, so a draft can be judged before it is published.
  const preview: AdsData = useMemo(() => {
    const pl = pls.find((p) => p.id === d.screen.playlist_id);
    return { display: { ...d, enabled: true, footer: { ...d.footer, enabled: true } }, ads: ads.filter((a) => !a.archived).map((a) => ({ ...a, active: true, starts_at: null, ends_at: null, media_status: "ready" as const })), playlist: pl ? { id: pl.id, loop: pl.loop && d.screen.loop, adIds: items } : null };
  }, [d, ads, pls, items]);

  async function save() {
    if (d.mode === "screen" && !d.screen.playlist_id && !ads.some((a) => a.show_in_screen)) return setMsg({ k: "err", t: "اختر قائمة تشغيل أو فعّل «الشاشة الواحدة» على إعلان واحد على الأقل." });
    const { error } = await sb.from("site_settings").upsert({ key: "ad_display", value: d, is_public: true, updated_at: new Date().toISOString() });
    setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "تم الحفظ. التغيير ظاهر للزوار فور فتحهم الصفحة (لا حاجة لإعادة نشر الموقع)." });
  }
  const flags = (k: "tiles" | "screen" | "footer") => <div className="flex flex-wrap gap-x-5 gap-y-1 text-[13px]">{FLAG_LABELS.map(([f, l]) => <label key={f}><input type="checkbox" checked={d[k][f]} onChange={(e) => sub(k, { [f]: e.target.checked } as never)} /> {l}</label>)}</div>;
  if (!loaded) return <p className="text-text-secondary">…</p>;

  return (
    <div className="grid gap-4">
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      <Card title="الإعدادات العامة">
        <div className="grid gap-3 md:grid-cols-2">
          <label className="flex items-center gap-2 text-[14px] font-medium"><input type="checkbox" checked={d.enabled} onChange={(e) => set({ enabled: e.target.checked })} /> تشغيل قسم الإعلانات في الصفحة الرئيسية (إيقافه يخفيه فوراً)</label>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={d.motion} onChange={(e) => set({ motion: e.target.checked })} /> تفعيل الحركة والتبديل التلقائي (إيقافه يجعل العرض ثابتاً)</label>
          <Field label="نمط العرض الرئيسي"><select className={inputCls} value={d.mode} onChange={(e) => set({ mode: e.target.value as AdDisplay["mode"] })}><option value="tiles">المربعات الإعلانية المتنقلة (3D)</option><option value="screen">الشاشة الواحدة للفيديوهات المتتابعة</option></select></Field>
          <Field label="خلفية الشاشة"><select className={inputCls} value={d.background} onChange={(e) => set({ background: e.target.value as AdDisplay["background"] })}><option value="blur">ضبابية من نفس الصورة</option><option value="dark">سوداء</option></select></Field>
        </div>
      </Card>
      {d.mode === "tiles" ? (
        <Card title="المربعات المتنقلة">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label={`سرعة الانتقال: كل ${d.tiles.speed} ثوانٍ`}><input type="range" min={3} max={20} value={d.tiles.speed} onChange={(e) => sub("tiles", { speed: Number(e.target.value) })} className="w-full" /></Field>
            <Field label="نوع التأثير"><select className={inputCls} value={d.tiles.transition} onChange={(e) => sub("tiles", { transition: e.target.value as never })}><option value="coverflow">ثلاثي الأبعاد (Coverflow)</option><option value="slide">انزلاق</option><option value="fade">تلاشٍ</option></select></Field>
          </div>
          <div className="mt-3">{flags("tiles")}</div>
        </Card>
      ) : (
        <Card title="الشاشة الواحدة">
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="قائمة التشغيل"><select className={inputCls} value={d.screen.playlist_id ?? ""} onChange={(e) => sub("screen", { playlist_id: e.target.value || null })}><option value="">بدون قائمة (كل إعلانات الشاشة بترتيبها)</option>{pls.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
            <Field label="نسبة أبعاد الشاشة"><select className={inputCls} value={d.aspect} onChange={(e) => set({ aspect: e.target.value })}>{["16/9", "21/9", "4/3", "1/1"].map((a) => <option key={a}>{a}</option>)}</select></Field>
            <Field label="مدة عرض الصورة الثابتة الافتراضية (ثوانٍ)"><input className={inputCls} type="number" min={3} max={120} value={d.screen.imageSeconds} onChange={(e) => sub("screen", { imageSeconds: Number(e.target.value) })} /></Field>
            <Field label="تأثير الانتقال"><select className={inputCls} value={d.screen.transition} onChange={(e) => sub("screen", { transition: e.target.value as never })}><option value="fade">تلاشٍ</option><option value="slide">انزلاق</option></select></Field>
          </div>
          <label className="mt-3 flex items-center gap-2 text-[13px]"><input type="checkbox" checked={d.screen.loop} onChange={(e) => sub("screen", { loop: e.target.checked })} /> إعادة العرض من البداية بعد آخر عنصر</label>
          <div className="mt-3">{flags("screen")}</div>
        </Card>
      )}
      <Card title="الشريط الإعلاني السفلي">
        <label className="flex items-center gap-2 text-[14px] font-medium"><input type="checkbox" checked={d.footer.enabled} onChange={(e) => sub("footer", { enabled: e.target.checked })} /> تشغيل الشريط أعلى التذييل</label>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label={`سرعة التبديل: كل ${d.footer.speed} ثوانٍ`}><input type="range" min={3} max={20} value={d.footer.speed} onChange={(e) => sub("footer", { speed: Number(e.target.value) })} className="w-full" /></Field>
          <Field label="التأثير"><select className={inputCls} value={d.footer.transition} onChange={(e) => sub("footer", { transition: e.target.value as never })}><option value="slide">انزلاق</option><option value="fade">تلاشٍ</option></select></Field>
        </div>
        <div className="mt-3">{flags("footer")}</div>
        <p className="mt-2 text-[12px] text-text-tertiary">الإعلانات التي تظهر فيه هي التي فعّلتَ لها «الشريط السفلي» في صفحة تعديل الإعلان.</p>
      </Card>
      <div><button className={btnCls} onClick={save}>حفظ وتطبيق على الموقع</button></div>
      <Card title="معاينة (تعرض كل الإعلانات غير المؤرشفة ولو كانت متوقفة، ولا تُحسب في الإحصاءات)">
        <div dir="rtl">
          <AdsStage labels={LABELS} preview={{ ...preview, display: { ...preview.display, mode: d.mode } }} />
          {d.footer.enabled ? <AdsFooter labels={LABELS} preview={preview} /> : null}
        </div>
      </Card>
    </div>
  );
}
