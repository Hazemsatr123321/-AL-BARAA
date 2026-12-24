import type { IconName } from "./tool-icons/types";

// Single place to rename the product. (AL-BARAA is a fork of the MIT-licensed Nifkit project.)
// Everything deployment-specific comes from NEXT_PUBLIC_* variables so the domain, contact address and links can be
// changed in Netlify without touching code. See .env.example.
const env = (k: string, d = "") => (typeof process !== "undefined" && process.env[k]) || d;

const MAIL = env("NEXT_PUBLIC_CONTACT_EMAIL", "contact@albaraa.example");
const [mailUser, mailHost = "albaraa.example"] = MAIL.split("@");
const hostParts = mailHost.split(".");

export const SITE = {
  name: "البراء | AL-BARAA",
  /** Short Latin and Arabic names, for places where the combined name is too long. */
  nameAr: "البراء",
  nameEn: "AL-BARAA",
  url: env("NEXT_PUBLIC_SITE_URL", "https://albaraa2004.netlify.app").replace(/\/+$/, ""),
  /**
   * Contact address in pieces. It is never written into page HTML: links carry `data-mail` (see mailLink) and
   * MailHandler joins the address only when one is clicked, which keeps it away from address-harvesting bots.
   * Set NEXT_PUBLIC_CONTACT_EMAIL (user@domain.tld).
   */
  mail: [mailUser, hostParts.slice(0, -1).join("."), hostParts[hostParts.length - 1]] as const,
  /** Public source code of the upstream project (MIT). Every tool is `src/tools/<slug>.tsx` there. */
  repo: env("NEXT_PUBLIC_REPO_URL", "https://github.com/concaption/nifkit"),
  chromeExtension: "",
  /** Footer profile links. Add a row per account (icon = any brand logo in @/components/icons). */
  social: [] as { name: string; href: string; icon: IconName }[],
};

/** GitHub link to one tool's source file. */

