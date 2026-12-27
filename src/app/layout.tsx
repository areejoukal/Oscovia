// الهيكل العام وبيانات PWA والخطوط لتطبيق Oscovia.
import type { Metadata, Viewport } from "next";
import "@fontsource/readex-pro/400.css";
import "@fontsource/readex-pro/600.css";
import "@fontsource/readex-pro/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/600.css";
import "./globals.css";
import { configuredAppUrl } from "@/lib/app-url";

const appUrl = configuredAppUrl();

export const metadata: Metadata = {
  metadataBase: appUrl ? new URL(appUrl) : undefined,
  title: { default: "Oscovia | توقعات فوركس يومية بالنطاق والمخاطرة", template: "%s | Oscovia" },
  description: "توقعات فوركس يومية احتمالية لاثني عشر زوج عملات مع نطاق 80% واحتمال الصعود والمخاطرة وسجل نتائج شفاف بالعربية والإنجليزية والفرنسية.",
  keywords: ["توقعات الفوركس", "تحليل العملات", "احتمال الصعود", "إدارة المخاطرة", "Forex forecast", "currency forecast", "prévisions Forex"],
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.svg", apple: "/icons/icon-192.png" },
  alternates: { canonical: "/" },
  openGraph: {
    title: "Oscovia | أوسكوفيا",
    description: "اعرف النطاق وافهم المخاطرة. توقعات فوركس يومية احتمالية مع سجل نتائج شفاف.",
    type: "website",
    images: [{ url: "/og-oscovia.png", width: 1200, height: 630, alt: "Oscovia daily Forex forecasts" }],
  },
  twitter: { card: "summary", title: "Oscovia", description: "اعرف النطاق وافهم المخاطرة. توقعات فوركس يومية احتمالية مع سجل نتائج شفاف.", images: ["/og-oscovia.png"] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1220",
};

/** غلاف HTML الأساسي؛ تغير الواجهة اللغة والاتجاه حسب اختيار المستخدم. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" data-theme="light">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Oscovia",
          alternateName: "أوسكوفيا",
          applicationCategory: "FinanceApplication",
          operatingSystem: "Web",
          inLanguage: ["ar", "en", "fr"],
          description: "Daily probabilistic Forex forecasts with range, probability, risk, and transparent history.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            { "@type": "Question", name: "هل أسعار Oscovia لحظية؟", acceptedAnswer: { "@type": "Answer", text: "لا، أسعار الفوركس الحالية مرجعية يومية من ECB عبر Frankfurter." } },
            { "@type": "Question", name: "هل توقع Oscovia توصية شراء أو بيع؟", acceptedAnswer: { "@type": "Answer", text: "لا، Oscovia أداة تحليل احتمالي تعرض النطاق والاحتمال والمخاطرة وليست نصيحة مالية." } },
            { "@type": "Question", name: "ما آفاق توقعات الفوركس في Oscovia؟", acceptedAnswer: { "@type": "Answer", text: "اليوم التالي وخمسة أيام تداول وواحد وعشرون يوم تداول." } },
          ],
        }) }} />
        {children}
      </body>
    </html>
  );
}
