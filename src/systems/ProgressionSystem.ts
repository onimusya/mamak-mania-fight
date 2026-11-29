import type { LeaderboardEntry, SaveData } from './StorageSystem';

export const MAX_LEADERBOARD_ENTRIES = 5;
export const MAX_PLAYER_NAME_LENGTH = 8;
export const DEFAULT_PLAYER_NAME = 'PLAYER';

export interface CollectibleDishDef {
  key: string;
  name: string;
}

export const COLLECTIBLE_DISHES: readonly CollectibleDishDef[] = [
  { key: 'roti-canai', name: 'ROTI CANAI' },
  { key: 'nasi-lemak', name: 'NASI LEMAK' },
  { key: 'satay', name: 'SATAY' },
  { key: 'karipap', name: 'KARIPAP' },
  { key: 'teh-tarik', name: 'TEH TARIK' },
  { key: 'milo-dino', name: 'MILO DINO' },
  { key: 'kopi-o', name: 'KOPI O' },
  { key: 'ramly-burger', name: 'RAMLY BURGER' },
  { key: 'apam-balik', name: 'APAM BALIK' },
  { key: 'cendol', name: 'CENDOL' },
  { key: 'keropok-lekor', name: 'KEROPOK LEKOR' },
  { key: 'kuih-lapis', name: 'KUIH LAPIS' },
  { key: 'roti-tissue', name: 'ROTI TISSUE' },
  { key: 'char-kway-teow', name: 'CHAR KWAY TEOW' },
];

export type AchievementId =
  | 'roti-master'
  | 'teh-tarik-legend'
  | 'amuk-survivor'
  | 'sambal-hero'
  | 'pasar-explorer'
  | 'mamak-tauke';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  target: number;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'roti-master',
    title: 'ROTI MASTER',
    description: 'Catch 10 Roti Canai',
    target: 10,
  },
  {
    id: 'teh-tarik-legend',
    title: 'TARIK LEGEND',
    description: 'Catch 5 Teh Tarik',
    target: 5,
  },
  {
    id: 'amuk-survivor',
    title: 'AMUK SURVIVOR',
    description: 'Survive 3 Angry Chefs',
    target: 3,
  },
  {
    id: 'sambal-hero',
    title: 'SAMBAL HERO',
    description: 'Trigger Sambal Fever',
    target: 1,
  },
  {
    id: 'pasar-explorer',
    title: 'PASAR EXPLORER',
    description: 'Play Pasar Malam mode',
    target: 1,
  },
  {
    id: 'mamak-tauke',
    title: 'MAMAK TAUKE',
    description: 'Score 1,500+ in 1 run',
    target: 1500,
  },
];

export interface AchievementProgress {
  current: number;
  target: number;
  unlocked: boolean;
}

function getRawAchievementValue(
  id: AchievementId,
  saveData: SaveData,
  currentRunScore = 0,
): number {
  switch (id) {
    case 'roti-master':
      return Math.max(0, Math.floor(saveData.dishCounts['roti-canai'] ?? 0));
    case 'teh-tarik-legend':
      return Math.max(0, Math.floor(saveData.dishCounts['teh-tarik'] ?? 0));
    case 'amuk-survivor':
      return Math.max(0, Math.floor(saveData.stats.bossWavesSurvived ?? 0));
    case 'sambal-hero':
      return Math.max(0, Math.floor(saveData.stats.feverTriggers ?? 0));
    case 'pasar-explorer':
      return Math.max(0, Math.floor(saveData.stats.pasarMalamRuns ?? 0));
    case 'mamak-tauke': {
      const bestSaved = Math.max(
        saveData.bestScores.mamak ?? 0,
        saveData.bestScores['pasar-malam'] ?? 0,
      );
      return Math.max(0, Math.floor(Math.max(bestSaved, currentRunScore)));
    }
  }
}

export function getAchievementProgress(
  def: AchievementDef,
  saveData: SaveData,
  currentRunScore = 0,
): AchievementProgress {
  const raw = getRawAchievementValue(def.id, saveData, currentRunScore);
  const unlocked = saveData.unlockedBadges.includes(def.id) || raw >= def.target;
  const current = Math.min(def.target, unlocked ? Math.max(raw, def.target) : raw);
  return {
    current,
    target: def.target,
    unlocked,
  };
}

export function evaluateNewBadges(
  saveData: SaveData,
  currentRunScore = 0,
): AchievementDef[] {
  const newlyUnlocked: AchievementDef[] = [];
  for (const def of ACHIEVEMENTS) {
    if (saveData.unlockedBadges.includes(def.id)) {
      continue;
    }
    const raw = getRawAchievementValue(def.id, saveData, currentRunScore);
    if (raw >= def.target) {
      newlyUnlocked.push(def);
    }
  }
  return newlyUnlocked;
}

export function sanitizeInitials(raw: string): string {
  const cleaned = (raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, MAX_PLAYER_NAME_LENGTH);
  return cleaned.length > 0 ? cleaned : DEFAULT_PLAYER_NAME;
}

export const sanitizePlayerName = sanitizeInitials;

export function qualifiesForLeaderboard(
  entries: readonly LeaderboardEntry[],
  score: number,
): boolean {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return false;
  }
  const safeScore = Math.floor(score);
  if (safeScore <= 0) {
    return false;
  }
  if (entries.length < MAX_LEADERBOARD_ENTRIES) {
    return true;
  }
  const sorted = [...entries].sort((a, b) => b.score - a.score);
  return safeScore > sorted[MAX_LEADERBOARD_ENTRIES - 1].score;
}

export function insertLeaderboardEntry(
  entries: readonly LeaderboardEntry[],
  entry: LeaderboardEntry,
): LeaderboardEntry[] {
  const normalizedEntry: LeaderboardEntry = {
    initials: sanitizeInitials(entry.initials),
    score: Math.max(0, Math.floor(Number.isFinite(entry.score) ? entry.score : 0)),
    timeSeconds: Math.max(0, Math.floor(Number.isFinite(entry.timeSeconds) ? entry.timeSeconds : 0)),
  };

  const normalizedExisting = entries.map((item) => ({
    initials: sanitizeInitials(item.initials),
    score: Math.max(0, Math.floor(Number.isFinite(item.score) ? item.score : 0)),
    timeSeconds: Math.max(0, Math.floor(Number.isFinite(item.timeSeconds) ? item.timeSeconds : 0)),
  }));

  return [...normalizedExisting, normalizedEntry]
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return b.timeSeconds - a.timeSeconds;
    })
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}
