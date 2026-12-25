import type { Metadata } from "next";
import "./cinema.css";
import CinemaPageClient from "./CinemaPageClient";

export const metadata: Metadata = {
  title: "استوديو البراء السينمائي",
  description: "أنشئ إعلاناتك محلياً بالمشاهد والقوالب والوسائط التي تختارها.",
};

export default async function CinemaPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <CinemaPageClient locale={locale} />;
}
