import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import { SmartDialIn } from '@/components/smart-dial-in';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'מחשבון כיול אספרסו חינמי — טיימר חילוץ והמלצות טחינה | Barista Mate',
  description:
    'כייל את טחינת האספרסו שלך תוך שניות: מחשבון חילוץ חכם בעברית עם טיימר חי, טמפרטורה מומלצת לפי דרגת קלייה והמלצות טחינה מיידיות.',
  alternates: {
    canonical: '/dial-in',
  },
  openGraph: {
    title: 'מחשבון כיול אספרסו חינמי | Barista Mate',
    description:
      'מחשבון חילוץ אספרסו חכם בעברית עם טיימר חי, יחס חליטה והמלצות טחינה לפי טעם ודרגת קלייה.',
    url: 'https://barista-mate.vercel.app/dial-in',
    siteName: 'Barista Mate',
    locale: 'he_IL',
    type: 'website',
    images: [
      {
        url: '/api/og/share',
        width: 1200,
        height: 630,
        alt: 'מחשבון כיול אספרסו חינמי — Barista Mate',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'מחשבון כיול אספרסו חינמי | Barista Mate',
    description:
      'מחשבון חילוץ אספרסו חכם בעברית עם טיימר חי והמלצות טחינה מיידיות.',
    images: ['/api/og/share'],
  },
};

export default function PublicDialInPage() {
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a1d18] via-[#1a110e] to-[#0f0a08] text-[#EAE0D5]">
      <div className="container mx-auto max-w-2xl px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#E6D2B5]">
              מחשבון כיול אספרסו
            </h1>
            <p className="text-sm text-[#EAE0D5]/70 mt-1">
              מדוד את השוט שלך בזמן אמת וקבל המלצת טחינה מדויקת — ללא הרשמה.
            </p>
          </div>
          <Link href="/">
            <Button variant="outline" size="sm" className="border-[#3E2C22] text-[#E6D2B5]">
              <ArrowRight className="h-4 w-4 ml-1.5" />
              לאפליקציה המלאה
            </Button>
          </Link>
        </div>

        <SmartDialIn isDemo defaultDrinkType="espresso" defaultRoastLevel={3} />

        <div className="rounded-xl border border-[#C67C4E]/35 bg-[#1F1712]/90 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1 text-right">
            <p className="text-sm font-semibold text-[#E6D2B5] flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[#C67C4E]" />
              רוצה לשמור את הטחינה והמתכון לכל שקית פולים?
            </p>
            <p className="text-xs text-[#EAE0D5]/70">
              פתח ספריית פולים אישית בחינם, קבל המלצות לפי הטעם שלך ותזכורות תחזוקה למכונה.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/">
              <Button size="sm" className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90">
                התחל בחינם
              </Button>
            </Link>
            <Link href="/explore">
              <Button size="sm" variant="outline" className="border-[#3E2C22] text-[#E6D2B5]">
                <Compass className="h-4 w-4 ml-1.5 text-[#C67C4E]" />
                מאגר פולים
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
