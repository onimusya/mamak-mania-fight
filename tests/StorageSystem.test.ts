import { describe, expect, it } from 'vitest';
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

describe('shouldUnlockPasarMalam', () => {
  it('unlocks when score >= 1000 OR elapsedSeconds >= 60', () => {
    expect(shouldUnlockPasarMalam(999, 59.9)).toBe(false);
    expect(shouldUnlockPasarMalam(1000, 10)).toBe(true);
    expect(shouldUnlockPasarMalam(200, 60)).toBe(true);
    expect(shouldUnlockPasarMalam(1500, 75)).toBe(true);
  });
});

describe('StorageSystem', () => {
  it('handles missing/SSR storage gracefully using in-memory fallback', () => {
    const store = new StorageSystem(null);
    expect(store.getBestScore('mamak')).toBe(0);
    expect(store.isPasarMalamUnlocked()).toBe(false);
    expect(store.isMuted()).toBe(false);

    const res = store.recordScore('mamak', 420);
    expect(res).toEqual({ bestScore: 420, isNewBest: true });
    expect(store.getBestScore('mamak')).toBe(420);

    store.setMuted(true);
    expect(store.isMuted()).toBe(true);
  });

  it('persists separate best scores for mamak and pasar-malam modes', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    expect(store.recordScore('mamak', 350)).toEqual({ bestScore: 350, isNewBest: true });
    expect(store.recordScore('mamak', 200)).toEqual({ bestScore: 350, isNewBest: false });
    expect(store.recordScore('pasar-malam', 800)).toEqual({ bestScore: 800, isNewBest: true });

    // Reload from same storage backend
    const reloaded = new StorageSystem(backend);
    expect(reloaded.getBestScore('mamak')).toBe(350);
    expect(reloaded.getBestScore('pasar-malam')).toBe(800);
  });

  it('persists pasarMalamUnlocked and returns true only on first unlock', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    expect(store.isPasarMalamUnlocked()).toBe(false);
    expect(store.unlockPasarMalam()).toBe(true);
    expect(store.isPasarMalamUnlocked()).toBe(true);
    expect(store.unlockPasarMalam()).toBe(false);

    const reloaded = new StorageSystem(backend);
    expect(reloaded.isPasarMalamUnlocked()).toBe(true);
  });

  it('recovers cleanly from corrupted JSON in storage', () => {
    const backend = createMemoryStorage();
    backend.setItem('mamak_mania_save_v1', '{not valid json');

    const store = new StorageSystem(backend);
    expect(store.getBestScore('mamak')).toBe(0);
    expect(store.isPasarMalamUnlocked()).toBe(false);
    expect(store.isMuted()).toBe(false);
  });
});
