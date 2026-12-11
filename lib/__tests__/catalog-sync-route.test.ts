import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockVerifyIdToken = vi.fn();
const mockSyncCatalog = vi.fn();

vi.mock('@/lib/firebase-admin', () => ({
  adminDb: {},
  adminAuth: {
    verifyIdToken: (...args: any[]) => mockVerifyIdToken(...args),
  },
}));

vi.mock('@/lib/catalog-sync', () => ({
  syncCatalogAndPendingVerification: (...args: any[]) => mockSyncCatalog(...args),
}));

import { GET, POST } from '@/app/api/catalog/sync/route';

describe('/api/catalog/sync security & validation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'test-cron-secret';
    mockSyncCatalog.mockResolvedValue({ promotedRoasters: 1, promotedBeans: 0 });
  });

  it('rejects GET without valid CRON_SECRET', async () => {
    const req = new Request('https://example.com/api/catalog/sync');
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(mockSyncCatalog).not.toHaveBeenCalled();
  });

  it('allows GET with valid CRON_SECRET Bearer token', async () => {
    const req = new Request('https://example.com/api/catalog/sync', {
      headers: { Authorization: 'Bearer test-cron-secret' },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(mockSyncCatalog).toHaveBeenCalledTimes(1);
  });

  it('rejects POST without Authorization header', async () => {
    const req = new Request('https://example.com/api/catalog/sync', {
      method: 'POST',
      body: JSON.stringify({ type: 'roaster', data: { name: 'Nahat' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('rejects POST from anonymous Firebase users', async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: 'anon-1',
      firebase: { sign_in_provider: 'anonymous' },
    });
    const req = new Request('https://example.com/api/catalog/sync', {
      method: 'POST',
      headers: { Authorization: 'Bearer anon-token' },
      body: JSON.stringify({ type: 'roaster', data: { name: 'Nahat' } }),
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mockSyncCatalog).not.toHaveBeenCalled();
  });

  it('validates payload and allows POST from registered users', async () => {
    mockVerifyIdToken.mockResolvedValue({
      uid: 'user-1',
      firebase: { sign_in_provider: 'google.com' },
    });

    const emptyReq = new Request('https://example.com/api/catalog/sync', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
      body: JSON.stringify({}),
    });
    const emptyRes = await POST(emptyReq);
    expect(emptyRes.status).toBe(400);

    const badReq = new Request('https://example.com/api/catalog/sync', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
      body: JSON.stringify({ type: 'roaster', data: { name: '   ' } }),
    });
    const badRes = await POST(badReq);
    expect(badRes.status).toBe(400);

    const goodReq = new Request('https://example.com/api/catalog/sync', {
      method: 'POST',
      headers: { Authorization: 'Bearer valid-token' },
      body: JSON.stringify({ type: 'roaster', data: { name: 'Nahat' } }),
    });
    const goodRes = await POST(goodReq);
    expect(goodRes.status).toBe(200);
    expect(mockSyncCatalog).toHaveBeenCalledWith({
      type: 'roaster',
      data: { name: 'Nahat', isTestData: false },
    });
  });
});
