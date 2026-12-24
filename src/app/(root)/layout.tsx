import "../globals.css";
import { ADSENSE_VERIFICATION_ID } from "@/lib/ads-config";

export const metadata = {
  other: { "google-adsense-account": ADSENSE_VERIFICATION_ID },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
