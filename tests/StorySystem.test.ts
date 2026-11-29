import { describe, expect, it } from 'vitest';
import { type StorageLike, StorageSystem } from '../src/systems/StorageSystem';
import { getStoryBeats } from '../src/systems/StorySystem';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

const KNOWN_SHOWCASE_KEYS = new Set([
  'roti-canai',
  'nasi-lemak',
  'satay',
  'karipap',
  'teh-tarik',
  'milo-dino',
  'kopi-o',
  'bomb',
  'durian',
  'oyen',
  'ramly-burger',
  'apam-balik',
  'cendol',
  'keropok-lekor',
  'mercun',
]);

describe('getStoryBeats', () => {
  it('returns 3 valid beats for mamak mode with hero speaker interpolated', () => {
    const beats = getStoryBeats('mamak', 'WAITER ANEP');
    expect(beats).toHaveLength(3);

    for (const beat of beats) {
      expect(beat.speaker.trim().length).toBeGreaterThan(0);
      expect(beat.text.trim().length).toBeGreaterThan(0);
      expect(beat.accentColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(['chef-happy', 'chef-angry', 'hero']).toContain(beat.portrait);
      expect(beat.showcaseKeys.length).toBeGreaterThan(0);
      for (const key of beat.showcaseKeys) {
        expect(KNOWN_SHOWCASE_KEYS.has(key)).toBe(true);
      }
    }

    expect(beats[0].portrait).toBe('chef-happy');
    expect(beats[0].showcaseKeys).toEqual(['roti-canai', 'nasi-lemak', 'satay']);
    expect(beats[0].voiceKey).toBe('voice-story-mamak-1');

    expect(beats[1].speaker).toBe('WAITER ANEP');
    expect(beats[1].portrait).toBe('hero');
    expect(beats[1].showcaseKeys).toEqual(['teh-tarik', 'milo-dino', 'kopi-o']);
    expect(beats[1].voiceKey).toBe('voice-story-mamak-2');

    expect(beats[2].portrait).toBe('chef-angry');
    expect(beats[2].showcaseKeys).toEqual(['bomb', 'durian', 'oyen']);
    expect(beats[2].voiceKey).toBe('voice-story-mamak-3');
  });

  it('returns 2 valid beats for pasar-malam mode', () => {
    const beats = getStoryBeats('pasar-malam', 'BATIK UNCLE');
    expect(beats).toHaveLength(2);

    for (const beat of beats) {
      expect(beat.speaker.trim().length).toBeGreaterThan(0);
      expect(beat.text.trim().length).toBeGreaterThan(0);
      expect(beat.accentColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      for (const key of beat.showcaseKeys) {
        expect(KNOWN_SHOWCASE_KEYS.has(key)).toBe(true);
      }
    }

    expect(beats[0].portrait).toBe('chef-happy');
    expect(beats[0].showcaseKeys).toEqual([
      'ramly-burger',
      'apam-balik',
      'cendol',
      'keropok-lekor',
    ]);
    expect(beats[0].voiceKey).toBe('voice-story-pasar-1');

    expect(beats[1].speaker).toBe('BATIK UNCLE');
    expect(beats[1].portrait).toBe('hero');
    expect(beats[1].showcaseKeys).toEqual(['mercun', 'teh-tarik', 'durian']);
    expect(beats[1].voiceKey).toBe('voice-story-pasar-2');
  });

  it('falls back to HUNGRY KID if heroName is blank', () => {
    const beats = getStoryBeats('mamak', '   ');
    expect(beats[1].speaker).toBe('HUNGRY KID');
  });
});

describe('StorageSystem storySeen persistence', () => {
  it('defaults storySeen to false for both modes and persists independently', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    expect(store.hasSeenStory('mamak')).toBe(false);
    expect(store.hasSeenStory('pasar-malam')).toBe(false);

    store.markStorySeen('mamak');
    expect(store.hasSeenStory('mamak')).toBe(true);
    expect(store.hasSeenStory('pasar-malam')).toBe(false);

    const reloaded = new StorageSystem(backend);
    expect(reloaded.hasSeenStory('mamak')).toBe(true);
    expect(reloaded.hasSeenStory('pasar-malam')).toBe(false);

    reloaded.markStorySeen('pasar-malam');
    const reloadedAgain = new StorageSystem(backend);
    expect(reloadedAgain.hasSeenStory('mamak')).toBe(true);
    expect(reloadedAgain.hasSeenStory('pasar-malam')).toBe(true);
  });

  it('remains backward-compatible with legacy saves missing storySeen', () => {
    const backend = createMemoryStorage();
    backend.setItem(
      'mamak_mania_save_v1',
      JSON.stringify({
        bestScores: { mamak: 1200, 'pasar-malam': 450 },
        pasarMalamUnlocked: true,
        muted: true,
        lastInitials: 'ALI',
      }),
    );

    const store = new StorageSystem(backend);
    expect(store.getBestScore('mamak')).toBe(1200);
    expect(store.getBestScore('pasar-malam')).toBe(450);
    expect(store.isPasarMalamUnlocked()).toBe(true);
    expect(store.isMuted()).toBe(true);
    expect(store.hasSeenStory('mamak')).toBe(false);
    expect(store.hasSeenStory('pasar-malam')).toBe(false);

    store.markStorySeen('mamak');
    const reloaded = new StorageSystem(backend);
    expect(reloaded.hasSeenStory('mamak')).toBe(true);
    expect(reloaded.getBestScore('mamak')).toBe(1200);
    expect(reloaded.isPasarMalamUnlocked()).toBe(true);
  });
});
