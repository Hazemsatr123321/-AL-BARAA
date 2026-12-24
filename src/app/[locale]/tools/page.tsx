import { LOCALE_CODES, type Locale } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { seo } from "@/lib/seo";
import { CATEGORIES, TOOLS } from "@/lib/tools";
import { buildDirectory } from "@/lib/directory";
import { cardUiOf } from "@/components/StaticToolBits";
import { categoryArtKeys } from "@/components/CategoryArt";
import ToolDirectory from "@/components/ToolDirectory";

type P = { params: Promise<{ locale: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  return seo(locale as Locale, "tools/", m.ui.allTools, m.ui.heroSub.replace("{count}", String(TOOLS.length)));
}

export default async function ToolsPage({ params }: P) {
  const { locale } = await params;
  const m = await getMessages(locale as Locale);
  const { groups, tagNames } = await buildDirectory(m, locale as Locale);
  return (
    <div className="mx-auto max-w-6xl">
      <header className="app-page-heading">
        <p className="app-eyebrow">{m.ui.toolsCount.replace("{count}", String(TOOLS.length))}</p>
        <h1>{m.ui.allTools}</h1>
        <p>{m.ui.heroSub.replace("{count}", String(TOOLS.length))}</p>
      </header>
      <ToolDirectory groups={groups} tagNames={tagNames} ui={m.ui} cardUi={cardUiOf(m)} locale={locale} iconKeys={CATEGORIES.flatMap((category) => categoryArtKeys(category))} />
    </div>
  );
}
