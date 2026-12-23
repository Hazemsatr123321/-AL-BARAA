"use client";
import { useCallback, useEffect, useState } from "react";
import type { PanelProps } from "./AdminApp";
import { btn2Cls, btnCls, Card, dangerCls, Field, inputCls, Msg } from "./ui";

type T = { id?: string; category: string; title: string; description: string; body: string; image_url: string; featured: boolean; active: boolean; sort_order: number };
const blank: T = { category: "official-letters", title: "", description: "", body: "", image_url: "", featured: false, active: true, sort_order: 0 };

/** Template catalogue (table `office_templates`). The management side is complete; the public template picker that reads this table is part of the next phase. */
export default function TemplatesPanel({ sb }: PanelProps) {
  const [rows, setRows] = useState<T[]>([]); const [ed, setEd] = useState<T | null>(null); const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const load = useCallback(async () => { const { data } = await sb.from("office_templates").select("*").order("category").order("sort_order"); setRows((data as T[]) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  const set = <K extends keyof T>(k: K, v: T[K]) => setEd((e) => (e ? { ...e, [k]: v } : e));
  async function save() {
    if (!ed) return; const { id, ...rest } = ed; const p = { ...rest, image_url: rest.image_url || null, updated_at: new Date().toISOString() };
    const { error } = id ? await sb.from("office_templates").update(p).eq("id", id) : await sb.from("office_templates").insert(p);
    if (error) return setMsg({ k: "err", t: error.message }); setEd(null); setMsg({ k: "ok", t: "تم الحفظ." }); void load();
  }
  return (
    <div className="grid gap-4">
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      {ed ? <Card title={ed.id ? "تعديل قالب" : "قالب جديد"}><div className="grid gap-3 md:grid-cols-2">
        <Field label="التصنيف"><input className={inputCls} dir="ltr" value={ed.category} onChange={(e) => set("category", e.target.value)} /></Field>
        <Field label="العنوان"><input className={inputCls} value={ed.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <Field label="الوصف"><input className={inputCls} value={ed.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="رابط صورة/شعار (اختياري)"><input className={inputCls} dir="ltr" value={ed.image_url} onChange={(e) => set("image_url", e.target.value)} /></Field>
        <div className="md:col-span-2"><Field label="نص القالب (استخدم {{اسم_الحقل}} للحقول القابلة للتعبئة)"><textarea className={inputCls} rows={10} value={ed.body} onChange={(e) => set("body", e.target.value)} /></Field></div>
        <Field label="الترتيب"><input className={inputCls} type="number" value={ed.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} /></Field>
        <div className="flex gap-4 pt-6 text-[13px]"><label><input type="checkbox" checked={ed.featured} onChange={(e) => set("featured", e.target.checked)} /> مميّز</label><label><input type="checkbox" checked={ed.active} onChange={(e) => set("active", e.target.checked)} /> مفعّل</label></div>
      </div><div className="mt-3 flex gap-2"><button className={btnCls} onClick={save}>حفظ</button><button className={btn2Cls} onClick={() => setEd(null)}>إلغاء</button></div></Card>
      : <button className={btnCls} onClick={() => setEd({ ...blank })}>+ قالب جديد</button>}
      <Card title={`القوالب (${rows.length})`}>{rows.map((r) => <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-[13px]"><span><b>{r.title}</b> <span className="text-text-tertiary" dir="ltr">{r.category}</span> {r.featured ? "★" : ""} {r.active ? "" : "(معطّل)"}</span><span className="flex gap-2"><button className={btn2Cls} onClick={() => setEd({ ...r, description: r.description ?? "", body: r.body ?? "", image_url: r.image_url ?? "" })}>تعديل</button><button className={dangerCls} onClick={async () => { if (confirm("حذف القالب؟")) { await sb.from("office_templates").delete().eq("id", r.id!); void load(); } }}>حذف</button></span></div>)}{!rows.length ? <p className="text-[13px] text-text-secondary">لا توجد قوالب بعد.</p> : null}</Card>
    </div>
  );
}
