import { LOCALE_CODES, type Locale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { seo } from "@/lib/seo";
import InfoPage, { type Section } from "@/components/InfoPage";

type P = { params: Promise<{ locale: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  return seo(locale as Locale, "terms/", m.sitePages.termsTitle, (m.ui as unknown as Record<string, string>).termsDesc);
}

export default async function Page({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  return <InfoPage locale={locale as Locale} slug="terms" title={m.sitePages.termsTitle} desc={(m.ui as unknown as Record<string, string>).termsDesc} sections={m.sitePages.terms as Section[]} />;
}
