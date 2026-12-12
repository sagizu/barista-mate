import { describe, it, expect } from 'vitest';
import { calculateCoffeeSavings } from '@/lib/coffee-economics';
import type { SavedBean } from '@/lib/types';

const makeBean = (overrides: Partial<SavedBean> = {}): SavedBean => ({
  id: 'b1',
  roasterName: 'נחת',
  beanName: 'אתיופיה',
  createdAt: '2026-12-01',
  ...overrides,
});

describe('calculateCoffeeSavings', () => {
  it('returns null when no beans have both pricePaid and bagWeightGrams', () => {
    expect(calculateCoffeeSavings([makeBean({ pricePaid: 65 })])).toBeNull();
    expect(calculateCoffeeSavings([])).toBeNull();
  });

  it('calculates avg cost per cup and estimated savings vs cafe price', () => {
    const summary = calculateCoffeeSavings([
      makeBean({ pricePaid: 65, bagWeightGrams: 250, dose: 18 }),
    ]);

    expect(summary).not.toBeNull();
    expect(summary!.pricedBagsCount).toBe(1);
    expect(summary!.estimatedCups).toBe(14);
    expect(summary!.avgCostPerCup).toBe(4.7);
    expect(summary!.totalEstimatedSavings).toBe(143);
  });

  it('aggregates across multiple bags with default and custom doses', () => {
    const summary = calculateCoffeeSavings([
      makeBean({ id: '1', pricePaid: 120, bagWeightGrams: 500 }), // default 18g -> 27.78 shots
      makeBean({ id: '2', pricePaid: 60, bagWeightGrams: 250, dose: 20 }), // 12.5 shots
    ]);

    expect(summary).not.toBeNull();
    expect(summary!.pricedBagsCount).toBe(2);
    expect(summary!.estimatedCups).toBe(40);
    expect(summary!.avgCostPerCup).toBe(4.5);
    expect(summary!.totalEstimatedSavings).toBeGreaterThan(400);
  });

  it('clamps savings to 0 if home cost exceeds cafe price', () => {
    const summary = calculateCoffeeSavings(
      [makeBean({ pricePaid: 300, bagWeightGrams: 100, dose: 20 })],
      15
    );
    expect(summary!.savingsPerCup).toBe(0);
    expect(summary!.totalEstimatedSavings).toBe(0);
  });
});
