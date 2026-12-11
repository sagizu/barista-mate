import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Coffee, ArrowRight, PlusCircle, Calculator } from 'lucide-react';
import { getPublicCatalog } from '@/lib/public-catalog';
import { findRoasterBySlug, roasterToSlug } from '@/lib/roaster-slug';
import { buildBeanShareUrl } from '@/lib/share-card';
import roasteriesStatic from '@/roasteries.json';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { RoastLevel } from '@/lib/types';

export const revalidate = 3600;

interface RoasterPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  return roasteriesStatic
    .map((name) => roasterToSlug(name))
    .filter(Boolean)
    .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: RoasterPageProps): Promise<Metadata> {
  const { slug } = await params;
  const { roasters } = await getPublicCatalog();
  const roasterName = findRoasterBySlug(slug, roasters);

  if (!roasterName) {
    return {
      title: 'בית קלייה לא נמצא | Barista Mate',
    };
  }

  const encodedSlug = encodeURIComponent(roasterToSlug(roasterName));
  const title = `פולי קפה של ${roasterName} לאספרסו — דרגות קלייה, טעמים וכיול | Barista Mate`;
  const description = `גלה את פולי הקפה של ${roasterName} לאספרסו ביתי: דרגות קלייה, פרופילי טעם והוספה ישירה לספריית הפולים שלך ב-Barista Mate.`;
  const ogImageUrl = `/api/og/share?roaster=${encodeURIComponent(roasterName)}`;

  return {
    title,
    description,
    alternates: {
      canonical: `/explore/${encodedSlug}`,
    },
    openGraph: {
      title,
      description,
      url: `https://barista-mate.vercel.app/explore/${encodedSlug}`,
      siteName: 'Barista Mate',
      locale: 'he_IL',
      type: 'website',
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export default async function RoasterDetailPage({ params }: RoasterPageProps) {
  const { slug } = await params;
  const { roasters, beans } = await getPublicCatalog();
  const roasterName = findRoasterBySlug(slug, roasters);

  if (!roasterName) {
    notFound();
  }

  const roasterBeans = beans.filter(
    (b) => b.roasterName.trim().toLowerCase() === roasterName.trim().toLowerCase()
  );
  const otherRoasters = roasters.filter((r) => r !== roasterName).slice(0, 12);

  const roasterJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `פולי קפה של ${roasterName}`,
    description: `קטלוג פולי הקפה של ${roasterName} לאספרסו ביתי ב-Barista Mate.`,
    url: `https://barista-mate.vercel.app/explore/${encodeURIComponent(roasterToSlug(roasterName))}`,
    inLanguage: 'he-IL',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: roasterBeans.length,
      itemListElement: roasterBeans.slice(0, 30).map((b, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: `${b.beanName} — ${b.roasterName}`,
      })),
    },
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#2a1d18] via-[#1a110e] to-[#0f0a08] text-[#EAE0D5]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(roasterJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <div className="container mx-auto max-w-5xl px-4 py-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Badge variant="outline" className="border-[#C67C4E]/40 bg-[#C67C4E]/10 text-[#E6D2B5]">
              בית קלייה בישראל
            </Badge>
            <h1 className="text-3xl sm:text-4xl font-bold text-[#E6D2B5] flex items-center gap-2">
              <Coffee className="h-7 w-7 text-[#C67C4E] shrink-0" />
              {roasterName}
            </h1>
            <p className="text-sm text-[#EAE0D5]/75">
              פולי קפה מומלצים של {roasterName} לאספרסו ביתי — הוסף לספרייה שלך או כייל את הטחינה במחשבון החכם.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/dial-in">
              <Button className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90">
                <Calculator className="h-4 w-4 ml-2" />
                מחשבון כיול
              </Button>
            </Link>
            <Link href="/explore">
              <Button variant="outline" className="border-[#3E2C22] text-[#E6D2B5]">
                <ArrowRight className="h-4 w-4 ml-2" />
                כל בתי הקלייה
              </Button>
            </Link>
          </div>
        </div>

        {roasterBeans.length === 0 ? (
          <Card className="bg-[#1F1712] border-[#3E2C22] text-center py-10 px-6">
            <CardContent className="space-y-4">
              <Coffee className="h-10 w-10 text-[#C67C4E] mx-auto" />
              <h2 className="text-lg font-semibold text-[#E6D2B5]">
                עדיין אין פולים רשומים ל-{roasterName} במאגר הציבורי
              </h2>
              <p className="text-sm text-[#EAE0D5]/70">
                שותה פולים של {roasterName}? הוסף אותם לספרייה שלך ב-Barista Mate ועזור לקהילת הבריסטות בישראל.
              </p>
              <Link href="/">
                <Button className="bg-[#C67C4E] text-white hover:bg-[#C67C4E]/90">
                  הוסף פול של {roasterName}
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roasterBeans.map((bean) => {
              const sharePath = buildBeanShareUrl({
                roasterName: bean.roasterName,
                beanName: bean.beanName,
                roastLevel: bean.roastLevel as RoastLevel | undefined,
                flavorTags: bean.flavorTags,
              }).replace('https://barista-mate.vercel.app', '');

              return (
                <Card
                  key={bean.id}
                  className="bg-[#1F1712] border-[#3E2C22] hover:border-[#C67C4E]/40 transition-colors flex flex-col"
                >
                  <CardHeader className="pb-2">
                    <p className="text-xs text-[#C67C4E] font-medium">{bean.roasterName}</p>
                    <CardTitle className="text-lg text-[#E6D2B5]">{bean.beanName}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      {bean.roastLevel && (
                        <p className="text-xs text-[#EAE0D5]/80">
                          דרגת קלייה: <strong className="text-[#C67C4E]">{bean.roastLevel}/5</strong>
                        </p>
                      )}
                      {bean.flavorTags && bean.flavorTags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {bean.flavorTags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-full border border-[#C67C4E]/40 bg-[#C67C4E]/10 px-2.5 py-0.5 text-[11px] text-[#E6D2B5]"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="pt-2">
                      <Link href={sharePath}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full border-[#C67C4E]/40 text-[#E6D2B5] hover:bg-[#C67C4E]/15"
                        >
                          <PlusCircle className="h-3.5 w-3.5 ml-1.5 text-[#C67C4E]" />
                          הוסף לספרייה שלי
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <section className="pt-6 border-t border-[#3E2C22]/70 space-y-3">
          <h2 className="text-base font-semibold text-[#E6D2B5]">בתי קלייה נוספים בישראל</h2>
          <div className="flex flex-wrap gap-2">
            {otherRoasters.map((r) => (
              <Link
                key={r}
                href={`/explore/${encodeURIComponent(roasterToSlug(r))}`}
                className="rounded-full border border-[#3E2C22] bg-[#1F1712] px-3 py-1 text-xs text-[#E6D2B5] hover:border-[#C67C4E]/50 transition-colors"
              >
                {r}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
