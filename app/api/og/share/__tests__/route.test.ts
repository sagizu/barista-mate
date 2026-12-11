import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { toVisualRtl } from '@/lib/og-rtl';
import { GET } from '@/app/api/og/share/route';

describe('OG Share Image Route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe('toVisualRtl', () => {
    it('leaves pure Latin/numeric text unchanged', () => {
      expect(toVisualRtl('Barista Mate 1.5')).toBe('Barista Mate 1.5');
    });

    it('reverses Hebrew tokens for LTR Satori rendering while preserving numbers', () => {
      expect(toVisualRtl('טחינה: 1.5')).toBe('1.5 :הניחט');
      expect(toVisualRtl('שוקולדי')).toBe('ידלוקוש');
    });
  });

  describe('GET /api/og/share', () => {
    it('returns an image/png response even when remote font fetch fails', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));

      const req = new NextRequest(
        'https://barista-mate.vercel.app/api/og/share?roaster=Roaster&bean=Ethiopia&grind=1.4&roast=3&flavors=Fruity,Floral'
      );

      const res = await GET(req);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('image/png');
    });
  });
});
