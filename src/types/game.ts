export type GameMode = 'mamak' | 'pasar-malam';

export type ItemKind =
  | 'food'
  | 'bonus'
  | 'hazard'
  | 'cleaner'
  | 'powerup-magnet'
  | 'powerup-heal'
  | 'powerup-slow'
  | 'powerup-bigplate';

export const LEVELS_PER_RESTAURANT = 5;

export function getRestaurantTierForLevel(level: number): number {
  const safeLevel = Math.max(1, Math.floor(Number.isFinite(level) ? level : 1));
  return Math.min(3, Math.floor((safeLevel - 1) / LEVELS_PER_RESTAURANT));
}

export interface FoodDefinition {
  key: string;
  label: string;
  points: number;
  kind: ItemKind;
  bonusCombo: number;
  gravityScale?: number;
  cleanAmount?: number;
}

export interface RunSummary {
  mode: GameMode;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  maxCombo: number;
  elapsedSeconds: number;
  pasarMalamUnlocked: boolean;
  newlyUnlockedPasarMalam: boolean;
  levelReached?: number;
  gameOverReason?: 'lives' | 'dirty';
}

export interface MamakDebugState {
  scene: string;
  mode: GameMode;
  score: number;
  combo: number;
  multiplier: number;
  maxCombo: number;
  lives: number;
  elapsedSeconds: number;
  playerX: number;
  dashReady: boolean;
  activeItems: number;
  paused?: boolean;
  bossState?: string;
  muted?: boolean;
  pasarMalamUnlocked?: boolean;
  magnetActive?: boolean;
  feverActive?: boolean;
  slowTimeActive?: boolean;
  bigPlateActive?: boolean;
  selectedCharacter?: string;
  raining?: boolean;
  vipOrderActive?: boolean;
  oyenActive?: boolean;
  level?: number;
  chefName?: string;
  xp?: number;
  xpRatio?: number;
  restaurantName?: string;
  dirt?: number;
}

declare global {
  interface Window {
    __MAMAK_STATE__?: MamakDebugState;
  }
}

export const NATIVE_WIDTH = 480;
export const NATIVE_HEIGHT = 270;

export const FONT_FAMILY = '"Press Start 2P", monospace';

export const PALETTE = {
  woodOutline: 0x2b1810,
  woodDark: 0x5c321c,
  woodMid: 0x8f563b,
  woodLight: 0xc78a56,
  parchment: 0xf6e7c8,
  parchmentShade: 0xe4cca0,
  goldAccent: 0xf4b41b,
  chiliRed: 0xd93829,
  pandanGreen: 0x4e9f3d,
  pandanDark: 0x357229,
  pandanLight: 0x73c45f,
  indigoDark: 0x261f52,
  indigoMid: 0x3b3175,
  indigoLight: 0x5648a3,
  hex: {
    woodOutline: '#2B1810',
    woodDark: '#5C321C',
    woodMid: '#8F563B',
    woodLight: '#C78A56',
    parchment: '#F6E7C8',
    parchmentShade: '#E4CCA0',
    goldAccent: '#F4B41B',
    chiliRed: '#D93829',
    pandanGreen: '#4E9F3D',
  },
} as const;

export const MAMAK_FOODS: readonly FoodDefinition[] = [
  { key: 'roti-canai', label: 'Roti Canai', points: 20, kind: 'food', bonusCombo: 0, gravityScale: 0.92 },
  { key: 'nasi-lemak', label: 'Nasi Lemak', points: 30, kind: 'food', bonusCombo: 0, gravityScale: 1.0 },
  { key: 'satay', label: 'Satay', points: 40, kind: 'food', bonusCombo: 0, gravityScale: 1.12 },
  { key: 'karipap', label: 'Karipap', points: 25, kind: 'food', bonusCombo: 0, gravityScale: 1.0 },
];

export const MAMAK_HAZARD: FoodDefinition = {
  key: 'bomb',
  label: 'Mamak Bomb',
  points: 0,
  kind: 'hazard',
  bonusCombo: 0,
  gravityScale: 1.04,
};

export const PASAR_MALAM_FOODS: readonly FoodDefinition[] = [
  { key: 'ramly-burger', label: 'Ramly Burger', points: 35, kind: 'food', bonusCombo: 0, gravityScale: 1.0 },
  { key: 'apam-balik', label: 'Apam Balik', points: 30, kind: 'food', bonusCombo: 0, gravityScale: 0.94 },
  { key: 'cendol', label: 'Cendol', points: 50, kind: 'food', bonusCombo: 0, gravityScale: 1.12 },
  { key: 'keropok-lekor', label: 'Keropok Lekor', points: 25, kind: 'food', bonusCombo: 0, gravityScale: 1.04 },
];

export const PASAR_MALAM_HAZARD: FoodDefinition = {
  key: 'mercun',
  label: 'Mercun',
  points: 0,
  kind: 'hazard',
  bonusCombo: 0,
  gravityScale: 1.08,
};

export const GRENADE_HAZARD: FoodDefinition = {
  key: 'grenade',
  label: 'Chili Grenade',
  points: 0,
  kind: 'hazard',
  bonusCombo: 0,
  gravityScale: 1.18,
};

