import Analytics from "@/components/Analytics";
import KeyPageBoundary from "@/components/KeyPageBoundary";
import IconStyleSync from "@/components/IconStyleSync";
import FavDelegate from "@/components/FavDelegate";
import "../globals.css";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import { LOCALE_CODES, isLocale, localeDir } from "@/lib/i18n";
import { getMessages } from "@/lib/messages";
import { SITE } from "@/lib/site";
import Header from "@/components/Header";
import NavMemory from "@/components/NavMemory";
import { UiProvider } from "@/components/UiProvider";
import { PickerUiProvider } from "@/components/ui/picker-ui";
import MailHandler from "@/components/MailHandler";
import SiteFooter from "@/components/SiteFooter";
import { themeScript } from "@/lib/theme-script";
import AdSenseScript from "@/components/ads/AdSenseScript";
import NoticeBar from "@/components/NoticeBar";
import SiteStats from "@/components/SiteStats";
import ToolGate from "@/components/ToolGate";
import InstallBar from "@/components/InstallBar";
import BottomNav from "@/components/BottomNav";
import SplashScreen from "@/components/SplashScreen";
import { AdsFooter } from "@/components/ads/signage/AdsStage";
import { stageLabels } from "@/lib/ad-labels";
import { ADSENSE_VERIFICATION_ID } from "@/lib/ads-config";

// `subsets` only picks which files are preloaded; every Inter subset stays in the CSS with its unicode-range and loads
// when a page uses those characters. Preload just basic Latin (48 KB): latin-ext (85 KB) is only needed by Polish.
const inter = localFont({ src: "../fonts/Inter-latin.woff2", variable: "--font-inter", display: "swap", weight: "100 900" });

export const metadata = {
  title: { template: `%s | ${SITE.name}`, default: SITE.name },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" as const },
  other: { "google-adsense-account": ADSENSE_VERIFICATION_ID },
};
export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const m = await getMessages(locale);
  return (
    <html lang={locale} dir={localeDir(locale)} className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <AdSenseScript />
      </head>
      <body className="min-h-dvh">
        <UiProvider ui={{ addFavourite: m.ui.addFavourite, removeFavourite: m.ui.removeFavourite, web: m.tags.web, cloud: m.tags.cloud, paid: m.tags.paid, deviceOnly: m.ui.deviceOnly, deviceBest: m.ui.deviceBest }}>
        <PickerUiProvider locale={locale} strings={m.ui.picker}>
        <NoticeBar />
        <Header locale={locale} ui={m.ui} />
        <InstallBar text={m.ui.installBarText} install={m.ui.installBarBtn} how={m.ui.installBarHow} close={m.ui.installBarClose} iosHelp={m.ui.installIos} />
        <NavMemory locale={locale} />
        <div className="zen-main mx-auto w-full max-w-6xl px-4 pb-28 sm:px-6 xl:pb-16"><ToolGate message={(m.ui as unknown as Record<string, string>).toolUnavailable} />{children}</div>
        <div className="zen-hide pb-24 xl:pb-0"><AdsFooter labels={stageLabels(m.ui as unknown as Record<string, string>)} /></div>
        <SiteFooter locale={locale} m={m} />
        <BottomNav locale={locale} t={{
          label: m.ui.navLabel,
          home: m.ui.navHome,
          tools: m.ui.allTools,
          platform: m.ui.aboutLink,
          favourites: m.ui.navFavorites,
          more: m.ui.moreTab,
          library: m.ui.iraqiLibrary,
          settings: m.ui.settings,
          sponsors: m.ui.sponsorsTitle,
          start: m.ui.startLink,
          contact: m.ui.contact,
          privacy: m.ui.privacy,
          terms: m.ui.termsLink,
          search: m.ui.cmdSearch,
        }} />
        <SplashScreen name={SITE.name} tagline={m.ui.splashTagline} />
        <MailHandler />
        <KeyPageBoundary />
        <IconStyleSync />
        <FavDelegate />
        <Analytics locale={locale} />
        <SiteStats />
        </PickerUiProvider>
        </UiProvider>
      </body>
    </html>
  );
}
