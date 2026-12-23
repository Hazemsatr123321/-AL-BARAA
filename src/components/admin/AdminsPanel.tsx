"use client";
import { useCallback, useEffect, useState } from "react";
import type { PanelProps } from "./AdminApp";
import { btnCls, Card, dangerCls, Field, inputCls, Msg } from "./ui";

type A = { user_id: string; email: string; role: string; permissions: string[] };
const PERMS = ["stats", "ads", "notice", "tools", "pages", "templates", "settings", "messages"];

/** Owner only (enforced in SQL). The person must first be created in Supabase Dashboard > Authentication > Users. */
export default function AdminsPanel({ sb }: PanelProps) {
  const [rows, setRows] = useState<A[]>([]); const [email, setEmail] = useState(""); const [role, setRole] = useState("editor"); const [perms, setPerms] = useState<string[]>([]); const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const load = useCallback(async () => { const { data } = await sb.rpc("list_admins"); setRows((data as A[]) ?? []); }, [sb]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div className="grid gap-4">
      <Card title="إضافة مدير أو محرّر">
        <div className="grid max-w-xl gap-3">
          <Field label="البريد (يجب أن يكون المستخدم موجوداً في Supabase Auth)"><input className={inputCls} dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="الدور"><select className={inputCls} value={role} onChange={(e) => setRole(e.target.value)}><option value="admin">مدير (كل الصلاحيات عدا إدارة المديرين)</option><option value="editor">محرّر (صلاحيات محددة)</option></select></Field>
          {role === "editor" ? <div className="flex flex-wrap gap-3 text-[13px]">{PERMS.map((p) => <label key={p}><input type="checkbox" checked={perms.includes(p)} onChange={(e) => setPerms((x) => (e.target.checked ? [...x, p] : x.filter((y) => y !== p)))} /> {p}</label>)}</div> : null}
          {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
          <div><button className={btnCls} onClick={async () => { const { error } = await sb.rpc("add_admin", { p_email: email, p_role: role, p_perms: role === "editor" ? perms : [] }); setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "تمت الإضافة." }); if (!error) { setEmail(""); void load(); } }}>إضافة / تحديث</button></div>
        </div>
      </Card>
      <Card title="المديرون">{rows.map((r) => <div key={r.user_id} className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2 text-[13px]"><span dir="ltr">{r.email}</span><span>{r.role} {r.permissions?.length ? `(${r.permissions.join(", ")})` : ""}</span>{r.role !== "owner" ? <button className={dangerCls} onClick={async () => { if (confirm("إزالة صلاحيات هذا المدير؟")) { await sb.rpc("remove_admin", { p_user: r.user_id }); void load(); } }}>إزالة</button> : <span />}</div>)}</Card>
    </div>
  );
}
