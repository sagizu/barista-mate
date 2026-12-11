import { differenceInDays, parseISO } from 'date-fns';

export type FreshnessStatus = 'resting' | 'peak' | 'aging';

export interface BeanFreshnessInfo {
  status: FreshnessStatus;
  daysSinceRoast?: number;
  daysOpen?: number;
  badgeText: string;
  dialInTip?: string;
}

export function evaluateBeanFreshness(params: {
  roastDate?: string | null;
  openedDate?: string | null;
  roastLevel?: number | null;
  now?: Date;
}): BeanFreshnessInfo | null {
  const now = params.now || new Date();
  const roast = params.roastLevel || 3;
  const restDays = roast <= 2 ? 10 : roast >= 4 ? 3 : 5;
  const peakMaxDays = roast <= 2 ? 45 : roast >= 4 ? 25 : 35;

  let daysSinceRoast: number | undefined;
  if (params.roastDate) {
    try {
      const diff = differenceInDays(now, parseISO(params.roastDate));
      if (!Number.isNaN(diff) && diff >= 0) {
        daysSinceRoast = diff;
      }
    } catch {
      // Ignore invalid date
    }
  }

  let daysOpen: number | undefined;
  if (params.openedDate) {
    try {
      const diff = differenceInDays(now, parseISO(params.openedDate));
      if (!Number.isNaN(diff) && diff >= 0) {
        daysOpen = diff;
      }
    } catch {
      // Ignore invalid date
    }
  }

  if (daysSinceRoast !== undefined) {
    if (daysSinceRoast <= restDays) {
      return {
        status: 'resting',
        daysSinceRoast,
        daysOpen,
        badgeText: `טרי מדי (${daysSinceRoast} ימים מהקלייה · מומלץ ${restDays}+ ימי דה-גז)`,
        dialInTip: `הפולים טריים מאוד (${daysSinceRoast} ימים מהקלייה) — נסה פרה-אינפיוז'ן ארוך יותר למניעת צ'אנלינג.`,
      };
    }
    if (daysSinceRoast <= peakMaxDays) {
      const openAging = daysOpen !== undefined && daysOpen >= 14;
      return {
        status: openAging ? 'aging' : 'peak',
        daysSinceRoast,
        daysOpen,
        badgeText: openAging
          ? `פתוח ${daysOpen} ימים · מומלץ להדק טחינה מעט`
          : `בחלון שיא טריות ✨ (${daysSinceRoast} ימים מהקלייה)`,
        dialInTip: openAging
          ? `השקית פתוחה כבר ${daysOpen} ימים — ייתכן שצריך להדק טחינה מעט.`
          : undefined,
      };
    }
    return {
      status: 'aging',
      daysSinceRoast,
      daysOpen,
      badgeText: `${daysSinceRoast} ימים מהקלייה · מומלץ להדק טחינה`,
      dialInTip: `עברו ${daysSinceRoast} ימים מהקלייה — מומלץ להדק טחינה או לקצר מעט יחס חליטה.`,
    };
  }

  if (daysOpen !== undefined && daysOpen >= 14) {
    return {
      status: 'aging',
      daysOpen,
      badgeText: `פתוח ${daysOpen} ימים · מומלץ להדק טחינה מעט`,
      dialInTip: `השקית פתוחה כבר ${daysOpen} ימים — אם החליטה מהירה מדי, הדק טחינה.`,
    };
  }

  return null;
}
