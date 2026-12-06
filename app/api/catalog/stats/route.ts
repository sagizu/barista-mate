import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';

export const revalidate = 3600;

export async function GET() {
  if (!adminDb) {
    return NextResponse.json({ roasters: 0, beans: 0 }, { status: 200 });
  }

  try {
    const [roastersSnap, beansSnap] = await Promise.all([
      adminDb.collection('global_roasters').count().get(),
      adminDb.collection('global_beans').count().get(),
    ]);

    return NextResponse.json(
      {
        roasters: roastersSnap.data().count,
        beans: beansSnap.data().count,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (error) {
    console.error('Failed to fetch catalog stats:', error);
    return NextResponse.json({ roasters: 0, beans: 0 }, { status: 200 });
  }
}
