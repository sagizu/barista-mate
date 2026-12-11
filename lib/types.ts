
import { DialInFeedback, DrinkType, TasteFeedback } from "./dial-in";

export type RoastLevel = 1 | 2 | 3 | 4 | 5;

export interface Roastery {
  id: string;
  name: string;
  isFromStaticList: boolean;
}

export interface DialInRecord {
  id?: string;
  drinkType: DrinkType;
  roastLevel: number;
  time: number;
  targetTime: number;
  feedback: DialInFeedback;
  advice: string;
  grindSetting?: string;
  grinderName?: string;
  dose?: number;
  yieldGrams?: number;
  preInfusionSeconds?: number;
  tasteFeedback?: TasteFeedback;
  beanId?: string | null;
  createdAt: string;
}

export interface BestRecipe {
  drinkType: DrinkType;
  grindSetting?: string | null;
  grinderName?: string | null;
  dose?: number | null;
  yieldGrams?: number | null;
  time?: number | null;
}

export interface SavedBean {
  id: string;
  roasterName: string;
  beanName: string;
  isTestData?: boolean;
  grindSetting?: string | null;
  grinderName?: string | null;
  roastLevel?: RoastLevel | null;
  beanDescription?: string | null;
  /** Flavor profile tags (multiple) */
  flavorTags?: string[];
  pricePaid?: number | null;
  bagWeightGrams?: number | null;
  pricePerKilo?: number | null;
  createdAt: string;
  openedDate?: string;
  roastDate?: string | null;
  dose?: number;
  rating?: number | null;
  imageUrl?: string | null;
  bestRecipe?: BestRecipe | null;
  remainingGrams?: number | null;
  wouldBuyAgain?: boolean | null;
}

export interface MaintenanceDates {
  lastGroupHeadCleaning?: string;
  lastBackflush?: string;
  lastDescaling?: string;
  waterFilterLastChanged?: string;
}

export interface GeneralSettings {
  machineName?: string;
  grinderName?: string;
  activeBeanId?: string | null;
  activeBeanOpenedDate?: string;
}
