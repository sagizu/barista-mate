import { NextResponse } from 'next/server';
import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { syncCatalogAndPendingVerification } from '@/lib/catalog-sync';
import { isValidCronSecret } from '@/lib/cron-auth';
import { checkRateLimit } from '@/lib/rate-limit';

function validateDirectSubmission(body: any):
  | { type: 'roaster' | 'bean'; data: Record<string, any> }
  | { error: string }
  | undefined {
  if (!body || (!body.type && !body.data)) {
    return undefined;
  }
  if ((body.type !== 'roaster' && body.type !== 'bean') || typeof body.data !== 'object' || body.data === null) {
    return { error: 'Invalid submission payload' };
  }

  const data = body.data as Record<string, any>;
  if (body.type === 'roaster') {
    const name = typeof data.name === 'string' ? data.name.trim() : '';
    if (!name || name.length > 150) {
      return { error: 'Invalid roaster name' };
    }
    return { type: 'roaster', data: { name, isTestData: Boolean(data.isTestData) } };
  }

  const roasterName = typeof data.roasterName === 'string' ? data.roasterName.trim() : '';
  const beanName = typeof data.beanName === 'string' ? data.beanName.trim() : '';
  if (!roasterName || roasterName.length > 150 || !beanName || beanName.length > 150) {
    return { error: 'Invalid bean submission' };
  }

  const flavorTags = Array.isArray(data.flavorTags)
    ? data.flavorTags
        .filter((t: unknown): t is string => typeof t === 'string' && t.trim().length > 0 && t.length <= 50)
        .slice(0, 20)
    : [];

  const roastLevel =
    data.roastLevel === null || data.roastLevel === undefined
      ? null
      : typeof data.roastLevel === 'number' && data.roastLevel >= 1 && data.roastLevel <= 5
        ? data.roastLevel
        : null;

  return {
    type: 'bean',
    data: {
      roasterName,
      beanName,
      flavorTags,
      roastLevel,
      isTestData: Boolean(data.isTestData),
    },
  };
}

export async function GET(request: Request) {
  if (!adminDb) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  if (!isValidCronSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await syncCatalogAndPendingVerification();
    return NextResponse.json(result);
  } catch (error) {
    console.error('Catalog sync GET error:', error);
    return NextResponse.json({ error: 'Failed to sync catalog' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : null;

  if (!bearerToken) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let verifiedUid: string;
  try {
    const decoded = await adminAuth.verifyIdToken(bearerToken, true);
    if (decoded.firebase?.sign_in_provider === 'anonymous') {
      return NextResponse.json({ error: 'Forbidden: Registered account required' }, { status: 403 });
    }
    verifiedUid = decoded.uid;
  } catch (authErr) {
    console.error('Invalid Firebase ID token in /api/catalog/sync:', authErr);
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rate = checkRateLimit(`catalog-sync:${verifiedUid}`, 15, 5 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } }
    );
  }

  try {
    const body = await request.json().catch(() => ({}));
    const validated = validateDirectSubmission(body);
    if (!validated) {
      return NextResponse.json({ error: 'Submission payload is required' }, { status: 400 });
    }
    if ('error' in validated) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const result = await syncCatalogAndPendingVerification(validated);
    return NextResponse.json(result);
  } catch (error) {
    console.error('Catalog sync POST error:', error);
    return NextResponse.json({ error: 'Failed to sync catalog' }, { status: 500 });
  }
}
