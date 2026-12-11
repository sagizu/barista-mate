import { describe, it, expect } from 'vitest';
import { roasterToSlug, findRoasterBySlug } from '@/lib/roaster-slug';
import { buildBeanShareUrl } from '@/lib/share-card';

describe('roaster-slug helpers', () => {
  const sampleRoasters = ['קפליקס – Cafelix', 'נחת', 'WayCup Coffee', 'קפה 51 – Cafe 51'];

  it('converts Hebrew, English, and mixed roaster names into clean slugs', () => {
    expect(roasterToSlug('קפליקס – Cafelix')).toBe('קפליקס-cafelix');
    expect(roasterToSlug('WayCup Coffee')).toBe('waycup-coffee');
    expect(roasterToSlug('נחת')).toBe('נחת');
  });

  it('matches both raw and URL-encoded slugs back to the canonical roaster name', () => {
    const encoded = encodeURIComponent(roasterToSlug('קפליקס – Cafelix'));
    expect(findRoasterBySlug(encoded, sampleRoasters)).toBe('קפליקס – Cafelix');
    expect(findRoasterBySlug('waycup-coffee', sampleRoasters)).toBe('WayCup Coffee');
    expect(findRoasterBySlug('non-existent', sampleRoasters)).toBeNull();
  });

  it('encodes full shot recipe parameters and utm_source in buildBeanShareUrl', () => {
    const url = buildBeanShareUrl({
      roasterName: 'נחת',
      beanName: 'אתיופיה',
      roastLevel: 2,
      grindSetting: '14',
      grinderName: 'DF64',
      dose: 18,
      yieldGrams: 36,
      time: 28.4,
      drinkType: 'espresso',
      flavorTags: ['פירותי', 'פרחוני'],
      utmSource: 'whatsapp_share',
    });

    const parsed = new URL(url);
    expect(parsed.pathname).toBe('/share');
    expect(parsed.searchParams.get('roaster')).toBe('נחת');
    expect(parsed.searchParams.get('grinder')).toBe('DF64');
    expect(parsed.searchParams.get('dose')).toBe('18');
    expect(parsed.searchParams.get('yield')).toBe('36');
    expect(parsed.searchParams.get('time')).toBe('28.4');
    expect(parsed.searchParams.get('utm_source')).toBe('whatsapp_share');
  });
});
