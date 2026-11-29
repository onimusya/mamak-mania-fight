import {
  type GameMode,
  getRestaurantTierForLevel,
  LEVELS_PER_RESTAURANT,
} from '../types/game';

export { getRestaurantTierForLevel, LEVELS_PER_RESTAURANT };

export type ChefKey = 'chef' | 'chef-leha' | 'chef-raju' | 'chef-sifu';

export const CHEF_KEYS: readonly ChefKey[] = [
  'chef',
  'chef-leha',
  'chef-raju',
  'chef-sifu',
];

export const XP_REWARDS = {
  food: 16,
  bonus: 45,
  powerup: 22,
  vipOrder: 85,
  perSecond: 2,
} as const;

/**
 * Smooth XP curve tuned for a 5-level restaurant cadence:
 * - LV. 1 -> LV. 2: 220 XP
 * - LV. 2 -> LV. 3: 280 XP
 * - LV. 3 -> LV. 4: 340 XP
 * - LV. 4 -> LV. 5: 400 XP
 * - LV. 5 -> LV. 6: 460 XP (enters Tier 1: Nyonya Kopitiam!)
 */
export function getXpNeededForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return 220 + (safeLevel - 1) * 60;
}

export interface XpProgress {
  level: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  ratio: number;
}

export interface RestaurantStageConfig {
  bgKey: string;
  restaurantName: string;
  shortName: string;
  chefY: number;
  throwOriginY: number;
  counterCropY: number;
  counterCropH: number;
  newHazardLabel: string | null;
}

export interface ChefTierDef {
  chefKey: ChefKey;
  chefName: string;
  title: string;
  throwIntervalFactor: number;
  doubleThrowChance: number;
  spreadFactor: number;
  paceSpeedFactor: number;
  newDishLabel: string | null;
}

export interface LevelConfig extends ChefTierDef {
  level: number;
  restaurant: RestaurantStageConfig;
}

export const CHEF_TIERS: readonly ChefTierDef[] = [
  {
    chefKey: 'chef',
    chefName: 'PAKCIK ALI',
    title: 'CLASSIC MAMAK',
    throwIntervalFactor: 1.0,
    doubleThrowChance: 0,
    spreadFactor: 1.0,
    paceSpeedFactor: 1.0,
    newDishLabel: null,
  },
  {
    chefKey: 'chef-leha',
    chefName: 'MAKCIK LEHA',
    title: 'KUIH & WOK QUEEN',
    throwIntervalFactor: 0.9,
    doubleThrowChance: 0.22,
    spreadFactor: 1.08,
    paceSpeedFactor: 1.12,
    newDishLabel: 'KUIH LAPIS',
  },
  {
    chefKey: 'chef-raju',
    chefName: 'CHEF RAJU',
    title: 'TARIK ACROBAT',
    throwIntervalFactor: 0.82,
    doubleThrowChance: 0.28,
    spreadFactor: 1.24,
    paceSpeedFactor: 1.24,
    newDishLabel: 'ROTI TISSUE',
  },
  {
    chefKey: 'chef-sifu',
    chefName: 'MASTER SIFU',
    title: 'WOK HEI LEGEND',
    throwIntervalFactor: 0.74,
    doubleThrowChance: 0.35,
    spreadFactor: 1.35,
    paceSpeedFactor: 1.35,
    newDishLabel: 'CHAR KWAY TEOW',
  },
];

/**
 * Deterministic XP-based level & progress bar calculation.
 */
export function getXpProgressForTotal(totalXp: number): XpProgress {
  const safeXp = Math.max(0, Number.isFinite(totalXp) ? totalXp : 0);
  let level = 1;
  let remaining = safeXp;
  let needed = getXpNeededForLevel(level);

  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = getXpNeededForLevel(level);
  }

  const ratio = Math.min(1, Math.max(0, remaining / needed));
  return {
    level,
    currentLevelXp: remaining,
    xpForNextLevel: needed,
    ratio,
  };
}

/**
 * Returns the restaurant background & counter occlusion geometry for the given mode and level.
 * Restaurant advances by tier every 5 levels:
 * - Tier 0 (LV. 1–5): Mamak Stall / Pasar Malam
 * - Tier 1 (LV. 6–10): Nyonya Kopitiam
 * - Tier 2 (LV. 11–15): Jalan Alor Hawker
 * - Tier 3 (LV. 16+): Wok Hei Rooftop
 */
