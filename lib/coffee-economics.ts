import type { SavedBean } from './types';

export const DEFAULT_CAFE_PRICE_ILS = 15;
export const DEFAULT_DOSE_GRAMS = 18;

export interface CoffeeSavingsSummary {
  pricedBagsCount: number;
  estimatedCups: number;
  avgCostPerCup: number;
  savingsPerCup: number;
  totalEstimatedSavings: number;
  cafePricePerCup: number;
}

export function calculateCoffeeSavings(
  beans: SavedBean[],
  cafePricePerCup: number = DEFAULT_CAFE_PRICE_ILS
): CoffeeSavingsSummary | null {
  let pricedBagsCount = 0;
  let totalPaid = 0;
  let totalShots = 0;

  for (const bean of beans) {
    if (
      typeof bean.pricePaid === 'number' &&
      bean.pricePaid > 0 &&
      typeof bean.bagWeightGrams === 'number' &&
      bean.bagWeightGrams > 0
    ) {
      const dose =
        typeof bean.dose === 'number' && bean.dose > 0 ? bean.dose : DEFAULT_DOSE_GRAMS;
      const shotsInBag = bean.bagWeightGrams / dose;
      if (shotsInBag > 0) {
        pricedBagsCount += 1;
        totalPaid += bean.pricePaid;
        totalShots += shotsInBag;
      }
    }
  }

  if (pricedBagsCount === 0 || totalShots <= 0) {
    return null;
  }

  const avgCostPerCup = Number((totalPaid / totalShots).toFixed(1));
  const savingsPerCup = Math.max(0, Number((cafePricePerCup - avgCostPerCup).toFixed(1)));
  const estimatedCups = Math.round(totalShots);
  const totalEstimatedSavings = Math.max(0, Math.round((cafePricePerCup - totalPaid / totalShots) * totalShots));

  return {
    pricedBagsCount,
    estimatedCups,
    avgCostPerCup,
    savingsPerCup,
    totalEstimatedSavings,
    cafePricePerCup,
  };
}
