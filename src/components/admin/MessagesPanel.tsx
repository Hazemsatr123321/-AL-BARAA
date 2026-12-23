"use client";
import { useCallback, useEffect, useState } from "react";
import type { PanelProps } from "./AdminApp";
import { Card, dangerCls } from "./ui";

type M = { id: string; created_at: string; name: string; email: string; phone: string | null; subject: string; message: string; status: string };

/** Messages from the public contact form. Visible only to admins with the `messages` permission (RLS). */
export default function MessagesPanel({ sb }: PanelProps) {
  const [rows, setRows] = useState<M[]>([]);
  const load = useCallback(async () => { const { data } = await sb.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200); setRows((data as M[]) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  return (
    <Card title={`رسائل نموذج الاتصال (${rows.length})`}>
      {rows.map((r) => (
        <article key={r.id} className="border-t border-border py-3 text-[13px]">
          <div className="flex flex-wrap items-center justify-between gap-2"><b>{r.subject}</b><span className="text-text-tertiary" dir="ltr">{new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Asia/Baghdad" })}</span></div>
          <p className="text-text-secondary">{r.name} · <a className="underline" dir="ltr" href={`mailto:${r.email}`}>{r.email}</a>{r.phone ? <> · <span dir="ltr">{r.phone}</span></> : null}</p>
          <p className="mt-1 whitespace-pre-line">{r.message}</p>
          <div className="mt-2 flex gap-2">
            <select className="rounded border border-border bg-surface-card px-2 py-1" value={r.status} onChange={async (e) => { await sb.from("contact_messages").update({ status: e.target.value }).eq("id", r.id); void load(); }}>{["new", "read", "replied", "spam"].map((s) => <option key={s}>{s}</option>)}</select>
            <button className={dangerCls} onClick={async () => { if (confirm("حذف الرسالة؟")) { await sb.from("contact_messages").delete().eq("id", r.id); void load(); } }}>حذف</button>
          </div>
        </article>))}
      {!rows.length ? <p className="text-[13px] text-text-secondary">لا توجد رسائل.</p> : null}
    </Card>
  );
}
