import type { GameMode } from '../types/game';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface SaveData {
  bestScores: Record<GameMode, number>;
  pasarMalamUnlocked: boolean;
  muted: boolean;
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
      const defaults = createDefaultSaveData();
      return {
        bestScores: {
          mamak: this.toSafeScore(parsed.bestScores?.mamak),
          'pasar-malam': this.toSafeScore(parsed.bestScores?.['pasar-malam']),
        },
        pasarMalamUnlocked: Boolean(parsed.pasarMalamUnlocked ?? defaults.pasarMalamUnlocked),
        muted: Boolean(parsed.muted ?? defaults.muted),
      };
    } catch {
      return createDefaultSaveData();
    }
  }

  save(data: SaveData): void {
    const normalized: SaveData = {
      bestScores: {
        mamak: this.toSafeScore(data.bestScores.mamak),
        'pasar-malam': this.toSafeScore(data.bestScores['pasar-malam']),
      },
      pasarMalamUnlocked: Boolean(data.pasarMalamUnlocked),
      muted: Boolean(data.muted),
    };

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
    const safeScore = this.toSafeScore(score);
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

  private toSafeScore(value: unknown): number {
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
    };
  }
}

export const storageSystem = new StorageSystem();
