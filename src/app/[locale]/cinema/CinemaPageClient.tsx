"use client";

import dynamic from "next/dynamic";

const CinemaStudio = dynamic(() => import("@/components/cinema/CinemaStudio"), {
  ssr: false,
  loading: () => <p className="py-16 text-center text-sm text-text-secondary">يُحمّل الاستوديو السينمائي…</p>,
});

export default function CinemaPageClient({ locale }: { locale: string }) {
  return <CinemaStudio locale={locale} />;
}
