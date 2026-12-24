import { LOCALE_CODES, type Locale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { seo } from "@/lib/seo";
import { sponsorUi } from "@/lib/sponsors";
import SponsorGrid from "@/components/SponsorGrid";
import { AdsStage } from "@/components/ads/signage/AdsStage";
import { stageLabels } from "@/lib/ad-labels";

type P = { params: Promise<{ locale: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  return seo(locale as Locale, "sponsor/", m.ui.sponsorsTitle, m.ui.sponsorsIntro);
}

export default async function SponsorPage({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  const ui = m.ui as unknown as Record<string, string>;
  return (
    <div className="space-y-6">
      <header className="app-page-heading">
        <p className="app-eyebrow">{m.ui.sponsorsTitle}</p>
        <h1>{m.ui.sponsorsTitle}</h1>
        <p>{m.ui.sponsorsIntro}</p>
      </header>
      <AdsStage labels={stageLabels(ui)} />
      <section className="app-section" aria-labelledby="active-sponsors">
        <div className="app-section-heading">
          <h2 id="active-sponsors">{m.ui.sponsorsTitle}</h2>
        </div>
        <SponsorGrid ui={sponsorUi(ui)} placement="sponsor-page" />
      </section>
    </div>
  );
}
