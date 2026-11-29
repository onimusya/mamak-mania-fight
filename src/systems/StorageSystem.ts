import type { GameMode } from '../types/game';
import {
  type CharacterId,
  DEFAULT_CHARACTER_ID,
  isCharacterUnlocked,
  sanitizeCharacterId,
} from './CharacterSystem';
import {
  DEFAULT_PLAYER_NAME,
  insertLeaderboardEntry,
  MAX_LEADERBOARD_ENTRIES,
  qualifiesForLeaderboard as qualifiesLeaderboardList,
  sanitizeInitials,
} from './ProgressionSystem';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LeaderboardEntry {
  initials: string;
  score: number;
  timeSeconds: number;
}

export interface ProgressionStats {
  bossWavesSurvived: number;
  feverTriggers: number;
  pasarMalamRuns: number;
}

export type ProgressionStatKey = keyof ProgressionStats;

export interface SaveData {
  bestScores: Record<GameMode, number>;
  pasarMalamUnlocked: boolean;
  muted: boolean;
  dishCounts: Record<string, number>;
  stats: ProgressionStats;
  unlockedBadges: string[];
  leaderboards: Record<GameMode, LeaderboardEntry[]>;
  lastInitials: string;
  selectedCharacter: CharacterId;
  storySeen: Record<GameMode, boolean>;
}

const STORAGE_KEY = 'mamak_mania_save_v1';

export function createDefaultSaveData(): SaveData {
  return {
    bestScores: {
      mamak: 0,
      'pasar-malam': 0,
    },
    pasarMalamUnlocked: false,
    muted: false,
    dishCounts: {},
    stats: {
      bossWavesSurvived: 0,
      feverTriggers: 0,
      pasarMalamRuns: 0,
    },
    unlockedBadges: [],
    leaderboards: {
      mamak: [],
      'pasar-malam': [],
    },
    lastInitials: DEFAULT_PLAYER_NAME,
    selectedCharacter: DEFAULT_CHARACTER_ID,
    storySeen: {
      mamak: false,
      'pasar-malam': false,
    },
  };
}

export function shouldUnlockPasarMalam(score: number, elapsedSeconds: number): boolean {
  return score >= 1000 || elapsedSeconds >= 60;
}

