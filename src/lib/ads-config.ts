// Central ad settings. Everything here can be changed WITHOUT editing components:
//  - build-time defaults come from NEXT_PUBLIC_* variables (see .env.example);
//  - at run time the admin panel can override them (table `site_settings`, key `ads`), see lib/remote-settings.ts.
// AdSense is OFF until NEXT_PUBLIC_ADSENSE_ENABLED=true, so nothing loads before the site is published and approved.
const env = (k: string, d = "") => process.env[k] || d;

export type AdPlacement = "home_top" | "home_middle" | "category_top" | "tool_bottom";

export const ADSENSE_VERIFICATION_ID = "ca-pub-7246014642137885";

export type AdSenseConfig = {
  /** Master switch. false = no AdSense script and no ad units anywhere. */
  enabled: boolean;
  publisherId: string;
  /** Let Google place ads automatically (also needs Auto ads turned on in the AdSense console). */
  autoAds: boolean;
  /** Show the manual ad units below. */
  manualAds: boolean;
  /** Ad units by placement. `enabled:false` hides one placement only. */
  units: Record<AdPlacement, { name: string; slot: string; enabled: boolean }>;
  /** Show ad units on tool pages (the ones that handle the user's files). Off by default: see docs. */
  onToolPages: boolean;
};

export const ADSENSE_DEFAULTS: AdSenseConfig = {
  enabled: env("NEXT_PUBLIC_ADSENSE_ENABLED") === "true",
  publisherId: env("NEXT_PUBLIC_ADSENSE_CLIENT", ADSENSE_VERIFICATION_ID),
  autoAds: env("NEXT_PUBLIC_ADSENSE_AUTO_ADS") === "true",
  manualAds: env("NEXT_PUBLIC_ADSENSE_MANUAL_ADS", "true") !== "false",
  onToolPages: false,
  units: {
    home_top: { name: "Albaraa_Home_Top", slot: env("NEXT_PUBLIC_ADSENSE_SLOT_HOME_TOP", "2122764591"), enabled: true },
    // Placeholders for future units: they stay hidden until a real slot id is entered (here or in the admin panel).
    home_middle: { name: "", slot: env("NEXT_PUBLIC_ADSENSE_SLOT_HOME_MIDDLE"), enabled: true },
    category_top: { name: "", slot: env("NEXT_PUBLIC_ADSENSE_SLOT_CATEGORY_TOP"), enabled: true },
    tool_bottom: { name: "", slot: env("NEXT_PUBLIC_ADSENSE_SLOT_TOOL_BOTTOM"), enabled: true },
  },
};

export const ADSENSE_SCRIPT_SRC = (client: string) => `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
