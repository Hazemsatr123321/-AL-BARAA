// Sponsor placements. Active sponsors are filtered through the runtime settings.
import type { Category } from "@/lib/tools";

export type Sponsor = { id: string; name: string; url: string; logo: string; categories: Category[] };
export type SponsorUi = { sponsored: string; tagline: Record<string, string> };

export const SPONSORS: Sponsor[] = [
  { id: "foxreach", name: "FoxReach", url: "https://foxreach.io/", logo: "/sponsors/foxreach.svg", categories: ["social", "business", "text", "media"] },
  { id: "buildberg", name: "Buildberg", url: "https://buildberg.co/", logo: "/sponsors/buildberg.svg", categories: ["developer", "data", "files", "utilities", "pdf", "security"] },
];

export function activeSponsors(value: unknown, sponsors: Sponsor[] = SPONSORS): Sponsor[] {
  if (!Array.isArray(value) || !value.every((id): id is string => typeof id === "string")) return sponsors;
  const active = new Set(value);
  return sponsors.filter((sponsor) => active.has(sponsor.id));
}

export type Placement = "home" | "category" | "tool" | "sponsor-page";

/** Sponsor link with UTM tags so sponsors can see what AL-BARAA sends them. */
export function sponsorHref(s: Sponsor, placement: Placement, detail?: string) {
  const u = new URL(s.url);
  u.searchParams.set("utm_source", "nifkit");
  u.searchParams.set("utm_medium", "sponsor");
  u.searchParams.set("utm_campaign", placement);
  if (detail) u.searchParams.set("utm_content", detail);
  return u.toString();
}

export function sponsorUi(ui: Record<string, string>): SponsorUi {
  return {
    sponsored: ui.sponsored,
    tagline: { foxreach: ui.sponsor_foxreach, buildberg: ui.sponsor_buildberg },
  };
}

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** The sponsor for a tool page: the one whose categories match, otherwise alternating by slug. */
export function sponsorForTool(slug: string, category: Category): Sponsor {
  const h = hash(slug);
  return SPONSORS.find((s) => s.categories.includes(category)) ?? SPONSORS[h % SPONSORS.length];
}

export function sponsorForCategory(category: Category): Sponsor {
  return SPONSORS.find((s) => s.categories.includes(category)) ?? SPONSORS[0];
}
