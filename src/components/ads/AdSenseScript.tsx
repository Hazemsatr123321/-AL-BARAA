import { ADSENSE_DEFAULTS, ADSENSE_SCRIPT_SRC } from "@/lib/ads-config";

/**
 * The ONE place the Google AdSense script is loaded (rendered once, in the locale layout's <head>).
 * Nothing is rendered while NEXT_PUBLIC_ADSENSE_ENABLED is not "true", so a site that is not yet published or approved
 * loads no Google code at all. Ad units (AdUnit.tsx) never add this script themselves.
 */
export default function AdSenseScript() {
  if (!ADSENSE_DEFAULTS.enabled || !ADSENSE_DEFAULTS.publisherId) return null;
  return <script async src={ADSENSE_SCRIPT_SRC(ADSENSE_DEFAULTS.publisherId)} crossOrigin="anonymous" />;
}
