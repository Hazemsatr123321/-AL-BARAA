"use client";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Ad } from "@/lib/ad-signage";
import { mergeDisplay } from "@/lib/ad-signage";
import AdCard from "@/components/ads/signage/AdCard";
import "@/components/ads/signage/signage.css";
import { btn2Cls, btnCls, Card, Field, fromLocalInput, inputCls, Msg, toLocalInput } from "../ui";
import { prepareImage, probeVideo, removeByUrl, uploadBlob } from "./media";

export const blankAd = (): Ad => ({ id: "", company: "", title: "", description: "", media_type: "image", media_url: "", image_url: null, poster_url: "", logo_url: "", link_url: "https://", cta_text: "اعرف المزيد", cta_url: "", format: "wide", layout: "media_cta", duration_seconds: null, sort_order: 0, priority: 0, show_in_tiles: true, show_in_screen: true, show_in_footer: false, active: false, archived: false, media_status: "ready", starts_at: null, ends_at: null });

const FLAGS = { showLogo: true, showTitle: true, showDescription: true, showCta: true };

/** Add / edit one ad: upload picture, video or logo, fill the text and link, choose where and how it appears, schedule it, preview, publish. */
export default function AdEditor({ sb, initial, onSaved, onCancel }: { sb: SupabaseClient; initial: Ad; onSaved: () => void; onCancel: () => void }) {
  const [ad, setAd] = useState<Ad>(initial);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const set = <K extends keyof Ad>(k: K, v: Ad[K]) => setAd((a) => ({ ...a, [k]: v }));
  const fail = (e: unknown) => setMsg({ k: "err", t: (e as Error).message });

  async function pickMain(file: File) {
    setMsg(null);
    try {
      if (ad.media_type === "video") {
        setBusy("جارٍ فحص الفيديو…");
        const p = await probeVideo(file);
        setBusy("جارٍ رفع الفيديو…");
        const old = [ad.media_url, ad.poster_url];
        const url = await uploadBlob(sb, file, file.type, "videos");
        let poster = "";
        if (p.poster) poster = await uploadBlob(sb, p.poster, "image/jpeg", "posters");
        setAd((a) => ({ ...a, media_url: url, poster_url: poster, media_status: "ready", format: a.format === "tall" ? "tall" : p.width && p.height && p.height > p.width ? "tall" : a.format }));
        for (const u of old) void removeByUrl(sb, u);
        setMsg({ k: "ok", t: `تم الرفع (${Math.round(p.duration)} ثانية، ${p.width}×${p.height}). تم التقاط صورة مصغرة تلقائياً.` });
      } else {
        setBusy("جارٍ تحسين الصورة ورفعها…");
        const { blob, type } = await prepareImage(file);
        const old = ad.media_url;
        const url = await uploadBlob(sb, blob, type, ad.media_type === "logo" ? "logos" : "images");
        setAd((a) => ({ ...a, media_url: url, media_status: "ready" }));
        void removeByUrl(sb, old);
        setMsg({ k: "ok", t: `تم الرفع (${Math.round(blob.size / 1024)} ك.ب بعد الضغط).` });
      }
    } catch (e) { fail(e); } finally { setBusy(""); }
  }
  async function pickLogo(file: File) {
    setMsg(null);
    try { setBusy("جارٍ رفع الشعار…"); const { blob, type } = await prepareImage(file); const old = ad.logo_url; const url = await uploadBlob(sb, blob, type, "logos"); set("logo_url", url); void removeByUrl(sb, old); } catch (e) { fail(e); } finally { setBusy(""); }
  }
  async function pickPoster(file: File) {
    setMsg(null);
    try { setBusy("جارٍ رفع الصورة المصغرة…"); const { blob, type } = await prepareImage(file); const old = ad.poster_url; const url = await uploadBlob(sb, blob, type, "posters"); set("poster_url", url); void removeByUrl(sb, old); } catch (e) { fail(e); } finally { setBusy(""); }
  }

  async function save(publish?: boolean) {
    setMsg(null);
    if (!ad.company.trim() || !ad.title.trim()) return setMsg({ k: "err", t: "اسم الشركة وعنوان الإعلان مطلوبان." });
    if (!ad.media_url) return setMsg({ k: "err", t: "ارفع صورة أو فيديو أو شعاراً للإعلان أولاً." });
    if (!/^https?:\/\//i.test(ad.link_url)) return setMsg({ k: "err", t: "رابط المعلن يجب أن يبدأ بـ https://" });
    if (ad.cta_url && !/^https?:\/\//i.test(ad.cta_url)) return setMsg({ k: "err", t: "رابط الزر يجب أن يبدأ بـ https://" });
    if (ad.starts_at && ad.ends_at && ad.ends_at < ad.starts_at) return setMsg({ k: "err", t: "تاريخ الانتهاء قبل تاريخ البداية." });
    const { id, views, clicks, image_url, ...rest } = ad; void views; void clicks; void image_url;
    const nul = (s: string | null) => (s && s.trim() ? s.trim() : null);
    const payload = { ...rest, description: nul(rest.description), poster_url: nul(rest.poster_url), logo_url: nul(rest.logo_url), cta_text: nul(rest.cta_text), cta_url: nul(rest.cta_url), active: publish ?? rest.active };
    setBusy("جارٍ الحفظ…");
    if (publish) {
      const { data, error } = await sb.from("site_settings").select("value").eq("key", "ad_display").maybeSingle();
      if (error) { setBusy(""); return fail(new Error(`تعذر تحميل إعداد العرض: ${error.message}`)); }
      const display = mergeDisplay(data?.value);
      if (!display.enabled) {
        const { error: settingError } = await sb.from("site_settings").upsert({ key: "ad_display", value: { ...display, enabled: true }, is_public: true, updated_at: new Date().toISOString() });
        if (settingError) { setBusy(""); return fail(new Error(`تعذر تفعيل قسم الإعلانات: ${settingError.message}`)); }
      }
    }
    const { error } = id ? await sb.from("partner_ads").update(payload).eq("id", id) : await sb.from("partner_ads").insert(payload);
    setBusy("");
    if (error) return fail(error); onSaved();
  }

  const accept = ad.media_type === "video" ? "video/mp4,video/webm" : "image/png,image/jpeg,image/webp";
  return (
    <Card title={ad.id ? "تعديل إعلان" : "إعلان جديد"}>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="اسم الشركة / المعلن"><input className={inputCls} value={ad.company} maxLength={100} onChange={(e) => set("company", e.target.value)} /></Field>
          <Field label="عنوان الإعلان"><input className={inputCls} value={ad.title} maxLength={150} onChange={(e) => set("title", e.target.value)} /></Field>
          <div className="md:col-span-2"><Field label="وصف قصير (اختياري)"><textarea className={inputCls} rows={2} maxLength={400} value={ad.description ?? ""} onChange={(e) => set("description", e.target.value)} /></Field></div>
          <Field label="نوع المادة"><select className={inputCls} value={ad.media_type} onChange={(e) => setAd((a) => ({ ...a, media_type: e.target.value as Ad["media_type"], media_url: "", poster_url: "" }))}><option value="image">صورة / تصميم إعلاني</option><option value="video">فيديو (MP4 / WebM)</option><option value="logo">شعار</option></select></Field>
          <Field label={ad.media_type === "video" ? "ملف الفيديو (حتى 50 ميغابايت)" : "ملف الصورة (JPG / PNG / WebP)"} hint={ad.media_url ? "✓ تم الرفع. اختر ملفاً آخر للاستبدال." : undefined}><input className={inputCls} type="file" accept={accept} disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickMain(f); e.target.value = ""; }} /></Field>
          <Field label="شعار الشركة (اختياري)"><input className={inputCls} type="file" accept="image/png,image/jpeg,image/webp" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickLogo(f); e.target.value = ""; }} /></Field>
          {ad.media_type === "video" ? <Field label="صورة مصغرة للفيديو (تُلتقط تلقائياً، يمكن استبدالها)"><input className={inputCls} type="file" accept="image/png,image/jpeg,image/webp" disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void pickPoster(f); e.target.value = ""; }} /></Field> : null}
          <Field label="رابط المعلن (موقع / صفحة تواصل / منتج)"><input className={inputCls} dir="ltr" value={ad.link_url} onChange={(e) => set("link_url", e.target.value)} /></Field>
          <Field label="نص الزر (CTA)"><input className={inputCls} maxLength={40} value={ad.cta_text ?? ""} onChange={(e) => set("cta_text", e.target.value)} /></Field>
          <Field label="رابط الزر (إن اختلف عن رابط المعلن)"><input className={inputCls} dir="ltr" value={ad.cta_url ?? ""} onChange={(e) => set("cta_url", e.target.value)} /></Field>
          <Field label="المقاس"><select className={inputCls} value={ad.format} onChange={(e) => set("format", e.target.value as Ad["format"])}><option value="wide">أفقي</option><option value="square">مربع</option><option value="tall">عمودي</option><option value="full">بصري كبير</option></select></Field>
          <Field label="طريقة العرض"><select className={inputCls} value={ad.layout} onChange={(e) => set("layout", e.target.value as Ad["layout"])}><option value="media">صورة / فيديو كامل</option><option value="media_cta">مع زر «اعرف المزيد»</option><option value="logo_info">شعار مع معلومات الشركة</option><option value="banner">إعلان أفقي (بانر)</option></select></Field>
          <Field label="ترتيب العرض (الأصغر أولاً)"><input className={inputCls} type="number" value={ad.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></Field>
          <Field label="الأولوية (الأعلى أولاً عند تساوي الترتيب)"><input className={inputCls} type="number" value={ad.priority} onChange={(e) => set("priority", Number(e.target.value))} /></Field>
          <Field label="مدة عرض الصورة في الشاشة (ثوانٍ، فارغ = الافتراضي)"><input className={inputCls} type="number" min={3} max={120} value={ad.duration_seconds ?? ""} onChange={(e) => set("duration_seconds", e.target.value ? Number(e.target.value) : null)} /></Field>
          <div />
          <Field label="يبدأ العرض"><input className={inputCls} type="datetime-local" value={toLocalInput(ad.starts_at)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} /></Field>
          <Field label="ينتهي العرض"><input className={inputCls} type="datetime-local" value={toLocalInput(ad.ends_at)} onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} /></Field>
          <fieldset className="md:col-span-2 flex flex-wrap gap-x-5 gap-y-2 text-[13px]"><legend className="mb-1 text-text-secondary">أماكن الظهور</legend>
            <label><input type="checkbox" checked={ad.show_in_tiles} onChange={(e) => set("show_in_tiles", e.target.checked)} /> المربعات المتنقلة</label>
            <label><input type="checkbox" checked={ad.show_in_screen} onChange={(e) => set("show_in_screen", e.target.checked)} /> الشاشة الواحدة</label>
            <label><input type="checkbox" checked={ad.show_in_footer} onChange={(e) => set("show_in_footer", e.target.checked)} /> الشريط السفلي</label>
          </fieldset>
        </div>
        <div className="grid content-start gap-3">
          <p className="text-[13px] font-medium text-text-secondary">معاينة البطاقة</p>
          {ad.media_url ? <div className="mx-auto w-full max-w-[320px]" style={{ aspectRatio: ad.format === "tall" ? "3/4" : ad.format === "square" ? "1/1" : "16/9" }}><AdCard ad={ad} flags={FLAGS} active label="إعلان" ctaFallback="اعرف المزيد" className="h-full w-full" /></div> : <div className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-border text-[13px] text-text-tertiary">ارفع مادة الإعلان لتظهر المعاينة</div>}
          <p className="text-[12px] text-text-tertiary">الحالة: {ad.media_status === "ready" ? "جاهز" : ad.media_status === "uploading" ? "قيد الرفع" : "غير صالح"}</p>
        </div>
      </div>
      {busy ? <p role="status" className="mt-3 text-[13px] text-text-secondary">{busy}</p> : null}
      {msg ? <div className="mt-3"><Msg kind={msg.k}>{msg.t}</Msg></div> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={btnCls} disabled={!!busy} onClick={() => save(true)}>حفظ ونشر</button>
        <button className={btn2Cls} disabled={!!busy} onClick={() => save(false)}>حفظ كمسودة (غير منشور)</button>
        <button className={btn2Cls} onClick={onCancel}>إلغاء</button>
      </div>
    </Card>
  );
}
