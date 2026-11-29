export type ChefKey = 'chef' | 'chef-leha' | 'chef-raju' | 'chef-sifu';

export const CHEF_KEYS: readonly ChefKey[] = [
  'chef',
  'chef-leha',
  'chef-raju',
  'chef-sifu',
];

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
 * Computes the player's current seamless mid-run level from score & survival time.
 * - LV. 1: default start
 * - LV. 2: score >= 400 OR elapsedSeconds >= 28
 * - LV. 3: score >= 1000 OR elapsedSeconds >= 60
 * - LV. 4: score >= 1800 OR elapsedSeconds >= 95
 * - LV. 5+: every +1000 pts beyond 1800 OR every +45s beyond 95s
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
 * Returns the chef identity, throw modifiers, and dish unlock metadata for a given level.
 * Levels 5+ keep Master Sifu with gently capped endless scaling.
 */
export function getLevelConfig(level: number): LevelConfig {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  if (safeLevel <= CHEF_TIERS.length) {
    return {
      level: safeLevel,
      ...CHEF_TIERS[safeLevel - 1],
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
  };
}
