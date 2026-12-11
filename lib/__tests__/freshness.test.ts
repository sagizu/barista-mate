import { describe, it, expect } from 'vitest';
import { evaluateBeanFreshness } from '@/lib/freshness';

describe('evaluateBeanFreshness', () => {
  const fixedNow = new Date('2026-12-11T12:00:00Z');

  it('flags light roast within 10 days of roasting as resting', () => {
    const info = evaluateBeanFreshness({
      roastDate: '2026-12-06',
      roastLevel: 1,
      now: fixedNow,
    });
    expect(info?.status).toBe('resting');
    expect(info?.daysSinceRoast).toBe(5);
    expect(info?.dialInTip).toContain('פרה-אינפיוז');
  });

  it('marks medium roast at 12 days as peak freshness', () => {
    const info = evaluateBeanFreshness({
      roastDate: '2026-11-29',
      roastLevel: 3,
      now: fixedNow,
    });
    expect(info?.status).toBe('peak');
    expect(info?.badgeText).toContain('שיא טריות');
  });

  it('flags bag open for 14+ days as aging even within roast peak window', () => {
    const info = evaluateBeanFreshness({
      roastDate: '2026-11-20',
      openedDate: '2026-11-25',
      roastLevel: 3,
      now: fixedNow,
    });
    expect(info?.status).toBe('aging');
    expect(info?.daysOpen).toBe(16);
    expect(info?.dialInTip).toContain('להדק טחינה');
  });

  it('returns null when neither roastDate nor aged openedDate is provided', () => {
    expect(evaluateBeanFreshness({ now: fixedNow })).toBeNull();
  });
});
