import Link from "next/link";
import "./cinema/cinema.css";
import { isLocale, type Locale } from "@/lib/i18n";
import { getMessages, toolMsg } from "@/lib/messages";
import { jsonLd, orgNode, seo, websiteNode } from "@/lib/seo";
import { CATEGORIES, TOOLS, toolsIn } from "@/lib/tools";
import { SITE } from "@/lib/site";
import ToolIcon from "@/components/ToolIcon";
import { sponsorUi } from "@/lib/sponsors";
import SponsorGrid from "@/components/SponsorGrid";
import HeroSearch from "@/components/home/HeroSearch";
import AdUnit from "@/components/ads/AdUnit";
import { AdsStage } from "@/components/ads/signage/AdsStage";
import { stageLabels } from "@/lib/ad-labels";

type P = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  const meta = seo(locale as Locale, "", `${SITE.name} - ${m.ui.tagline}`, m.ui.heroSub.replace("{count}", String(TOOLS.length)));
  return { ...meta, title: { absolute: `${SITE.name} - ${m.ui.tagline}` } };
}

/** The most popular tool of each category, biggest categories first. */
const POPULAR = [...CATEGORIES]
  .sort((a, b) => toolsIn(b).length - toolsIn(a).length)
  .slice(0, 12)
  .map((c) => toolsIn(c)[0])
  .filter(Boolean);

export default async function Home({ params }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const m = await getMessages(locale);
  const count = String(TOOLS.length);
  const ui = m.ui as unknown as Record<string, string>;
  const ld = jsonLd(websiteNode(locale, { description: m.ui.heroSub.replace("{count}", count), search: true }), orgNode(true));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <section className="py-8 text-center sm:py-12">
        <div className="mx-auto flex max-w-2xl flex-col items-center">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-text-primary sm:text-3xl">{m.ui.heroTitle}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-text-secondary">{m.ui.heroSub.replace("{count}", count)}</p>
          <div className="mt-5 w-full">
            <HeroSearch placeholder={m.ui.cmdPlaceholder.replace("{count}", count)} voiceLabel={m.ui.voiceSearch} />
          </div>
        </div>
      </section>

      <section className="cinema-home-card" aria-labelledby="cinema-home-title" dir="rtl">
        <div className="cinema-home-orbit cinema-home-orbit-one" aria-hidden="true" />
        <div className="cinema-home-orbit cinema-home-orbit-two" aria-hidden="true" />
        <div className="cinema-home-copy">
          <span>استوديو البراء السينمائي</span>
          <h2 id="cinema-home-title">اصنع إعلانك باحتراف عالمي</h2>
          <p>حوّل أفكارك ومنتجاتك وموقعك الإلكتروني إلى إعلانات سينمائية احترافية، بإبداعك وأدوات إنتاج متقدمة.</p>
          <Link href={`/${locale}/cinema/`} prefetch={false} className="cinema-home-cta">ابدأ صناعة إعلانك <span aria-hidden="true">←</span></Link>
        </div>
        <div className="cinema-home-reel" aria-hidden="true">
          <div className="cinema-home-frame cinema-frame-amber"><span>01 / PRODUCT</span><b>حكاية تبدأ من الأثر</b><i /></div>
          <div className="cinema-home-frame cinema-frame-rose"><span>02 / BRAND</span><b>صُنعت لتُرى</b><i /></div>
          <div className="cinema-home-frame cinema-frame-blue"><span>03 / STORY</span><b>اصنع لحظتك</b><i /></div>
        </div>
      </section>

      <AdsStage labels={stageLabels(ui)} />

      <AdUnit placement="home_top" label={ui.adLabel} />

      <section className="app-section !mt-4" aria-labelledby="popular">
        <div className="app-section-heading">
          <h2 id="popular">{m.ui.mostPopular}</h2>
          <Link href={`/${locale}/tools/`} className="app-text-link">{m.ui.allTools}</Link>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6 lg:grid-cols-8">
          {POPULAR.map((t) => {
            const tm = toolMsg(m, t.slug);
            return (
              <Link
                key={t.slug}
                href={`/${locale}/${t.slug}/`}
                prefetch={false}
                title={tm.desc}
                className="group flex aspect-square min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-surface-card p-2 text-center transition-colors hover:border-border-hover hover:bg-surface-section focus-visible:shadow-focus focus-visible:outline-none sm:rounded-2xl sm:p-3"
              >
                <ToolIcon slug={t.slug} category={t.category} size="sm" />
                <span className="line-clamp-2 text-[11px] font-medium leading-4 text-text-primary group-hover:text-brand-primary sm:text-xs">{tm.name}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="app-section" aria-labelledby="sponsors">
        <div className="app-section-heading">
          <div>
            <h2 id="sponsors">{m.ui.sponsorsTitle}</h2>
            <p>{m.ui.sponsorsIntro}</p>
          </div>
          <Link href={`/${locale}/sponsor/`} className="app-text-link">
            {m.ui.sponsorPageCurrent}
          </Link>
        </div>
        <SponsorGrid ui={sponsorUi(m.ui as unknown as Record<string, string>)} placement="home" />
      </section>
    </>
  );
}
