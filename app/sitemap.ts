import type { MetadataRoute } from 'next';
import { getPublicCatalog } from '@/lib/public-catalog';
import { roasterToSlug } from '@/lib/roaster-slug';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://barista-mate.vercel.app';
  const { roasters } = await getPublicCatalog();

  const roasterEntries: MetadataRoute.Sitemap = roasters
    .map((roaster) => roasterToSlug(roaster))
    .filter(Boolean)
    .map((slug) => ({
      url: `${baseUrl}/explore/${encodeURIComponent(slug)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.7,
    }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/explore`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/dial-in`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    ...roasterEntries,
  ];
}
