"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseEnv, supabaseConfigured } from "@/lib/supabase-public";
import { btn2Cls, btnCls, Card, Field, inputCls, Msg } from "./ui";
import Dashboard from "./Dashboard";
import AdsAdmin from "./ads/AdsAdmin";
import NoticePanel from "./NoticePanel";
import SettingsPanel from "./SettingsPanel";
import ToolsPanel from "./ToolsPanel";
import PagesPanel from "./PagesPanel";
import TemplatesPanel from "./TemplatesPanel";
import MessagesPanel from "./MessagesPanel";
import AdminsPanel from "./AdminsPanel";
import AuditPanel from "./AuditPanel";

export type Me = { role: "owner" | "admin" | "editor"; permissions: string[]; email: string };
export type PanelProps = { sb: SupabaseClient; me: Me };

const TABS: { id: string; label: string; perm: string; C: (p: PanelProps) => React.ReactElement; ownerOnly?: boolean; adminOnly?: boolean }[] = [
  { id: "dash", label: "الإحصائيات", perm: "stats", C: Dashboard },
  { id: "ads", label: "الإعلانات", perm: "ads", C: AdsAdmin },
  { id: "notice", label: "شريط الإشعارات", perm: "notice", C: NoticePanel },
  { id: "tools", label: "الأدوات", perm: "tools", C: ToolsPanel },
  { id: "pages", label: "الصفحات", perm: "pages", C: PagesPanel },
  { id: "templates", label: "القوالب", perm: "templates", C: TemplatesPanel },
  { id: "messages", label: "الرسائل", perm: "messages", C: MessagesPanel },
  { id: "settings", label: "الإعدادات", perm: "settings", C: SettingsPanel },
  { id: "admins", label: "المديرون", perm: "", C: AdminsPanel, ownerOnly: true },
  { id: "audit", label: "سجل العمليات", perm: "", C: AuditPanel, adminOnly: true },
];

export default function AdminApp() {
  const sb = useMemo(() => {
    if (!supabaseConfigured()) return null;
    const { url, key } = supabaseEnv();
    return createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  }, []);
  const [me, setMe] = useState<Me | null>(null);
  const [state, setState] = useState<"loading" | "out" | "denied" | "in">("loading");
  const [tab, setTab] = useState("dash");

  const load = useCallback(async () => {
    if (!sb) return;
    const { data: s } = await sb.auth.getSession();
    const user = s.session?.user;
    if (!user) return setState("out");
    const { data } = await sb.from("admin_users").select("role,permissions").eq("user_id", user.id).maybeSingle();
    if (!data) return setState("denied");
    setMe({ role: data.role, permissions: data.permissions ?? [], email: user.email ?? "" });
    setState("in");
  }, [sb]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const h = document.documentElement; const old = h.dir; h.dir = "rtl"; return () => { h.dir = old; }; }, []);

  if (!sb) return <Shell><Msg kind="err">Supabase غير مهيأ: عيّن NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ثم أعد البناء (راجع docs/SUPABASE.md).</Msg></Shell>;
  if (state === "loading") return <Shell><p className="text-text-secondary">…</p></Shell>;
  if (state === "out") return <Shell><Login sb={sb} onDone={load} /></Shell>;
  if (state === "denied" || !me) return <Shell><Msg kind="err">هذا الحساب ليس مديراً. اطلب من المدير الرئيسي إضافتك.</Msg><button className={`${btn2Cls} mt-3`} onClick={async () => { await sb.auth.signOut(); setState("out"); }}>تسجيل الخروج</button></Shell>;

  const can = (t: (typeof TABS)[number]) => (t.ownerOnly ? me.role === "owner" : t.adminOnly ? me.role !== "editor" : me.role !== "editor" || me.permissions.includes(t.perm));
  const tabs = TABS.filter(can);
  const cur = tabs.find((t) => t.id === tab) ?? tabs[0];
  return (
    <Shell wide>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[22px] font-semibold text-text-primary">لوحة تحكم البراء</h1>
        <div className="flex items-center gap-2 text-[13px] text-text-secondary">
          <span dir="ltr">{me.email}</span>
          <span className="rounded-full border border-border px-2 py-0.5">{me.role}</span>
          <ChangePassword sb={sb} />
          <button className={btn2Cls} onClick={async () => { await sb.auth.signOut(); setMe(null); setState("out"); }}>خروج</button>
        </div>
      </header>
      <nav className="mb-4 flex flex-wrap gap-1.5" aria-label="أقسام اللوحة">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-current={cur?.id === t.id} className={`rounded-lg px-3 py-1.5 text-[13px] font-medium ${cur?.id === t.id ? "bg-brand-primary text-white" : "border border-border bg-surface-card text-text-primary hover:border-border-hover"}`}>{t.label}</button>
        ))}
      </nav>
      {cur ? <cur.C sb={sb} me={me} key={cur.id} /> : null}
    </Shell>
  );
}

function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return <main dir="rtl" lang="ar" className={`mx-auto w-full ${wide ? "max-w-6xl" : "max-w-md"} px-4 py-8`}>{children}</main>;
}

function Login({ sb, onDone }: { sb: SupabaseClient; onDone: () => void }) {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Card title="تسجيل دخول الإدارة">
      <form className="grid gap-3" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(""); const { error } = await sb.auth.signInWithPassword({ email, password: pw }); setBusy(false); if (error) setErr("بيانات الدخول غير صحيحة."); else onDone(); }}>
        <Field label="البريد الإلكتروني"><input className={inputCls} dir="ltr" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
        <Field label="كلمة المرور"><input className={inputCls} dir="ltr" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></Field>
        {err ? <Msg kind="err">{err}</Msg> : null}
        <button className={btnCls} disabled={busy}>{busy ? "…" : "دخول"}</button>
      </form>
    </Card>
  );
}

function ChangePassword({ sb }: { sb: SupabaseClient }) {
  return (
    <button className={btn2Cls} onClick={async () => {
      const pw = window.prompt("كلمة المرور الجديدة (12 حرفاً على الأقل):") ?? "";
      if (!pw) return;
      if (pw.length < 12) return window.alert("قصيرة جداً: 12 حرفاً على الأقل.");
      const { error } = await sb.auth.updateUser({ password: pw });
      window.alert(error ? `تعذّر التغيير: ${error.message}` : "تم تغيير كلمة المرور.");
    }}>تغيير كلمة المرور</button>
  );
}
