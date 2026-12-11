import { NextResponse } from 'next/server';
import * as admin from 'firebase-admin';
import { adminDb, adminMessaging } from '@/lib/firebase-admin';
import { syncCatalogAndPendingVerification } from '@/lib/catalog-sync';
import { isValidCronSecret } from '@/lib/cron-auth';

const DEFAULT_MAINTENANCE_FREQUENCIES = {
  lastGroupHeadCleaning: 14,
  lastDescaling: 180,
  waterFilterLastChanged: 60,
  lastBackflush: 60,
};

const NOTIFICATION_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000; // 3 days

function isInCooldown(lastNotifiedAt: unknown, nowMs: number): boolean {
  if (!lastNotifiedAt) return false;
  let tsMs = NaN;
  if (typeof lastNotifiedAt === 'string') {
    tsMs = Date.parse(lastNotifiedAt);
  } else if (typeof lastNotifiedAt === 'number') {
    tsMs = lastNotifiedAt;
  } else if (
    typeof lastNotifiedAt === 'object' &&
    lastNotifiedAt !== null &&
    typeof (lastNotifiedAt as any).toMillis === 'function'
  ) {
    tsMs = (lastNotifiedAt as any).toMillis();
  }
  return !Number.isNaN(tsMs) && nowMs - tsMs < NOTIFICATION_COOLDOWN_MS;
}

