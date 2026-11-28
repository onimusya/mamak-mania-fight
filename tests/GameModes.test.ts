import { describe, expect, it } from 'vitest';
import {
  getFoodsForMode,
  getHazardForMode,
  MAMAK_FOODS,
  MAMAK_HAZARD,
  PASAR_MALAM_FOODS,
  PASAR_MALAM_HAZARD,
} from '../src/types/game';
import {
  shouldUnlockPasarMalam,
  type StorageLike,
  StorageSystem,
} from '../src/systems/StorageSystem';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe('GameModes food & hazard roster', () => {
  it('returns Mamak Stall foods and bomb hazard for mamak mode', () => {
    const foods = getFoodsForMode('mamak');
    expect(foods).toEqual(MAMAK_FOODS);
    expect(foods.map((f) => f.key)).toEqual(['roti-canai', 'nasi-lemak', 'satay', 'karipap']);

    const hazard = getHazardForMode('mamak');
    expect(hazard).toEqual(MAMAK_HAZARD);
    expect(hazard.key).toBe('bomb');
    expect(hazard.kind).toBe('hazard');
  });

  it('returns Pasar Malam foods with expected points and mercun hazard for pasar-malam mode', () => {
    const foods = getFoodsForMode('pasar-malam');
    expect(foods).toEqual(PASAR_MALAM_FOODS);
    expect(foods.map((f) => [f.key, f.points])).toEqual([
      ['ramly-burger', 35],
      ['apam-balik', 30],
      ['cendol', 50],
      ['keropok-lekor', 25],
    ]);

    const hazard = getHazardForMode('pasar-malam');
    expect(hazard).toEqual(PASAR_MALAM_HAZARD);
    expect(hazard.key).toBe('mercun');
    expect(hazard.kind).toBe('hazard');
  });
});

describe('Pasar Malam unlock & per-mode high score persistence', () => {
  it('persists Pasar Malam unlock across separate StorageSystem instances', () => {
    const backend = createMemoryStorage();
    const sessionA = new StorageSystem(backend);

    expect(sessionA.isPasarMalamUnlocked()).toBe(false);
    expect(shouldUnlockPasarMalam(1000, 22)).toBe(true);
    expect(sessionA.unlockPasarMalam()).toBe(true);
    expect(sessionA.isPasarMalamUnlocked()).toBe(true);

    // Simulate reload with a fresh StorageSystem instance on the same backend
    const sessionB = new StorageSystem(backend);
    expect(sessionB.isPasarMalamUnlocked()).toBe(true);
    expect(sessionB.unlockPasarMalam()).toBe(false);
  });

  it('tracks separate high scores per mode across separate StorageSystem instances', () => {
    const backend = createMemoryStorage();
    const sessionA = new StorageSystem(backend);

    expect(sessionA.recordScore('mamak', 1250)).toEqual({ bestScore: 1250, isNewBest: true });
    expect(sessionA.recordScore('pasar-malam', 940)).toEqual({ bestScore: 940, isNewBest: true });
    expect(sessionA.recordScore('pasar-malam', 600)).toEqual({ bestScore: 940, isNewBest: false });

    const sessionB = new StorageSystem(backend);
    expect(sessionB.getBestScore('mamak')).toBe(1250);
    expect(sessionB.getBestScore('pasar-malam')).toBe(940);

    expect(sessionB.recordScore('pasar-malam', 1500)).toEqual({ bestScore: 1500, isNewBest: true });
    expect(sessionB.getBestScore('mamak')).toBe(1250);
    expect(sessionB.getBestScore('pasar-malam')).toBe(1500);
  });
});
