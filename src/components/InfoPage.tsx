import { getMessages } from "@/lib/messages";
import type { Locale } from "@/lib/i18n";
import CmsBody from "@/components/CmsBody";

export type Section = { h: string; p: string[] };

/** Shared layout for About and Terms: same look as the Privacy page. Text lives in messages (sitePages) and can be overridden from /admin. */
export default async function InfoPage({ locale, slug, title, desc, sections }: { locale: Locale; slug: string; title: string; desc: string; sections: Section[] }) {
  await getMessages(locale);
  return (
    <div className="mx-auto max-w-3xl">
      <section className="pb-6 pt-12 sm:pt-16">
        <h1 className="text-[30px] font-semibold leading-9 tracking-tight text-text-primary sm:text-[40px] sm:leading-[48px]">{title}</h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-7 text-text-secondary">{desc}</p>
      </section>
      <CmsBody slug={slug} locale={locale}>
        {sections.map((s, i) => (
          <section key={i} className="border-t border-border py-8" aria-labelledby={`s${i}`}>
            <h2 id={`s${i}`} className="text-[18px] font-semibold text-text-primary">{s.h}</h2>
            <div className="mt-3">
              {s.p.map((t, j) => <p key={j} className="mt-3 max-w-2xl text-[15px] leading-7 text-text-secondary first:mt-0">{t}</p>)}
            </div>
          </section>
        ))}
      </CmsBody>
    </div>
  );
}