function resolveBrowserStorage(): StorageLike | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const testKey = '__mamak_test__';
      globalThis.localStorage.setItem(testKey, '1');
      globalThis.localStorage.removeItem(testKey);
      return globalThis.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export class StorageSystem {
  private readonly storage: StorageLike | null;
  private memoryFallback: SaveData = createDefaultSaveData();

  constructor(storage?: StorageLike | null) {
    this.storage = storage === undefined ? resolveBrowserStorage() : storage;
  }

  load(): SaveData {
    if (!this.storage) {
      return this.clone(this.memoryFallback);
    }

    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) {
        return createDefaultSaveData();
      }
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return this.normalize(parsed);
    } catch {
      return createDefaultSaveData();
    }
  }

  save(data: SaveData): void {
    const normalized = this.normalize(data);

    this.memoryFallback = this.clone(normalized);
    if (!this.storage) {
      return;
    }

    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore quota or privacy mode errors gracefully.
    }
  }

  getBestScore(mode: GameMode): number {
    return this.load().bestScores[mode];
  }

  recordScore(mode: GameMode, score: number): { bestScore: number; isNewBest: boolean } {
    const safeScore = this.toSafeNonNegativeInt(score);
    const data = this.load();
    const prevBest = data.bestScores[mode];
    const isNewBest = safeScore > prevBest;
    if (isNewBest) {
      data.bestScores[mode] = safeScore;
      this.save(data);
    }
    return {
      bestScore: Math.max(prevBest, safeScore),
      isNewBest,
    };
  }

  isPasarMalamUnlocked(): boolean {
    return this.load().pasarMalamUnlocked;
  }

  unlockPasarMalam(): boolean {
    const data = this.load();
    const wasUnlocked = data.pasarMalamUnlocked;
    if (!wasUnlocked) {
      data.pasarMalamUnlocked = true;
      this.save(data);
    }
    return !wasUnlocked;
  }

  isMuted(): boolean {
    return this.load().muted;
  }

  setMuted(muted: boolean): void {
    const data = this.load();
    data.muted = Boolean(muted);
    this.save(data);
  }

  getDishCounts(): Record<string, number> {
    return { ...this.load().dishCounts };
  }

  incrementDishCount(key: string, amount = 1): SaveData {
    const data = this.load();
    const inc = this.toSafeNonNegativeInt(amount);
    if (key && inc > 0) {
      data.dishCounts[key] = (data.dishCounts[key] ?? 0) + inc;
      this.save(data);
    }
    return data;
  }

  getStats(): ProgressionStats {
    return { ...this.load().stats };
  }

  incrementStat(stat: ProgressionStatKey, amount = 1): SaveData {
    const data = this.load();
    const inc = this.toSafeNonNegativeInt(amount);
    if (inc > 0) {
      data.stats[stat] = (data.stats[stat] ?? 0) + inc;
      this.save(data);
    }
    return data;
  }

  getUnlockedBadges(): string[] {
    return [...this.load().unlockedBadges];
  }

  unlockBadges(badgeIds: readonly string[]): string[] {
    if (badgeIds.length === 0) {
      return [];
    }
    const data = this.load();
    const newlyAdded: string[] = [];
    for (const id of badgeIds) {
      if (id && !data.unlockedBadges.includes(id)) {
        data.unlockedBadges.push(id);
        newlyAdded.push(id);
      }
    }
    if (newlyAdded.length > 0) {
      this.save(data);
    }
    return newlyAdded;
  }

  getLeaderboard(mode: GameMode): LeaderboardEntry[] {
    return this.load().leaderboards[mode].map((entry) => ({ ...entry }));
  }

  qualifiesForLeaderboard(mode: GameMode, score: number): boolean {
    return qualifiesLeaderboardList(this.load().leaderboards[mode], score);
  }

  addLeaderboardEntry(
    mode: GameMode,
    entry: LeaderboardEntry,
  ): { entries: LeaderboardEntry[]; rank: number } {
    const data = this.load();
    const sanitizedEntry: LeaderboardEntry = {
      initials: sanitizeInitials(entry.initials),
      score: this.toSafeNonNegativeInt(entry.score),
      timeSeconds: this.toSafeNonNegativeInt(entry.timeSeconds),
    };

    const nextEntries = insertLeaderboardEntry(data.leaderboards[mode], sanitizedEntry);
    data.leaderboards[mode] = nextEntries;
    data.lastInitials = sanitizedEntry.initials;
    this.save(data);

    const idx = nextEntries.findIndex(
      (item) =>
        item.initials === sanitizedEntry.initials &&
        item.score === sanitizedEntry.score &&
        item.timeSeconds === sanitizedEntry.timeSeconds,
    );

    return {
      entries: nextEntries.map((item) => ({ ...item })),
      rank: idx >= 0 ? idx + 1 : -1,
    };
  }

  getLastInitials(): string {
    return this.load().lastInitials;
  }

  setLastInitials(initials: string): void {
    const data = this.load();
    data.lastInitials = sanitizeInitials(initials);
    this.save(data);
  }

  getPlayerName(): string {
    return this.getLastInitials();
  }

  setPlayerName(name: string): string {
    const sanitized = sanitizeInitials(name);
    this.setLastInitials(sanitized);
    return sanitized;
  }

  getSelectedCharacter(): CharacterId {
    const data = this.load();
    if (isCharacterUnlocked(data.selectedCharacter, data)) {
      return data.selectedCharacter;
    }
    return DEFAULT_CHARACTER_ID;
  }

  setSelectedCharacter(id: CharacterId): boolean {
    if (id !== 'customer' && id !== 'anep' && id !== 'uncle') {
      return false;
    }
    const data = this.load();
    if (!isCharacterUnlocked(id, data)) {
      return false;
    }
    data.selectedCharacter = id;
    this.save(data);
    return true;
  }

  hasSeenStory(mode: GameMode): boolean {
    return Boolean(this.load().storySeen[mode]);
  }

  markStorySeen(mode: GameMode): void {
    const data = this.load();
    if (!data.storySeen[mode]) {
      data.storySeen[mode] = true;
      this.save(data);
    }
  }

  private normalize(parsed: Partial<SaveData> | null | undefined): SaveData {
    const defaults = createDefaultSaveData();
    if (!parsed || typeof parsed !== 'object') {
      return defaults;
    }

    const dishCounts: Record<string, number> = {};
    if (parsed.dishCounts && typeof parsed.dishCounts === 'object') {
      for (const [k, v] of Object.entries(parsed.dishCounts)) {
        const safeCount = this.toSafeNonNegativeInt(v);
        if (k && safeCount > 0) {
          dishCounts[k] = safeCount;
        }
      }
    }

    const unlockedSet = new Set<string>();
    if (Array.isArray(parsed.unlockedBadges)) {
      for (const id of parsed.unlockedBadges) {
        if (typeof id === 'string' && id.trim().length > 0) {
          unlockedSet.add(id);
        }
      }
    }

    return {
      bestScores: {
        mamak: this.toSafeNonNegativeInt(parsed.bestScores?.mamak),
        'pasar-malam': this.toSafeNonNegativeInt(parsed.bestScores?.['pasar-malam']),
      },
      pasarMalamUnlocked: Boolean(parsed.pasarMalamUnlocked ?? defaults.pasarMalamUnlocked),
      muted: Boolean(parsed.muted ?? defaults.muted),
      dishCounts,
      stats: {
        bossWavesSurvived: this.toSafeNonNegativeInt(parsed.stats?.bossWavesSurvived),
        feverTriggers: this.toSafeNonNegativeInt(parsed.stats?.feverTriggers),
        pasarMalamRuns: this.toSafeNonNegativeInt(parsed.stats?.pasarMalamRuns),
      },
      unlockedBadges: Array.from(unlockedSet),
      leaderboards: {
        mamak: this.normalizeLeaderboard(parsed.leaderboards?.mamak),
        'pasar-malam': this.normalizeLeaderboard(parsed.leaderboards?.['pasar-malam']),
      },
      lastInitials:
        typeof parsed.lastInitials === 'string' && parsed.lastInitials.trim().length > 0
          ? sanitizeInitials(parsed.lastInitials)
          : defaults.lastInitials,
      selectedCharacter: sanitizeCharacterId(parsed.selectedCharacter),
      storySeen: {
        mamak: Boolean(parsed.storySeen?.mamak ?? defaults.storySeen.mamak),
        'pasar-malam': Boolean(
          parsed.storySeen?.['pasar-malam'] ?? defaults.storySeen['pasar-malam'],
        ),
      },
    };
  }

  private normalizeLeaderboard(raw: unknown): LeaderboardEntry[] {
    if (!Array.isArray(raw)) {
      return [];
    }
    const valid: LeaderboardEntry[] = [];
    for (const item of raw) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const candidate = item as Partial<LeaderboardEntry>;
      const score = this.toSafeNonNegativeInt(candidate.score);
      if (score <= 0) {
        continue;
      }
      valid.push({
        initials: sanitizeInitials(
          typeof candidate.initials === 'string' ? candidate.initials : DEFAULT_PLAYER_NAME,
        ),
        score,
        timeSeconds: this.toSafeNonNegativeInt(candidate.timeSeconds),
      });
    }
    return valid
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : b.timeSeconds - a.timeSeconds))
      .slice(0, MAX_LEADERBOARD_ENTRIES);
  }

  private toSafeNonNegativeInt(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      return 0;
    }
    return Math.floor(value);
  }

  private clone(data: SaveData): SaveData {
    return {
      bestScores: {
        mamak: data.bestScores.mamak,
        'pasar-malam': data.bestScores['pasar-malam'],
      },
      pasarMalamUnlocked: data.pasarMalamUnlocked,
      muted: data.muted,
      dishCounts: { ...data.dishCounts },
      stats: {
        bossWavesSurvived: data.stats.bossWavesSurvived,
        feverTriggers: data.stats.feverTriggers,
        pasarMalamRuns: data.stats.pasarMalamRuns,
      },
      unlockedBadges: [...data.unlockedBadges],
      leaderboards: {
        mamak: data.leaderboards.mamak.map((e) => ({ ...e })),
        'pasar-malam': data.leaderboards['pasar-malam'].map((e) => ({ ...e })),
      },
      lastInitials: data.lastInitials,
      selectedCharacter: data.selectedCharacter,
      storySeen: {
        mamak: data.storySeen.mamak,
        'pasar-malam': data.storySeen['pasar-malam'],
      },
    };
  }
}

export const storageSystem = new StorageSystem();