export async function GET(request: Request) {
  if (!adminDb || !adminMessaging) {
    return NextResponse.json({ error: 'Service unavailable' }, { status: 503 });
  }

  // Only allow Vercel Cron (with constant-time CRON_SECRET check) OR local development server
  const isVercelCron = isValidCronSecret(request);

  let isLocalDev = false;
  if (process.env.NODE_ENV === 'development') {
    try {
      const parsedUrl = new URL(request.url);
      isLocalDev = parsedUrl.hostname === 'localhost' || parsedUrl.hostname === '127.0.0.1';
    } catch {
      isLocalDev = false;
    }
  }

  if (!isVercelCron && !isLocalDev) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Automatically drain any pending_verification roasters/beans into global collections
    await syncCatalogAndPendingVerification().catch((syncErr) => {
      console.error('Catalog sync during cron failed:', syncErr);
    });

    const now = new Date();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();

    const processUserDoc = async (doc: any): Promise<number> => {
      const userData = doc.data();
      const tokensSet = new Set<string>();
      if (typeof userData.pushToken === 'string' && userData.pushToken) {
        tokensSet.add(userData.pushToken);
      }
      if (Array.isArray(userData.pushTokens)) {
        for (const token of userData.pushTokens) {
          if (typeof token === 'string' && token) {
            tokensSet.add(token);
          }
        }
      }

      const tokens = Array.from(tokensSet);
      if (tokens.length === 0) return 0;

      // Prevent daily push spam while a task remains overdue
      if (isInCooldown(userData.lastMaintenanceNotifiedAt, nowMs)) {
        return 0;
      }

      const frequencies = {
        ...DEFAULT_MAINTENANCE_FREQUENCIES,
        ...(userData.preferences?.maintenanceFrequencies || {}),
      };

      const maintenanceDoc = await adminDb
        .collection('users')
        .doc(doc.id)
        .collection('maintenance')
        .doc('log')
        .get();
      const maintenanceDates = maintenanceDoc.data() || {};

      let needsGroupHead = false;
      let needsBackflush = false;
      let needsDeepClean = false;
      let needsFilterChange = false;

      const checkOverdue = (key: string, frequency: number) => {
        const lastDateStr = maintenanceDates[key];
        if (!lastDateStr) return false;

        // Parse YYYY-MM-DD as UTC midnight to avoid timezone off-by-one errors.
        const [year, month, day] = (lastDateStr as string).split('-').map(Number);
        const lastDateUTC = Date.UTC(year, month - 1, day);
        const nowUTC = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
        const daysSince = (nowUTC - lastDateUTC) / (1000 * 3600 * 24);
        return daysSince >= frequency;
      };

      if (frequencies.lastGroupHeadCleaning && checkOverdue('lastGroupHeadCleaning', Number(frequencies.lastGroupHeadCleaning))) {
        needsGroupHead = true;
      }
      if (frequencies.lastBackflush && checkOverdue('lastBackflush', Number(frequencies.lastBackflush))) {
        needsBackflush = true;
      }
      if (frequencies.lastDescaling && checkOverdue('lastDescaling', Number(frequencies.lastDescaling))) {
        needsDeepClean = true;
      }
      if (
        frequencies.waterFilterLastChanged &&
        checkOverdue('waterFilterLastChanged', Number(frequencies.waterFilterLastChanged))
      ) {
        needsFilterChange = true;
      }

      if (!needsGroupHead && !needsBackflush && !needsDeepClean && !needsFilterChange) {
        return 0;
      }

      let bodyText = 'נדרש לבצע פעולת תחזוקה למכונה: ';
      const tasks: string[] = [];
      if (needsGroupHead) tasks.push('שטיפת ראש מים');
      if (needsBackflush) tasks.push('ניקוי (Backflush)');
      if (needsDeepClean) tasks.push('ניקוי אבנית');
      if (needsFilterChange) tasks.push('החלפת פילטר');
      bodyText += tasks.join(', ') + '.';

      const titleText = 'תזכורת תחזוקה | Barista Mate';
      const targetUrl = '/?tab=maintenance';
      const invalidTokens: string[] = [];
      let sentForUser = 0;

      for (const token of tokens) {
        const message: admin.messaging.Message = {
          token,
          notification: {
            title: titleText,
            body: bodyText,
          },
          data: {
            title: titleText,
            body: bodyText,
            url: targetUrl,
          },
          webpush: {
            headers: {
              Urgency: 'high',
            },
            notification: {
              title: titleText,
              body: bodyText,
              icon: '/icon-192.png',
              badge: '/icon-192.png',
              dir: 'rtl',
              lang: 'he',
            },
            fcmOptions: {
              link: targetUrl,
            },
          },
        };

        try {
          await adminMessaging.send(message);
          sentForUser++;
        } catch (msgErr: any) {
          console.error('Failed to send maintenance push notification:', msgErr?.code || 'unknown');
          const errorCode = msgErr?.code || msgErr?.errorInfo?.code;
          if (
            errorCode === 'messaging/registration-token-not-registered' ||
            errorCode === 'messaging/invalid-registration-token'
          ) {
            invalidTokens.push(token);
          }
        }
      }

      const updates: Record<string, any> = {};
      if (sentForUser > 0) {
        updates.lastMaintenanceNotifiedAt = nowIso;
      }
      if (invalidTokens.length > 0) {
        updates.pushTokens = admin.firestore.FieldValue.arrayRemove(...invalidTokens);
        if (userData.pushToken && invalidTokens.includes(userData.pushToken)) {
          const remaining = tokens.filter((t) => !invalidTokens.includes(t));
          updates.pushToken = remaining.length > 0 ? remaining[0] : admin.firestore.FieldValue.delete();
        }
      }

      if (Object.keys(updates).length > 0) {
        await doc.ref.update(updates).catch((err: any) => {
          console.error('Failed to update user doc after maintenance push:', err?.code || 'unknown');
        });
      }

      return sentForUser;
    };

    // Paginate through users in batches of 200 (with fallback for minimal test mocks)
    const usersCol = adminDb.collection('users');
    const PAGE_SIZE = 200;
    const CONCURRENCY = 10;
    let notificationsSent = 0;

    const processBatch = async (docs: any[]) => {
      for (let i = 0; i < docs.length; i += CONCURRENCY) {
        const slice = docs.slice(i, i + CONCURRENCY);
        const results = await Promise.allSettled(slice.map((d) => processUserDoc(d)));
        for (const r of results) {
          if (r.status === 'fulfilled') notificationsSent += r.value;
        }
      }
    };

    if (typeof (usersCol as any).limit === 'function') {
      let lastDoc: any = null;
      while (true) {
        const q = lastDoc
          ? usersCol.limit(PAGE_SIZE).startAfter(lastDoc)
          : usersCol.limit(PAGE_SIZE);
        const pageSnap = await q.get();
        if (pageSnap.docs.length === 0) break;
        await processBatch(pageSnap.docs);
        if (pageSnap.docs.length < PAGE_SIZE) break;
        lastDoc = pageSnap.docs[pageSnap.docs.length - 1];
      }
    } else {
      const usersSnapshot = await usersCol.get();
      await processBatch(usersSnapshot.docs);
    }

    return NextResponse.json({ success: true, count: notificationsSent });
  } catch (error) {
    console.error('Cron Error:', error);
    return NextResponse.json({ error: 'Failed to process maintenance cron' }, { status: 500 });
  }
}
