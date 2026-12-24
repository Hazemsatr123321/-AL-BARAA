"use client";
import { useEffect, useState } from "react";
import { ADSENSE_DEFAULTS, ADSENSE_SCRIPT_SRC, type AdSenseConfig } from "@/lib/ads-config";
import { remoteSettings } from "@/lib/remote-settings";

function merge(over: unknown): AdSenseConfig {
  if (!over || typeof over !== "object") return ADSENSE_DEFAULTS;
  const value = over as Partial<AdSenseConfig>;
  return {
    ...ADSENSE_DEFAULTS,
    ...value,
    units: { ...ADSENSE_DEFAULTS.units, ...value.units },
  };
}

/** Loads the single AdSense script after runtime settings explicitly enable it. */
export default function AdSenseScript() {
  const [cfg, setCfg] = useState(ADSENSE_DEFAULTS);

  useEffect(() => {
    let alive = true;
    remoteSettings().then((settings) => {
      if (alive) setCfg(merge(settings.ads));
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!cfg.enabled || !/^ca-pub-\d+$/.test(cfg.publisherId)) return;
    if (document.getElementById("albaraa-adsense")) return;
    const script = document.createElement("script");
    script.id = "albaraa-adsense";
    script.async = true;
    script.crossOrigin = "anonymous";
    script.src = ADSENSE_SCRIPT_SRC(cfg.publisherId);
    document.head.appendChild(script);
  }, [cfg.enabled, cfg.publisherId]);

  return null;
}
