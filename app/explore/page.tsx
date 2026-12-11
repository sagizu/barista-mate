import type { Metadata } from 'next';
import { getPublicCatalog } from '@/lib/public-catalog';
import { ExploreClient } from './explore-client';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'מאגר בתי קלייה ופולי קפה בישראל | Barista Mate',
  description: 'גלה בתי קלייה מקומיים ופולי קפה מומלצים לאספרסו ביתי, עם דרגות קלייה ופרופילי טעם.',
  alternates: {
    canonical: '/explore',
  },
  openGraph: {
    title: 'מאגר בתי קלייה ופולי קפה בישראל | Barista Mate',
    description: 'גלה בתי קלייה מקומיים ופולי קפה מומלצים לאספרסו ביתי, עם דרגות קלייה ופרופילי טעם.',
    url: 'https://barista-mate.vercel.app/explore',
    siteName: 'Barista Mate',
    locale: 'he_IL',
    type: 'website',
    images: [
      {
        url: '/api/og/share',
        width: 1200,
        height: 630,
        alt: 'מאגר בתי קלייה ופולי קפה בישראל — Barista Mate',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'מאגר בתי קלייה ופולי קפה בישראל | Barista Mate',
    description: 'גלה בתי קלייה מקומיים ופולי קפה מומלצים לאספרסו ביתי, עם דרגות קלייה ופרופילי טעם.',
    images: ['/api/og/share'],
  },
};

export default async function ExplorePage() {
  const { roasters, beans } = await getPublicCatalog();

  const exploreJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'מאגר בתי קלייה ופולי קפה בישראל',
    description:
      'גלה בתי קלייה מקומיים ופולי קפה מומלצים לאספרסו ביתי, עם דרגות קלייה ופרופילי טעם.',
    url: 'https://barista-mate.vercel.app/explore',
    inLanguage: 'he-IL',
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: beans.length > 0 ? beans.length : roasters.length,
      itemListElement: (beans.length > 0
        ? beans.slice(0, 30).map((b, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: `${b.beanName} — ${b.roasterName}`,
          }))
        : roasters.slice(0, 30).map((r, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: r,
          }))),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(exploreJsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <ExploreClient roasters={roasters} beans={beans} />
    </>
  );
}
