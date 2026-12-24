"use client";
import { useEffect, useState } from "react";
import { ADSENSE_DEFAULTS } from "@/lib/ads-config";
import { clearRemoteSettings } from "@/lib/remote-settings";
import type { PanelProps } from "./AdminApp";
import { btnCls, Card, Field, inputCls, Msg } from "./ui";

type AdsCfg = { enabled: boolean; autoAds: boolean; manualAds: boolean; onToolPages: boolean; publisherId: string; units: Record<string, { name: string; slot: string; enabled: boolean }> };
const base: AdsCfg = { enabled: ADSENSE_DEFAULTS.enabled, autoAds: ADSENSE_DEFAULTS.autoAds, manualAds: ADSENSE_DEFAULTS.manualAds, onToolPages: false, publisherId: ADSENSE_DEFAULTS.publisherId, units: { ...ADSENSE_DEFAULTS.units } };

/**
 * Google AdSense runtime settings (site_settings key `ads`) + a raw editor for any other key.
 * The admin can enable the runtime configuration without rebuilding the site.
 */
export default function SettingsPanel({ sb }: PanelProps) {
  const [ads, setAds] = useState<AdsCfg>(base); const [msg, setMsg] = useState<{ k: "ok" | "err"; t: string } | null>(null);
  const [key, setKey] = useState(""); const [json, setJson] = useState("{}"); const [keys, setKeys] = useState<string[]>([]);
  const refreshKeys = () => sb.from("site_settings").select("key").order("key").then(({ data }) => setKeys((data ?? []).map((r: { key: string }) => r.key)));
  useEffect(() => { sb.from("site_settings").select("value").eq("key", "ads").maybeSingle().then(({ data }) => data && setAds((a) => ({ ...a, ...(data.value as Partial<AdsCfg>), units: { ...a.units, ...((data.value as AdsCfg).units ?? {}) } }))); void refreshKeys(); }, [sb]); // eslint-disable-line react-hooks/exhaustive-deps
  const unit = (id: string, f: "slot" | "name" | "enabled", v: string | boolean) => setAds((a) => ({ ...a, units: { ...a.units, [id]: { ...a.units[id], [f]: v } } }));
  async function saveKey(k: string, value: unknown, isPublic = true) {
    const { error } = await sb.from("site_settings").upsert({ key: k, value, is_public: isPublic, updated_at: new Date().toISOString() });
    if (!error) clearRemoteSettings();
    setMsg(error ? { k: "err", t: error.message } : { k: "ok", t: "تم الحفظ." }); void refreshKeys();
  }
  return (
    <div className="grid gap-4">
      {msg ? <Msg kind={msg.k}>{msg.t}</Msg> : null}
      <Card title="إعدادات Google AdSense">
        <p className="mb-3 text-[13px] text-text-secondary">تُطبّق هذه الإعدادات مباشرة من لوحة التحكم. فعّل Google AdSense فقط بعد اعتماد الموقع وإعداد حسابك.</p>
        <div className="grid max-w-3xl gap-3">
          <Field label="معرّف الناشر (Publisher ID)"><input className={inputCls} dir="ltr" value={ads.publisherId} onChange={(e) => setAds({ ...ads, publisherId: e.target.value })} /></Field>
          <label className="flex items-center gap-2 text-[14px] font-medium"><input type="checkbox" checked={ads.enabled} onChange={(e) => setAds({ ...ads, enabled: e.target.checked })} /> تفعيل تحميل Google AdSense على المنصة</label>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={ads.manualAds} onChange={(e) => setAds({ ...ads, manualAds: e.target.checked })} /> تفعيل الإعلانات اليدوية (الوحدات أدناه)</label>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={ads.autoAds} onChange={(e) => setAds({ ...ads, autoAds: e.target.checked })} /> Auto Ads (يتطلب تفعيلها أيضاً من لوحة AdSense)</label>
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={ads.onToolPages} onChange={(e) => setAds({ ...ads, onToolPages: e.target.checked })} /> السماح بالإعلانات في صفحات الأدوات (غير مفضّل: قرب أزرار رفع وتنزيل الملفات)</label>
          <div className="overflow-x-auto"><table className="w-full text-[13px]"><thead><tr><th className="p-1 text-start">الموضع</th><th className="p-1 text-start">اسم الوحدة</th><th className="p-1 text-start">Ad Slot ID (أرقام)</th><th className="p-1 text-start">مفعّل</th></tr></thead>
            <tbody>{Object.entries(ads.units).map(([id, u]) => (
              <tr key={id} className="border-t border-border"><td className="p-1" dir="ltr">{id}</td>
                <td className="p-1"><input className={inputCls} dir="ltr" value={u.name} onChange={(e) => unit(id, "name", e.target.value)} /></td>
                <td className="p-1"><input className={inputCls} dir="ltr" inputMode="numeric" value={u.slot} onChange={(e) => unit(id, "slot", e.target.value.replace(/\D/g, ""))} /></td>
                <td className="p-1"><input type="checkbox" checked={u.enabled} onChange={(e) => unit(id, "enabled", e.target.checked)} /></td></tr>))}</tbody></table></div>
          <p className="text-[12px] text-text-tertiary">الوحدة التي لا تحمل رقم Slot لا تُعرض. الموضع المفعّل حالياً في الموقع: home_top فقط؛ بقية المواضع مجهّزة للإضافة لاحقاً.</p>
          <div><button className={btnCls} onClick={() => saveKey("ads", ads)}>حفظ إعدادات الإعلانات</button></div>
        </div>
      </Card>
      <Card title="مفاتيح إعدادات أخرى (متقدم)">
        <p className="mb-2 text-[13px] text-text-secondary">تُخزَّن هنا قيم JSON بمفتاح اسمي. لا يقرأ الموقع حالياً إلا المفتاحين ads و notice؛ المفاتيح الأخرى محفوظة للتوسّع.</p>
        <div className="grid max-w-3xl gap-2">
          <div className="flex flex-wrap gap-1">{keys.map((k) => <button key={k} className="rounded-full border border-border px-2 py-0.5 text-[12px]" dir="ltr" onClick={async () => { const { data } = await sb.from("site_settings").select("value").eq("key", k).maybeSingle(); setKey(k); setJson(JSON.stringify(data?.value ?? {}, null, 2)); }}>{k}</button>)}</div>
          <input className={inputCls} dir="ltr" placeholder="key" value={key} onChange={(e) => setKey(e.target.value)} />
          <textarea className={`${inputCls} font-mono`} dir="ltr" rows={6} value={json} onChange={(e) => setJson(e.target.value)} />
          <div><button className={btnCls} onClick={() => { try { if (!/^[a-z0-9_.-]{1,60}$/.test(key)) throw new Error("مفتاح غير صالح"); void saveKey(key, JSON.parse(json)); } catch (e) { setMsg({ k: "err", t: String((e as Error).message) }); } }}>حفظ</button></div>
        </div>
      </Card>
    </div>
  );
}
