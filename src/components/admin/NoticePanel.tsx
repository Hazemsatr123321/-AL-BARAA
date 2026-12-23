"use client";
import { useEffect, useState } from "react";
import type { PanelProps } from "./AdminApp";
import { btnCls, Card, Field, fromLocalInput, inputCls, Msg, toLocalInput } from "./ui";

type Notice = { active: boolean; text: string; link: string; color: string; urgent: boolean; starts_at: string | null; ends_at: string | null; id: string };
const init: Notice = { active: false, text: "", link: "", color: "info", urgent: false, starts_at: null, ends_at: null, id: "" };

export default function NoticePanel({ sb }: PanelProps) {
  const [n, setN] = useState<Notice>(init); const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  useEffect(() => { sb.from("site_settings").select("value").eq("key", "notice").maybeSingle().then(({ data }) => data && setN({ ...init, ...(data.value as Notice) })); }, [sb]);
  const set = <K extends keyof Notice>(k: K, v: Notice[K]) => setN((x) => ({ ...x, [k]: v }));
  async function save(next: Notice) {
    if (next.link && !/^(https?:\/\/|\/)/i.test(next.link)) return setMsg({ k: "err", t: "الرابط يجب أن يبدأ بـ https:// أو /" });
    const { error } = await sb.from("site_settings").upsert({ key: "notice", value: { ...next, id: crypto.randomUUID() }, is_public: true, updated_at: new Date().toISOString() });
    setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "تم الحفظ. يظهر التغيير للزوار خلال 5 دقائق كحد أقصى (مدة التخزين المؤقت)." }); if (!error) setN(next);
  }
  return (
    <Card title="شريط الإشعارات أعلى الموقع">
      <div className="grid max-w-2xl gap-3">
        {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
        <Field label="نص الإشعار"><textarea className={inputCls} rows={2} maxLength={300} value={n.text} onChange={(e) => set("text", e.target.value)} /></Field>
        <Field label="رابط (اختياري)"><input className={inputCls} dir="ltr" value={n.link} onChange={(e) => set("link", e.target.value)} /></Field>
        <Field label="اللون"><select className={inputCls} value={n.color} onChange={(e) => set("color", e.target.value)}><option value="info">أزرق (معلومة)</option><option value="success">أخضر</option><option value="warning">برتقالي (تنبيه)</option><option value="danger">أحمر (عاجل)</option></select></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="يبدأ الظهور"><input className={inputCls} type="datetime-local" value={toLocalInput(n.starts_at)} onChange={(e) => set("starts_at", fromLocalInput(e.target.value))} /></Field>
          <Field label="ينتهي الظهور"><input className={inputCls} type="datetime-local" value={toLocalInput(n.ends_at)} onChange={(e) => set("ends_at", fromLocalInput(e.target.value))} /></Field>
        </div>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={n.urgent} onChange={(e) => set("urgent", e.target.checked)} /> تنبيه عاجل (لا يمكن للزائر إغلاقه)</label>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={n.active} onChange={(e) => set("active", e.target.checked)} /> إظهار الشريط</label>
        <div className="flex gap-2"><button className={btnCls} onClick={() => save(n)}>حفظ</button><button className="rounded-lg border border-border px-3 py-2 text-[13px]" onClick={() => save({ ...n, active: false })}>إيقاف فوراً</button></div>
      </div>
    </Card>
  );
}
