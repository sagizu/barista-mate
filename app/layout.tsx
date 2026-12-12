import type { Metadata, Viewport } from "next";
import { Heebo } from "next/font/google";
import "./globals.css";
import AuthWrapper from "@/components/auth-wrapper";
import { AuthProvider } from "@/lib/auth-context";
import ErrorBoundary from "@/components/error-boundary";
import { NetworkStatusIndicator } from "@/components/network-status-indicator";
import { Toaster } from "@/components/ui/toaster";

const heebo = Heebo({
  subsets: ["hebrew", "latin"],
  variable: "--font-hebrew",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Barista Mate | העוזר האישי לבריסטה הביתי — כיול אספרסו, ספריית פולים ותחזוקה",
  description: "הכלי האולטימטיבי לבריסטה הביתי: מחשבון כיול חכם לטחינה וזמן חילוץ, ניהול ספריית פולי קפה מומלצים, והתראות תחזוקה למכונת האספרסו.",
  keywords: [
    "אספרסו ביתי",
    "כיול אספרסו",
    "כיול טחינה",
    "פולי קפה",
    "בתי קלייה בישראל",
    "תחזוקת מכונת אספרסו",
    "Barista Mate",
  ],
  metadataBase: new URL('https://barista-mate.vercel.app'),
  openGraph: {
    title: "Barista Mate — העוזר האישי לבריסטה הביתי",
    description: "מחשבון כיול חכם, ספריית פולי קפה אישית עם המלצות קהילה, ומעקב תחזוקה למכונת האספרסו עם התראות לנייד.",
    url: "https://barista-mate.vercel.app",
    siteName: "Barista Mate",
    locale: 'he_IL',
    type: 'website',
    images: [
      {
        url: '/api/og/share',
        width: 1200,
        height: 630,
        alt: 'Barista Mate — העוזר האישי לבריסטה הביתי',
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Barista Mate — העוזר האישי לבריסטה הביתי",
    description: "מחשבון כיול חכם, ספריית פולי קפה אישית עם המלצות קהילה, ומעקב תחזוקה למכונת האספרסו.",
    images: ['/api/og/share'],
  },
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon-192.png',
  },
  alternates: {
    canonical: '/',
  },
  verification: {
    google: 'aZDBTrBwvNpUr_EbT12NHO-bX9umeA7IwQQdFYLVsnY',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Barista Mate',
  },
  manifest: '/manifest.json',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: "#0f0a08",
  viewportFit: 'cover',
};

const webAppJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "Barista Mate",
  alternateName: "בריסטה מייט — העוזר האישי לבריסטה הביתי",
  url: "https://barista-mate.vercel.app",
  inLanguage: "he-IL",
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Web, Android, iOS",
  description:
    "הכלי האולטימטיבי לבריסטה הביתי: מחשבון כיול חכם לטחינה וזמן חילוץ, ניהול ספריית פולי קפה מומלצים, והתראות תחזוקה למכונת האספרסו.",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "ILS",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="he" dir="rtl">
      <body className={`${heebo.variable} font-hebrew min-h-screen text-[#EAE0D5] bg-[#0f0a08]`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(webAppJsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:right-2 focus:z-50 focus:rounded-lg focus:bg-[#C67C4E] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          דלג לתוכן הראשי
        </a>
        <NetworkStatusIndicator />
        <Toaster />
        <ErrorBoundary>
          <AuthProvider>
            <AuthWrapper>{children}</AuthWrapper>
          </AuthProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