export const ROCKET_HAZARD: FoodDefinition = {
  key: 'rocket',
  label: 'Firework Rocket',
  points: 0,
  kind: 'hazard',
  bonusCombo: 0,
  gravityScale: 1.08,
};

export const FLAMING_WOK_HAZARD: FoodDefinition = {
  key: 'flaming-wok',
  label: 'Flaming Wok',
  points: 0,
  kind: 'hazard',
  bonusCombo: 0,
  gravityScale: 1.06,
};

export const MILO_DINO_DEF: FoodDefinition = {
  key: 'milo-dino',
  label: 'Milo Dinosaur',
  points: 50,
  kind: 'powerup-magnet',
  bonusCombo: 0,
  gravityScale: 0.85,
};

export const KOPI_O_DEF: FoodDefinition = {
  key: 'kopi-o',
  label: 'Kopi O',
  points: 40,
  kind: 'powerup-heal',
  bonusCombo: 0,
  gravityScale: 0.85,
};

export const SLOW_TIME_DEF: FoodDefinition = {
  key: 'slow-time',
  label: 'Slow-Mo Clock',
  points: 45,
  kind: 'powerup-slow',
  bonusCombo: 0,
  gravityScale: 0.85,
};

export const BIG_PLATE_DEF: FoodDefinition = {
  key: 'big-plate',
  label: 'Big Dulang Plate',
  points: 45,
  kind: 'powerup-bigplate',
  bonusCombo: 0,
  gravityScale: 0.85,
};

export const BROOM_DEF: FoodDefinition = {
  key: 'broom',
  label: 'Penyapu Broom',
  points: 35,
  kind: 'cleaner',
  bonusCombo: 0,
  gravityScale: 0.86,
  cleanAmount: 30,
};

export const MOP_BUCKET_DEF: FoodDefinition = {
  key: 'mop-bucket',
  label: 'Mop & Bucket',
  points: 50,
  kind: 'cleaner',
  bonusCombo: 0,
  gravityScale: 0.86,
  cleanAmount: 45,
};

export const DURIAN_DEF: FoodDefinition = {
  key: 'durian',
  label: 'Musang King',
  points: 250,
  kind: 'bonus',
  bonusCombo: 2,
  gravityScale: 0.96,
};

export const KUIH_LAPIS_DEF: FoodDefinition = {
  key: 'kuih-lapis',
  label: 'Kuih Lapis',
  points: 45,
  kind: 'food',
  bonusCombo: 0,
  gravityScale: 0.78,
};

export const ROTI_TISSUE_DEF: FoodDefinition = {
  key: 'roti-tissue',
  label: 'Roti Tissue',
  points: 65,
  kind: 'food',
  bonusCombo: 0,
  gravityScale: 1.18,
};

export const CHAR_KWAY_TEOW_DEF: FoodDefinition = {
  key: 'char-kway-teow',
  label: 'Char Kway Teow',
  points: 80,
  kind: 'food',
  bonusCombo: 0,
  gravityScale: 1.0,
};

export const LEVEL_EXTRA_FOODS: readonly FoodDefinition[] = [
  KUIH_LAPIS_DEF,
  ROTI_TISSUE_DEF,
  CHAR_KWAY_TEOW_DEF,
];

export function getFoodsForMode(mode: GameMode): readonly FoodDefinition[] {
  return mode === 'pasar-malam' ? PASAR_MALAM_FOODS : MAMAK_FOODS;
}

export function getFoodsForModeAndLevel(mode: GameMode, level: number): FoodDefinition[] {
  const tier = getRestaurantTierForLevel(level);
  const foods: FoodDefinition[] = [...getFoodsForMode(mode)];
  if (tier >= 1) {
    foods.push(KUIH_LAPIS_DEF);
  }
  if (tier >= 2) {
    foods.push(ROTI_TISSUE_DEF);
  }
  if (tier >= 3) {
    foods.push(CHAR_KWAY_TEOW_DEF);
  }
  return foods;
}

export function getHazardForMode(mode: GameMode): FoodDefinition {
  return mode === 'pasar-malam' ? PASAR_MALAM_HAZARD : MAMAK_HAZARD;
}

export function getHazardsForModeAndLevel(mode: GameMode, level: number): FoodDefinition[] {
  const tier = getRestaurantTierForLevel(level);
  const hazards: FoodDefinition[] = [getHazardForMode(mode)];
  if (tier >= 1) {
    hazards.push(GRENADE_HAZARD);
  }
  if (tier >= 2) {
    hazards.push(ROCKET_HAZARD);
  }
  if (tier >= 3) {
    hazards.push(FLAMING_WOK_HAZARD);
  }
  return hazards;
}

export function formatTimeMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function setDebugState(partial: Partial<MamakDebugState>): void {
  if (typeof window === 'undefined') {
    return;
  }
  const prev: MamakDebugState = window.__MAMAK_STATE__ ?? {
    scene: 'BootScene',
    mode: 'mamak',
    score: 0,
    combo: 0,
    multiplier: 1,
    maxCombo: 0,
    lives: 3,
    elapsedSeconds: 0,
    playerX: 240,
    dashReady: true,
    activeItems: 0,
  };
  window.__MAMAK_STATE__ = { ...prev, ...partial };
}
