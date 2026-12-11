export type DialInFeedback = "perfect" | "good" | "bad";
export type DrinkType = "ristretto" | "espresso" | "lungo";
export type TasteFeedback = "sour" | "balanced" | "bitter" | "channeling";

export interface DialInOptions {
  dose?: number;
  yieldGrams?: number;
  preInfusionSeconds?: number;
  taste?: TasteFeedback;
}

export interface DialInResult {
  targetTime: number;
  actualTime: number;
  feedback: DialInFeedback;
  message: string;
  advice: string;
  flowRate?: number;
  ratio?: number;
}

const baseTimes: Record<DrinkType, number> = {
  ristretto: 22,
  espresso: 28,
  lungo: 34,
};

const baseRatios: Record<DrinkType, number> = {
  ristretto: 1.5,
  espresso: 2,
  lungo: 3,
};

export interface RecipeGuidance {
  targetTime: number;
  targetRatio: number;
  recommendedTemp: string;
  recommendedYield?: number;
}

export function getRecipeGuidance(
  drinkType: DrinkType,
  roastLevel: number,
  dose?: number
): RecipeGuidance {
  const clampedRoast = Math.min(5, Math.max(1, roastLevel));
  const targetTime = Math.max(20, baseTimes[drinkType] + (3 - clampedRoast) * 2);
  // Espresso ratio adapts to roast level (light needs longer ratio, dark shines shorter)
  const targetRatio =
    drinkType === "espresso"
      ? clampedRoast <= 2
        ? 2.5
        : clampedRoast === 3
        ? 2
        : 1.7
      : baseRatios[drinkType];
  const recommendedTemp =
    clampedRoast <= 2 ? "93–94°C" : clampedRoast === 3 ? "91–93°C" : "88–90°C";
  const recommendedYield =
    dose && dose > 0 ? Math.round(dose * targetRatio) : undefined;

  return {
    targetTime,
    targetRatio,
    recommendedTemp,
    ...(recommendedYield !== undefined ? { recommendedYield } : {}),
  };
}

export function calculateSmartDialIn(
  drinkType: DrinkType,
  roastLevel: number, // 1-5 scale
  time: number,
  options: DialInOptions = {}
): DialInResult {
  const clampedRoast = Math.min(5, Math.max(1, roastLevel));
  const safeTime = Math.max(0, time);
  const preInfusionBonus =
    options.preInfusionSeconds && options.preInfusionSeconds > 4
      ? Math.min(10, Math.round(options.preInfusionSeconds - 4))
      : 0;
  const rawTarget = baseTimes[drinkType] + (3 - clampedRoast) * 2 + preInfusionBonus;
  const targetTime = Math.max(20, rawTarget);

  const flowRate =
    options.yieldGrams && options.yieldGrams > 0 && safeTime > 0
      ? Number((options.yieldGrams / safeTime).toFixed(2))
      : undefined;
  const ratio =
    options.dose && options.dose > 0 && options.yieldGrams && options.yieldGrams > 0
      ? Number((options.yieldGrams / options.dose).toFixed(2))
      : undefined;

  if (safeTime <= 0) {
    return {
      targetTime,
      actualTime: 0,
      feedback: "bad",
      message: "זמן החליטה חייב להיות גדול מ-0 שניות.",
      advice: "הפעל את הטיימר בזמן החליטה ונסה שוב.",
      ...(flowRate !== undefined ? { flowRate } : {}),
      ...(ratio !== undefined ? { ratio } : {}),
    };
  }

  const deviation = Math.abs(safeTime - targetTime);
  const deviationPercent = (deviation / targetTime) * 100;

  let feedback: DialInFeedback;
  let message: string;
  let advice = "";

  if (options.taste === "balanced") {
    feedback = "perfect";
    message = "חילוץ מעולה! הטעמים מאוזנים.";
    advice = "";
  } else if (options.taste === "channeling") {
    feedback = "bad";
    message = "זוהה צ'אנלינג (חילוץ לא אחיד).";
    advice = "שפר פיזור (WDT) ודחיסה ישרה לפני שינוי טחינה 🎯";
  } else if (options.taste === "sour") {
    feedback = deviationPercent <= 15 ? "good" : "bad";
    message = "השוט יצא חמוץ (תת-חילוץ).";
    advice =
      safeTime < targetTime
        ? "טחן דק יותר ⬆️"
        : "הארך יחס חליטה (עוד 3–5g משקה) או העלה טמפרטורה 🌡️";
  } else if (options.taste === "bitter") {
    feedback = deviationPercent <= 15 ? "good" : "bad";
    message = "השוט יצא מר (חילוץ יתר).";
    advice =
      safeTime > targetTime
        ? "טחן גס יותר ⬇️"
        : "קצר יחס חליטה (עצור מוקדם יותר) או הורד טמפרטורה 🌡️";
  } else if (deviationPercent <= 8) {
    feedback = "perfect";
    message = "חילוץ מעולה! הטעמים מאוזנים.";
  } else if (deviationPercent <= 15) {
    feedback = "good";
    message = "כמעט שם. נסה תיקון קל בטחינה לדיוק מקסימלי.";
    advice = safeTime < targetTime ? "טחן דק יותר ⬆️" : "טחן גס יותר ⬇️";
  } else {
    feedback = "bad";
    message = "החילוץ רחוק מהיעד. יש לשנות את רמת הטחינה באופן משמעותי.";
    advice = safeTime < targetTime ? "טחן דק יותר ⬆️" : "טחן גס יותר ⬇️";
  }

  return {
    targetTime,
    actualTime: safeTime,
    feedback,
    message,
    advice,
    ...(flowRate !== undefined ? { flowRate } : {}),
    ...(ratio !== undefined ? { ratio } : {}),
  };
}
