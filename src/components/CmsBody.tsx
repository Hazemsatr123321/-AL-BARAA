"use client";
import { useEffect, useState, type ReactNode } from "react";
import { sbSelect } from "@/lib/supabase-public";

type Row = { title: string | null; body: string | null };

/** Tiny safe renderer for admin-written page text: "## Heading" lines and blank-line separated paragraphs. No HTML. */
function Body({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((b, i) =>
        b.startsWith("## ") ? (
          <h2 key={i} className="mt-8 border-t border-border pt-8 text-[18px] font-semibold text-text-primary">{b.slice(3)}</h2>
        ) : (
          <p key={i} className="mt-3 max-w-2xl whitespace-pre-line text-[15px] leading-7 text-text-secondary">{b}</p>
        ),
      )}
    </>
  );
}

/**
 * Shows the built-in text (`children`, rendered at build time so it is indexable and works without JavaScript or a
 * database) and swaps in the version the admin saved in /admin > Pages (table `site_pages`, one row per slug + locale)
 * if there is one. Missing row or no connection: the built-in text stays.
 */
export default function CmsBody({ slug, locale, children }: { slug: string; locale: string; children: ReactNode }) {
  const [row, setRow] = useState<Row | null>(null);
  useEffect(() => {
    let alive = true;
    sbSelect<Row>("site_pages", `select=title,body&slug=eq.${encodeURIComponent(slug)}&locale=eq.${encodeURIComponent(locale)}&published=eq.true&limit=1`).then((r) => alive && r?.[0]?.body && setRow(r[0]));
    return () => { alive = false; };
  }, [slug, locale]);
  if (!row?.body) return <>{children}</>;
  return (
    <>
      {row.title ? <h1 className="sr-only">{row.title}</h1> : null}
      <Body text={row.body} />
    </>
  );
}
