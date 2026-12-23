"use client";
import { useEffect, useState } from "react";
import { LOCALES } from "@/lib/i18n";
import type { PanelProps } from "./AdminApp";
import { btnCls, Card, Field, inputCls, Msg } from "./ui";

const SLUGS = [["about", "من نحن"], ["contact", "اتصل بنا"], ["privacy", "سياسة الخصوصية"], ["terms", "شروط الاستخدام"]] as const;

/** Edit the text of the four site pages without touching source files. Saved rows override the built-in text (see CmsBody). */
export default function PagesPanel({ sb }: PanelProps) {
  const [slug, setSlug] = useState<string>("about"); const [locale, setLocale] = useState("ar");
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [published, setPublished] = useState(true); const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  useEffect(() => { setMsg(null); sb.from("site_pages").select("title,body,published").eq("slug", slug).eq("locale", locale).maybeSingle().then(({ data }) => { setTitle(data?.title ?? ""); setBody(data?.body ?? ""); setPublished(data?.published ?? true); }); }, [sb, slug, locale]);
  return (
    <Card title="تعديل الصفحات">
      <div className="grid max-w-3xl gap-3">
        <div className="flex flex-wrap gap-2">
          <select className={`${inputCls} max-w-[200px]`} value={slug} onChange={(e) => setSlug(e.target.value)}>{SLUGS.map(([s, l]) => <option key={s} value={s}>{l}</option>)}</select>
          <select className={`${inputCls} max-w-[200px]`} value={locale} onChange={(e) => setLocale(e.target.value)}>{LOCALES.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select>
        </div>
        <p className="text-[12px] text-text-tertiary">إذا تُرك النص فارغاً يُعرض النص المدمج في الموقع. للتنسيق: سطر يبدأ بـ ‎## عنوان فرعي، وفقرات مفصولة بسطر فارغ. لا يُسمح بـ HTML.</p>
        <Field label="العنوان"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} /></Field>
        <Field label="المحتوى"><textarea className={inputCls} rows={16} value={body} onChange={(e) => setBody(e.target.value)} maxLength={60000} /></Field>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> منشور</label>
        {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
        <div className="flex gap-2">
          <button className={btnCls} onClick={async () => { const { error } = await sb.from("site_pages").upsert({ slug, locale, title: title || null, body: body || null, published, updated_at: new Date().toISOString() }); setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "تم الحفظ." }); }}>حفظ</button>
          <button className="rounded-lg border border-border px-3 py-2 text-[13px]" onClick={async () => { const { error } = await sb.from("site_pages").delete().eq("slug", slug).eq("locale", locale); if (!error) { setTitle(""); setBody(""); } setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "أُعيد النص الافتراضي." }); }}>العودة للنص الافتراضي</button>
        </div>
      </div>
    </Card>
  );
}
