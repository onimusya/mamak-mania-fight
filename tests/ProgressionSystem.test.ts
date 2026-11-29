import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  COLLECTIBLE_DISHES,
  evaluateNewBadges,
  getAchievementProgress,
  insertLeaderboardEntry,
  qualifiesForLeaderboard,
  sanitizeInitials,
} from '../src/systems/ProgressionSystem';
import {
  createDefaultSaveData,
  type LeaderboardEntry,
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

describe('ProgressionSystem helpers', () => {
  it('defines all 14 collectible dishes and 6 achievements', () => {
    expect(COLLECTIBLE_DISHES).toHaveLength(14);
    const keys = COLLECTIBLE_DISHES.map((d) => d.key);
    expect(keys).toEqual([
      'roti-canai',
      'nasi-lemak',
      'satay',
      'karipap',
      'teh-tarik',
      'milo-dino',
      'kopi-o',
      'ramly-burger',
      'apam-balik',
      'cendol',
      'keropok-lekor',
      'kuih-lapis',
      'roti-tissue',
      'char-kway-teow',
    ]);
    expect(ACHIEVEMENTS).toHaveLength(6);
  });

  it('sanitizes player names up to 8 uppercase alphanumeric characters', () => {
    expect(sanitizeInitials('klm')).toBe('KLM');
    expect(sanitizeInitials('a1!b')).toBe('A1B');
    expect(sanitizeInitials('')).toBe('PLAYER');
    expect(sanitizeInitials('   ')).toBe('PLAYER');
    expect(sanitizeInitials('malaysia99')).toBe('MALAYSIA');
    expect(sanitizeInitials('z-9')).toBe('Z9');
  });

  it('determines leaderboard qualification accurately', () => {
    expect(qualifiesForLeaderboard([], 0)).toBe(false);
    expect(qualifiesForLeaderboard([], -50)).toBe(false);
    expect(qualifiesForLeaderboard([], 10)).toBe(true);

    const fourEntries: LeaderboardEntry[] = [
      { initials: 'AAA', score: 900, timeSeconds: 50 },
      { initials: 'BBB', score: 700, timeSeconds: 40 },
      { initials: 'CCC', score: 500, timeSeconds: 30 },
      { initials: 'DDD', score: 300, timeSeconds: 20 },
    ];
    expect(qualifiesForLeaderboard(fourEntries, 1)).toBe(true);

    const fiveEntries: LeaderboardEntry[] = [
      ...fourEntries,
      { initials: 'EEE', score: 200, timeSeconds: 15 },
    ];
    expect(qualifiesForLeaderboard(fiveEntries, 200)).toBe(false);
    expect(qualifiesForLeaderboard(fiveEntries, 199)).toBe(false);
    expect(qualifiesForLeaderboard(fiveEntries, 201)).toBe(true);
  });

  it('inserts leaderboard entries sorted descending and capped at top 5', () => {
    let entries: LeaderboardEntry[] = [];
    const samples: LeaderboardEntry[] = [
      { initials: 'one', score: 300, timeSeconds: 25 },
      { initials: 'two', score: 900, timeSeconds: 55 },
      { initials: 'thr', score: 150, timeSeconds: 12 },
      { initials: 'fou', score: 1200, timeSeconds: 65 },
      { initials: 'fiv', score: 600, timeSeconds: 40 },
      { initials: 'six', score: 750, timeSeconds: 45 },
      { initials: 'tie', score: 750, timeSeconds: 52 },
    ];

    for (const s of samples) {
      entries = insertLeaderboardEntry(entries, s);
    }

    expect(entries).toHaveLength(5);
    expect(entries.map((e) => `${e.initials}:${e.score}:${e.timeSeconds}`)).toEqual([
      'FOU:1200:65',
      'TWO:900:55',
      'TIE:750:52',
      'SIX:750:45',
      'FIV:600:40',
    ]);
  });
});

describe('Achievements evaluation and progress', () => {
  it('unlocks all 6 achievements when requirements are met and skips already unlocked ones', () => {
    const data = createDefaultSaveData();
    expect(evaluateNewBadges(data, 0)).toEqual([]);

    // 1. Roti Master (10 Roti Canai)
    data.dishCounts['roti-canai'] = 9;
    expect(evaluateNewBadges(data, 0)).toEqual([]);
    const rotiDef = ACHIEVEMENTS.find((a) => a.id === 'roti-master')!;
    expect(getAchievementProgress(rotiDef, data)).toEqual({
      current: 9,
      target: 10,
      unlocked: false,
    });

    data.dishCounts['roti-canai'] = 10;
    expect(evaluateNewBadges(data, 0).map((b) => b.id)).toEqual(['roti-master']);
    expect(getAchievementProgress(rotiDef, data)).toEqual({
      current: 10,
      target: 10,
      unlocked: true,
    });
    data.unlockedBadges.push('roti-master');
    expect(evaluateNewBadges(data, 0)).toEqual([]);

    // 2. Tarik Legend (5 Teh Tarik)
    data.dishCounts['teh-tarik'] = 5;
    expect(evaluateNewBadges(data, 0).map((b) => b.id)).toEqual(['teh-tarik-legend']);
    data.unlockedBadges.push('teh-tarik-legend');

    // 3. Amuk Survivor (3 Angry Chef waves)
    data.stats.bossWavesSurvived = 2;
    expect(evaluateNewBadges(data, 0)).toEqual([]);
    data.stats.bossWavesSurvived = 3;
    expect(evaluateNewBadges(data, 0).map((b) => b.id)).toEqual(['amuk-survivor']);
    data.unlockedBadges.push('amuk-survivor');

    // 4. Sambal Hero (1 Fever trigger)
    data.stats.feverTriggers = 1;
    expect(evaluateNewBadges(data, 0).map((b) => b.id)).toEqual(['sambal-hero']);
    data.unlockedBadges.push('sambal-hero');

    // 5. Pasar Explorer (1 Pasar Malam run)
    data.stats.pasarMalamRuns = 1;
    expect(evaluateNewBadges(data, 0).map((b) => b.id)).toEqual(['pasar-explorer']);
    data.unlockedBadges.push('pasar-explorer');

    // 6. Mamak Tauke (1,500+ in one run via currentRunScore)
    expect(evaluateNewBadges(data, 1499)).toEqual([]);
    expect(evaluateNewBadges(data, 1500).map((b) => b.id)).toEqual(['mamak-tauke']);
    const taukeDef = ACHIEVEMENTS.find((a) => a.id === 'mamak-tauke')!;
    expect(getAchievementProgress(taukeDef, data, 1500)).toEqual({
      current: 1500,
      target: 1500,
      unlocked: true,
    });
    data.unlockedBadges.push('mamak-tauke');
    expect(evaluateNewBadges(data, 2000)).toEqual([]);
  });
});

describe('StorageSystem progression persistence', () => {
  it('remains backward-compatible with legacy v1 save JSON', () => {
    const backend = createMemoryStorage();
    backend.setItem(
      'mamak_mania_save_v1',
      JSON.stringify({
        bestScores: { mamak: 777, 'pasar-malam': 222 },
        pasarMalamUnlocked: true,
        muted: true,
      }),
    );

    const store = new StorageSystem(backend);
    const loaded = store.load();
    expect(loaded.bestScores).toEqual({ mamak: 777, 'pasar-malam': 222 });
    expect(loaded.pasarMalamUnlocked).toBe(true);
    expect(loaded.muted).toBe(true);
    expect(loaded.dishCounts).toEqual({});
    expect(loaded.stats).toEqual({
      bossWavesSurvived: 0,
      feverTriggers: 0,
      pasarMalamRuns: 0,
    });
    expect(loaded.unlockedBadges).toEqual([]);
    expect(loaded.leaderboards).toEqual({ mamak: [], 'pasar-malam': [] });
    expect(loaded.lastInitials).toBe('PLAYER');
  });

  it('persists dish counts, stats, badges, player name, and per-mode leaderboards across instances', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    store.incrementDishCount('roti-canai', 4);
    store.incrementDishCount('roti-canai', 6);
    store.incrementDishCount('teh-tarik', 2);
    store.incrementStat('bossWavesSurvived', 2);
    store.incrementStat('feverTriggers', 1);
    store.incrementStat('pasarMalamRuns', 1);

    const addedBadges = store.unlockBadges(['roti-master', 'sambal-hero', 'roti-master']);
    expect(addedBadges).toEqual(['roti-master', 'sambal-hero']);

    const mamakRes = store.addLeaderboardEntry('mamak', {
      initials: 'ali',
      score: 1450,
      timeSeconds: 74,
    });
    expect(mamakRes.rank).toBe(1);

    const pasarRes = store.addLeaderboardEntry('pasar-malam', {
      initials: 'francis88',
      score: 880,
      timeSeconds: 48,
    });
    expect(pasarRes.rank).toBe(1);

    // Reload from same storage backend into a brand-new instance
    const reloaded = new StorageSystem(backend);
    expect(reloaded.getDishCounts()).toEqual({ 'roti-canai': 10, 'teh-tarik': 2 });
    expect(reloaded.getStats()).toEqual({
      bossWavesSurvived: 2,
      feverTriggers: 1,
      pasarMalamRuns: 1,
    });
    expect(reloaded.getUnlockedBadges()).toEqual(['roti-master', 'sambal-hero']);
    expect(reloaded.getPlayerName()).toBe('FRANCIS8');
    expect(reloaded.getLeaderboard('mamak')).toEqual([
      { initials: 'ALI', score: 1450, timeSeconds: 74 },
    ]);
    expect(reloaded.getLeaderboard('pasar-malam')).toEqual([
      { initials: 'FRANCIS8', score: 880, timeSeconds: 48 },
    ]);
  });
});
