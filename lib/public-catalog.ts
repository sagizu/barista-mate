import { adminDb } from '@/lib/firebase-admin';
import roasteriesStatic from '@/roasteries.json';
import type { PublicGlobalBean } from '@/app/explore/explore-client';

export async function getPublicCatalog(): Promise<{ roasters: string[]; beans: PublicGlobalBean[] }> {
  try {
    if (!process.env.FIREBASE_SERVICE_ACCOUNT || !adminDb) {
      return { roasters: [...roasteriesStatic].sort((a, b) => a.localeCompare(b, 'he')), beans: [] };
    }

    const [roastersSnap, beansSnap] = await Promise.all([
      adminDb.collection('global_roasters').get(),
      adminDb.collection('global_beans').get(),
    ]);

    const roasterSet = new Set<string>(roasteriesStatic);
    roastersSnap.docs.forEach((d) => {
      const name = String(d.data().name || '').trim();
      if (name) roasterSet.add(name);
    });

    const beans: PublicGlobalBean[] = beansSnap.docs
      .map((d) => {
        const data = d.data();
        const rawRoast = data.roastLevel;
        const parsedRoast = rawRoast !== undefined && rawRoast !== null ? Number(rawRoast) : undefined;
        return {
          id: d.id,
          roasterName: String(data.roasterName || '').trim(),
          beanName: String(data.beanName || '').trim(),
          roastLevel: parsedRoast && !Number.isNaN(parsedRoast) ? parsedRoast : undefined,
          flavorTags: Array.isArray(data.flavorTags) ? data.flavorTags : [],
        };
      })
      .filter((b) => Boolean(b.roasterName && b.beanName))
      .sort((a, b) => a.roasterName.localeCompare(b.roasterName, 'he'));

    beans.forEach((b) => roasterSet.add(b.roasterName));

    return {
      roasters: Array.from(roasterSet).sort((a, b) => a.localeCompare(b, 'he')),
      beans,
    };
  } catch {
    return { roasters: [...roasteriesStatic].sort((a, b) => a.localeCompare(b, 'he')), beans: [] };
  }
}
