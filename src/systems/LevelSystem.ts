import type { GameMode } from '../types/game';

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
 * Cumulative XP thresholds for levels 1..4:
 * - LV. 1 -> LV. 2: 360 XP
 * - LV. 2 -> LV. 3: +520 XP (880 total)
 * - LV. 3 -> LV. 4: +680 XP (1,560 total)
 * - LV. 4 -> LV. 5+ (Endless): +850 XP per additional level
 */
export const LEVEL_XP_THRESHOLDS: readonly number[] = [0, 360, 880, 1560];
export const ENDLESS_LEVEL_XP_STEP = 850;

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

  for (let i = 0; i < LEVEL_XP_THRESHOLDS.length - 1; i++) {
    const start = LEVEL_XP_THRESHOLDS[i];
    const next = LEVEL_XP_THRESHOLDS[i + 1];
    if (safeXp < next) {
      const currentLevelXp = safeXp - start;
      const xpForNextLevel = next - start;
      const ratio = Math.min(1, Math.max(0, currentLevelXp / xpForNextLevel));
      return {
        level: i + 1,
        currentLevelXp,
        xpForNextLevel,
        ratio,
      };
    }
  }

  const endlessBase = LEVEL_XP_THRESHOLDS[LEVEL_XP_THRESHOLDS.length - 1];
  const overflow = safeXp - endlessBase;
  const extraLevels = Math.floor(overflow / ENDLESS_LEVEL_XP_STEP);
  const currentLevelXp = overflow - extraLevels * ENDLESS_LEVEL_XP_STEP;
  const ratio = Math.min(1, Math.max(0, currentLevelXp / ENDLESS_LEVEL_XP_STEP));

  return {
    level: LEVEL_XP_THRESHOLDS.length + extraLevels,
    currentLevelXp,
    xpForNextLevel: ENDLESS_LEVEL_XP_STEP,
    ratio,
  };
}

/**
 * Returns the restaurant background & counter occlusion geometry for the given mode and level.
 */
export function getRestaurantForModeAndLevel(
  mode: GameMode,
  level: number,
): RestaurantStageConfig {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));

  if (safeLevel === 1) {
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

  if (safeLevel === 2) {
    return {
      bgKey: 'bg-kopitiam-lv2',
      restaurantName: 'NYONYA KOPITIAM',
      shortName: 'NYONYA KOPITIAM',
      chefY: 134,
      throwOriginY: 144,
      counterCropY: 152,
      counterCropH: 52,
      newHazardLabel: 'GRENADES',
    };
  }

  if (safeLevel === 3) {
    return {
      bgKey: 'bg-hawker-lv3',
      restaurantName: 'JALAN ALOR HAWKER',
      shortName: 'JALAN ALOR',
      chefY: 148,
      throwOriginY: 158,
      counterCropY: 166,
      counterCropH: 52,
      newHazardLabel: 'ROCKETS',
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
    newHazardLabel: safeLevel === 4 ? 'FLAMING WOKS' : null,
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
 * Levels 5+ keep Master Sifu with gently capped endless scaling.
 */
export function getLevelConfig(level: number, mode: GameMode = 'mamak'): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  const restaurant = getRestaurantForModeAndLevel(mode, safeLevel);
  if (safeLevel <= CHEF_TIERS.length) {
    return {
      level: safeLevel,
      ...CHEF_TIERS[safeLevel - 1],
      restaurant,
    };
  }

  const extra = safeLevel - 4;
  const sifu = CHEF_TIERS[3];
  return {
    level: safeLevel,
    chefKey: sifu.chefKey,
    chefName: sifu.chefName,
    title: sifu.title,
    throwIntervalFactor: Number(Math.max(0.6, sifu.throwIntervalFactor - extra * 0.04).toFixed(4)),
    doubleThrowChance: Number(Math.min(0.45, sifu.doubleThrowChance + extra * 0.03).toFixed(4)),
    spreadFactor: Number(Math.min(1.45, sifu.spreadFactor + extra * 0.02).toFixed(4)),
    paceSpeedFactor: Number(Math.min(1.55, sifu.paceSpeedFactor + extra * 0.04).toFixed(4)),
    newDishLabel: null,
    restaurant,
  };
}