export function getRestaurantForModeAndLevel(
  mode: GameMode,
  level: number,
): RestaurantStageConfig {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const tier = getRestaurantTierForLevel(safeLevel);

  if (tier === 0) {
    if (mode === 'pasar-malam') {
      return {
        bgKey: 'bg-pasar-malam',
        restaurantName: 'PASAR MALAM',
        shortName: 'PASAR MALAM',
        chefY: 68,
        throwOriginY: 78,
        counterCropY: 82,
        counterCropH: 32,
        newHazardLabel: null,
      };
    }
    return {
      bgKey: 'bg-mamak-day',
      restaurantName: 'MAMAK STALL',
      shortName: 'MAMAK STALL',
      chefY: 98,
      throwOriginY: 108,
      counterCropY: 115,
      counterCropH: 48,
      newHazardLabel: null,
    };
  }

  if (tier === 1) {
    return {
      bgKey: 'bg-kopitiam-lv2',
      restaurantName: 'NYONYA KOPITIAM',
      shortName: 'NYONYA KOPITIAM',
      chefY: 134,
      throwOriginY: 144,
      counterCropY: 152,
      counterCropH: 52,
      newHazardLabel: safeLevel === 6 ? 'GRENADES' : null,
    };
  }

  if (tier === 2) {
    return {
      bgKey: 'bg-hawker-lv3',
      restaurantName: 'JALAN ALOR HAWKER',
      shortName: 'JALAN ALOR',
      chefY: 148,
      throwOriginY: 158,
      counterCropY: 166,
      counterCropH: 52,
      newHazardLabel: safeLevel === 11 ? 'ROCKETS' : null,
    };
  }

  return {
    bgKey: 'bg-wokhei-lv4',
    restaurantName: 'WOK HEI ROOFTOP',
    shortName: 'WOK HEI ROOFTOP',
    chefY: 98,
    throwOriginY: 108,
    counterCropY: 115,
    counterCropH: 48,
    newHazardLabel: safeLevel === 16 ? 'FLAMING WOKS' : null,
  };
}

/**
 * Legacy score/time level helper retained for compatibility.
 */
export function computeLevelForProgress(score: number, elapsedSeconds: number): number {
  const safeScore = Math.max(0, Number.isFinite(score) ? score : 0);
  const safeSeconds = Math.max(0, Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0);

  let scoreLevel = 1;
  if (safeScore >= 1800) {
    scoreLevel = 4 + Math.floor((safeScore - 1800) / 1000);
  } else if (safeScore >= 1000) {
    scoreLevel = 3;
  } else if (safeScore >= 400) {
    scoreLevel = 2;
  }

  let timeLevel = 1;
  if (safeSeconds >= 95) {
    timeLevel = 4 + Math.floor((safeSeconds - 95) / 45);
  } else if (safeSeconds >= 60) {
    timeLevel = 3;
  } else if (safeSeconds >= 28) {
    timeLevel = 2;
  }

  return Math.max(scoreLevel, timeLevel);
}

/**
 * Returns the chef identity, throw modifiers, dish unlock metadata, and restaurant stage for a given level.
 * Restaurant & Chef advance every 5 levels (LV. 1, 6, 11, 16) while difficulty scales gently every single level.
 */
export function getLevelConfig(level: number, mode: GameMode = 'mamak'): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const tier = getRestaurantTierForLevel(safeLevel);
  const tierDef = CHEF_TIERS[tier];
  const restaurant = getRestaurantForModeAndLevel(mode, safeLevel);
  const subLevel = safeLevel - 1 - tier * LEVELS_PER_RESTAURANT;

  const doubleStep = tier === 0 ? 0.03 : 0.01;

  return {
    level: safeLevel,
    chefKey: tierDef.chefKey,
    chefName: tierDef.chefName,
    title: tierDef.title,
    throwIntervalFactor: Number(
      Math.max(0.58, tierDef.throwIntervalFactor - subLevel * 0.015).toFixed(4),
    ),
    doubleThrowChance: Number(
      Math.min(0.48, tierDef.doubleThrowChance + subLevel * doubleStep).toFixed(4),
    ),
    spreadFactor: Number(
      Math.min(1.48, tierDef.spreadFactor + subLevel * 0.015).toFixed(4),
    ),
    paceSpeedFactor: Number(
      Math.min(1.58, tierDef.paceSpeedFactor + subLevel * 0.02).toFixed(4),
    ),
    newDishLabel: subLevel === 0 ? tierDef.newDishLabel : null,
    restaurant,
  };
}
