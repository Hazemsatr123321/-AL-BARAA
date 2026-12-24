import { LOCALE_CODES, type Locale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { seo } from "@/lib/seo";
import { CATEGORIES, toolBySlug, type Category } from "@/lib/tools";
import { buildDirectory } from "@/lib/directory";
import { cardUiOf } from "@/components/StaticToolBits";
import { categoryArtKeys } from "@/components/CategoryArt";
import ToolDirectory from "@/components/ToolDirectory";

type P = { params: Promise<{ locale: string }> };

const IRAQI_CATEGORIES = ["official", "office", "shops", "realestate", "travel"] as const satisfies readonly Category[];

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  return seo(locale as Locale, "library/", m.ui.iraqiLibrary, m.categories.official.desc);
}

export default async function LibraryPage({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  const selected = new Set<string>(IRAQI_CATEGORIES);
  const { groups, tagNames } = await buildDirectory(m, locale as Locale, (slug) => selected.has(toolBySlug(slug)?.category ?? ""));
  const count = groups.reduce((total, group) => total + group.items.length, 0);

  return (
    <div className="mx-auto max-w-6xl">
      <header className="app-page-heading">
        <p className="app-eyebrow">{m.ui.toolsCount.replace("{count}", String(count))}</p>
        <h1>{m.ui.iraqiLibrary}</h1>
        <p>{m.categories.official.desc}</p>
      </header>
      <section className="app-surface p-3 sm:p-5" aria-label={m.ui.iraqiLibrary}>
        <ToolDirectory
          groups={groups}
          tagNames={tagNames}
          ui={m.ui}
          cardUi={cardUiOf(m)}
          locale={locale}
          scope={{ categories: [...IRAQI_CATEGORIES] }}
          iconKeys={IRAQI_CATEGORIES.flatMap((category) => categoryArtKeys(category))}
        />
      </section>
    </div>
  );
}
