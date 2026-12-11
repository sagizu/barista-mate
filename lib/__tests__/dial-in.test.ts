
import { calculateSmartDialIn, getRecipeGuidance, DrinkType } from "../dial-in";

describe("calculateSmartDialIn", () => {
  // Test cases for Ristretto
  describe("Ristretto", () => {
    const drinkType: DrinkType = "ristretto";

    it('should return "perfect" for a perfect shot', () => {
      // roastLevel 3, target is 22s.
      const result = calculateSmartDialIn(drinkType, 3, 22);
      expect(result.feedback).toBe("perfect");
      expect(result.message).toBe("חילוץ מעולה! הטעמים מאוזנים.");
      expect(result.advice).toBe("");
    });

    it('should return "good" and "grind finer" for a slightly fast shot', () => {
      // roastLevel 3, target is 22s. 10% deviation is 2.2s. Time = 19.8s
      const result = calculateSmartDialIn(drinkType, 3, 20);
      expect(result.feedback).toBe("good");
      expect(result.advice).toBe("טחן דק יותר ⬆️");
    });

    it('should return "good" and "grind coarser" for a slightly slow shot', () => {
      // roastLevel 3, target is 22s. 10% deviation is 2.2s. Time = 24.2s
      const result = calculateSmartDialIn(drinkType, 3, 24);
      expect(result.feedback).toBe("good");
      expect(result.advice).toBe("טחן גס יותר ⬇️");
    });

    it('should return "bad" and "grind finer" for a very fast shot', () => {
      // roastLevel 3, target is 22s. 20% deviation is 4.4s. Time = 17.6s
      const result = calculateSmartDialIn(drinkType, 3, 17);
      expect(result.feedback).toBe("bad");
      expect(result.advice).toBe("טחן דק יותר ⬆️");
    });

    it('should return "bad" and "grind coarser" for a very slow shot', () => {
        // roastLevel 3, target is 22s. 20% deviation is 4.4s. Time = 26.4s
      const result = calculateSmartDialIn(drinkType, 3, 27);
      expect(result.feedback).toBe("bad");
      expect(result.advice).toBe("טחן גס יותר ⬇️");
    });
  });

  // Test cases for Espresso
  describe("Espresso", () => {
    const drinkType: DrinkType = "espresso";

    it("should adjust target time based on roast level", () => {
      // Roast level 1 (light) -> target 28 + (3-1)*2 = 32s
      let result = calculateSmartDialIn(drinkType, 1, 32);
      expect(result.feedback).toBe("perfect");

      // Roast level 5 (dark) -> target 28 + (3-5)*2 = 24s
      result = calculateSmartDialIn(drinkType, 5, 24);
      expect(result.feedback).toBe("perfect");
    });
  });

    // Test cases for Lungo
    describe("Lungo", () => {
        const drinkType: DrinkType = "lungo";

        it("should return 'perfect' for a perfect shot with light roast", () => {
            // roastLevel 1, target is 34 + (3-1)*2 = 38s
            const result = calculateSmartDialIn(drinkType, 1, 38);
            expect(result.feedback).toBe("perfect");
        });

        it("should return 'bad' for a very fast shot with dark roast", () => {
            // roastLevel 5, target is 34 + (3-5)*2 = 30s
            const result = calculateSmartDialIn(drinkType, 5, 20);
            expect(result.feedback).toBe("bad");
        });
    });

    describe("Domain accuracy & taste feedback", () => {
        it("enforces a minimum 20s target time for dark-roast ristretto", () => {
            const result = calculateSmartDialIn("ristretto", 5, 20);
            expect(result.targetTime).toBe(20);
            expect(result.feedback).toBe("perfect");
        });

        it("handles zero or negative time gracefully", () => {
            const result = calculateSmartDialIn("espresso", 3, 0);
            expect(result.feedback).toBe("bad");
            expect(result.actualTime).toBe(0);
        });

        it("calculates flowRate and ratio when dose and yieldGrams are provided", () => {
            const result = calculateSmartDialIn("espresso", 3, 28, { dose: 18, yieldGrams: 36 });
            expect(result.ratio).toBe(2);
            expect(result.flowRate).toBeCloseTo(1.29, 2);
        });

        it("suggests extending ratio/temp when shot is sour despite on-target time", () => {
            const result = calculateSmartDialIn("espresso", 1, 32, { taste: "sour" });
            expect(result.advice).toContain("הארך יחס חליטה");
        });

        it("suggests WDT/prep when channeling is reported", () => {
            const result = calculateSmartDialIn("espresso", 3, 28, { taste: "channeling" });
            expect(result.feedback).toBe("bad");
            expect(result.advice).toContain("WDT");
        });
    });

    describe("getRecipeGuidance", () => {
        it("returns hotter water temp, longer target time, and 1:2.5 ratio for light roast espresso", () => {
            const g = getRecipeGuidance("espresso", 1, 18);
            expect(g.targetTime).toBe(32);
            expect(g.targetRatio).toBe(2.5);
            expect(g.recommendedTemp).toBe("93–94°C");
            expect(g.recommendedYield).toBe(45);
        });

        it("returns cooler water temp and 1:1.5 yield for dark roast ristretto", () => {
            const g = getRecipeGuidance("ristretto", 5, 18);
            expect(g.targetTime).toBe(20);
            expect(g.recommendedTemp).toBe("88–90°C");
            expect(g.recommendedYield).toBe(27);
        });

        it("omits recommendedYield when dose is not provided", () => {
            const g = getRecipeGuidance("lungo", 3);
            expect(g.targetTime).toBe(34);
            expect(g.recommendedTemp).toBe("91–93°C");
            expect(g.recommendedYield).toBeUndefined();
        });

        it("adjusts targetTime gracefully when preInfusionSeconds > 4", () => {
            const res = calculateSmartDialIn("espresso", 3, 32, { preInfusionSeconds: 8 });
            expect(res.targetTime).toBe(32);
            expect(res.feedback).toBe("perfect");
        });
    });
});
