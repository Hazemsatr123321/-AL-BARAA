"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { clearRemoteSettings } from "@/lib/remote-settings";
import { activeSponsors, SPONSORS } from "@/lib/sponsors";
import { btn2Cls, btnCls, Card, Msg } from "../ui";

export default function SponsorsTab({ sb }: { sb: SupabaseClient }) {
  const [ids, setIds] = useState(SPONSORS.map((sponsor) => sponsor.id));
  const [loaded, setLoaded] = useState(false);
  const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);

  useEffect(() => {
    let alive = true;
    sb.from("site_settings").select("value").eq("key", "sponsors").maybeSingle().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMsg({ k: "err", t: error.message });
      else if (data && Array.isArray(data.value) && data.value.every((id: unknown) => typeof id === "string")) setIds(data.value);
      setLoaded(true);
    });
    return () => { alive = false; };
  }, [sb]);

  async function save(next: string[]) {
    const { error } = await sb.from("site_settings").upsert({ key: "sponsors", value: next, is_public: true, updated_at: new Date().toISOString() });
    if (error) return setMsg({ k: "err", t: error.message });
    setIds(next);
    clearRemoteSettings();
    setMsg({ k: "ok", t: "تم حفظ الرعاة. قد يحتاج الزوار إلى تحديث الصفحة." });
  }

  if (!loaded) return <p className="text-text-secondary">…</p>;
  const enabled = activeSponsors(ids);
  const removed = SPONSORS.filter((sponsor) => !enabled.some((item) => item.id === sponsor.id));

  return (
    <div className="grid gap-4">
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      <Card title={`الرعاة الظاهرون (${enabled.length})`}>
        {enabled.length ? enabled.map((sponsor) => (
          <article key={sponsor.id} className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-t-0">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-text-primary">{sponsor.name}</p>
              <p className="truncate text-[12px] text-text-secondary" dir="ltr">{sponsor.url}</p>
            </div>
            <button className={btn2Cls} onClick={() => void save(ids.filter((id) => id !== sponsor.id))}>حذف من المنصة</button>
          </article>
        )) : <p className="text-[13px] text-text-secondary">لا يوجد رعاة ظاهرون حالياً.</p>}
      </Card>
      {removed.length ? (
        <Card title="الرعاة المحذوفون">
          {removed.map((sponsor) => (
            <article key={sponsor.id} className="flex flex-wrap items-center gap-3 border-t border-border py-3 first:border-t-0">
              <p className="min-w-0 flex-1 font-semibold text-text-primary">{sponsor.name}</p>
              <button className={btn2Cls} onClick={() => void save([...ids, sponsor.id])}>استعادة</button>
            </article>
          ))}
        </Card>
      ) : null}
      <div><button className={btnCls} onClick={() => void save(SPONSORS.map((sponsor) => sponsor.id))}>استعادة الإعدادات الافتراضية</button></div>
    </div>
  );
}
