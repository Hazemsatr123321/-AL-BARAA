import Link from "next/link";
import { isLocale, type Locale } from "@/lib/i18n";
import { getMessages, toolMsg } from "@/lib/messages";
import { faqNode, jsonLd, orgNode, seo, websiteNode } from "@/lib/seo";
import { CATEGORIES, TOOLS, toolsIn } from "@/lib/tools";
import { SITE } from "@/lib/site";
import CategoryCard from "@/components/CategoryCard";
import TagChip from "@/components/TagChip";
import FeaturedToolCard from "@/components/FeaturedToolCard";
import Faq from "@/components/Faq";
import { sponsorUi } from "@/lib/sponsors";
import SponsorGrid from "@/components/SponsorGrid";
import HeroSearch from "@/components/home/HeroSearch";
import PasteAnything from "@/components/home/PasteAnything";
import HomeShelf from "@/components/home/HomeShelf";
import StartFromTask from "@/components/home/StartFromTask";
import { Gift, Lock, UserX } from "@/components/icons";
import { POPULAR_TAGS, tagCount, tagName } from "@/lib/tags";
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
  .slice(0, 8)
  .map((c) => toolsIn(c)[0])
  .filter(Boolean);
const HOME_CATEGORIES = ["official", "office", "pdf", "files", "business", "utilities"] as const;

export default async function Home({ params }: P) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  const m = await getMessages(locale);
  const count = String(TOOLS.length);
  const perks: { icon: typeof Gift; label: string; href?: string; title?: string }[] = [
    { icon: Gift, label: m.ui.perkFree },
    { icon: Lock, label: m.ui.perkPrivate },
    { icon: UserX, label: m.ui.perkNoSignup },
  ];
  const ui = m.ui as unknown as Record<string, string>;
  const faq = [1, 2, 3, 4, 5].map((i) => ({ q: ui[`homeFaq${i}Q`], a: ui[`homeFaq${i}A`].replace("{count}", count) }));
  const ld = jsonLd(websiteNode(locale, { description: m.ui.heroSub.replace("{count}", count), search: true }), orgNode(true), faqNode(faq));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld }} />
      <section className="home-hero relative isolate -mx-4 overflow-hidden px-4 pb-7 pt-8 sm:-mx-6 sm:px-6 sm:pb-10 sm:pt-12">
        <div aria-hidden="true" className="home-hero-bg pointer-events-none absolute inset-0 -z-10" />
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-border/80 bg-surface-card/75 px-3 py-1 text-xs font-medium text-text-secondary shadow-xs backdrop-blur-xl">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-semantic-success opacity-60 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-semantic-success" />
            </span>
            {m.ui.toolsCount.replace("{count}", count)}
          </p>
          <h1 className="text-[30px] font-semibold leading-[38px] tracking-tight text-balance sm:text-[48px] sm:leading-[56px]">{m.ui.heroTitle}</h1>
          <p className="mt-3 max-w-xl text-[14px] leading-6 text-text-secondary text-pretty sm:text-base sm:leading-7">{m.ui.heroSub.replace("{count}", count)}</p>
          <div className="mt-5 flex w-full justify-center">
            <HeroSearch placeholder={m.ui.cmdPlaceholder.replace("{count}", count)} voiceLabel={m.ui.voiceSearch} />
          </div>
          <PasteAnything
            locale={locale}
            ui={{
              hint: m.ui.pasteHint,
              hintTouch: m.ui.pasteHintTouch,
              paste: m.ui.pasteButton,
              choose: m.ui.pasteChoose,
              drop: m.ui.pasteDrop,
              titleFile: m.ui.pasteTitleFile,
              titleFiles: m.ui.pasteTitleFiles,
              titleText: m.ui.pasteTitleText,
              looksLike: m.ui.pasteLooksLike,
              showAll: m.ui.pasteShowAll,
              anyFile: m.ui.pasteAnyFile,
              none: m.ui.pasteNone,
              pasteFailed: m.ui.pasteFailed,
              close: m.ui.close,
              kinds: m.ui.pasteKinds,
            }}
          />
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px] text-text-secondary">
            {perks.map(({ icon: Icon, label, href, title }) => (
              <li key={label} className="inline-flex items-center gap-1.5">
                <Icon size={15} aria-hidden="true" className="text-brand-primary" />
                {href ? (
                  <a href={href} target="_blank" rel="noopener" title={title} className="underline-offset-2 hover:text-text-primary hover:underline">
                    {label}
                  </a>
                ) : (
                  label
                )}
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-1.5">
            <span className="me-1 text-xs text-text-tertiary">{m.ui.popularTags}</span>
            {POPULAR_TAGS.slice(0, 10).map((id, i) => (
              <span key={id} className={i >= 6 ? "hidden sm:contents" : "contents"}>
                <TagChip href={`/${locale}/t/${id}/`} name={tagName(m, id)} count={tagCount(id)} />
              </span>
            ))}
          </div>
        </div>
      </section>

      <AdsStage labels={stageLabels(ui)} />

      <AdUnit placement="home_top" label={ui.adLabel} />

      <HomeShelf locale={locale} favouritesLabel={m.ui.favourites} recentLabel={m.ui.cmdRecent} filesLabel={m.ui.recentFiles} />

      <section className="app-section" aria-labelledby="popular">
        <div className="app-section-heading">
          <h2 id="popular">{m.ui.mostPopular}</h2>
          <Link href={`/${locale}/tools/`} className="app-text-link">{m.ui.allTools}</Link>
        </div>
        <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {POPULAR.map((t) => {
            const tm = toolMsg(m, t.slug);
            return <FeaturedToolCard key={t.slug} href={`/${locale}/${t.slug}/`} name={tm.name} desc={tm.desc} slug={t.slug} category={t.category} sprite />;
          })}
        </div>
      </section>

      <section id="tools" className="app-section scroll-mt-20" aria-labelledby="browse-cats">
        <div className="app-section-heading">
          <h2 id="browse-cats">{m.ui.browseCategories}</h2>
          <Link href={`/${locale}/tools/`} className="app-text-link">{m.ui.allTools}</Link>
        </div>
        <div className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {HOME_CATEGORIES.map((category) => (
            <CategoryCard key={category} href={`/${locale}/c/${category}/`} category={category} name={m.categories[category].name} desc={m.categories[category].desc} count={m.ui.toolsCount.replace("{count}", String(toolsIn(category).length))} />
          ))}
        </div>
      </section>

      <StartFromTask locale={locale} title={m.ui.startTaskTitle} sub={m.ui.startTaskSub} tasks={m.ui.tasks as Record<string, string>} toolName={(slug) => toolMsg(m, slug).name} />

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

      <Faq title={m.ui.faqTitle} items={faq} id="home-faq" />
    </>
  );
}
