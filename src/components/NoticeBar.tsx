"use client";
import { useEffect, useState } from "react";
import { remoteSettings } from "@/lib/remote-settings";

type Notice = { active?: boolean; text?: string; link?: string; color?: "info" | "success" | "warning" | "danger"; urgent?: boolean; starts_at?: string | null; ends_at?: string | null; id?: string };
const COLORS: Record<string, string> = { info: "bg-[#1d4ed8] text-white", success: "bg-[#15803d] text-white", warning: "bg-[#b45309] text-white", danger: "bg-[#b91c1c] text-white" };

/** Site-wide announcement bar, controlled from /admin (site_settings key `notice`). Urgent notices cannot be dismissed. */
export default function NoticeBar() {
  const [n, setN] = useState<Notice | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let alive = true;
    remoteSettings().then((s) => {
      const v = s.notice as Notice | undefined;
      if (!alive || !v?.active || !v.text) return;
      const now = Date.now();
      if (v.starts_at && Date.parse(v.starts_at) > now) return;
      if (v.ends_at && Date.parse(v.ends_at) < now) return;
      try { if (!v.urgent && sessionStorage.getItem("albaraa:notice") === (v.id ?? v.text)) return; } catch {}
      setN(v);
    });
    return () => { alive = false; };
  }, []);
  if (!n || hidden) return null;
  const safeLink = n.link && /^(https?:\/\/|\/)/i.test(n.link) ? n.link : "";
  const close = () => { setHidden(true); try { sessionStorage.setItem("albaraa:notice", n.id ?? n.text ?? ""); } catch {} };
  return (
    <div role={n.urgent ? "alert" : "status"} className={`zen-hide flex items-center justify-center gap-3 px-4 py-2 text-center text-[13px] font-medium ${COLORS[n.color ?? "info"] ?? COLORS.info}`}>
      {safeLink ? <a href={safeLink} className="underline-offset-2 hover:underline">{n.text}</a> : <span>{n.text}</span>}
      {!n.urgent ? <button type="button" onClick={close} aria-label="×" className="rounded px-1.5 text-base leading-none opacity-80 hover:opacity-100">×</button> : null}
    </div>
  );
}
