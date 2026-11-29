import { describe, expect, it } from 'vitest';
import {
  getCharacterDef,
  isCharacterUnlocked,
  PLAYABLE_CHARACTERS,
  sanitizeCharacterId,
} from '../src/systems/CharacterSystem';
import {
  createDefaultSaveData,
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

describe('CharacterSystem', () => {
  it('defines all 3 playable characters and resolves definitions safely', () => {
    expect(PLAYABLE_CHARACTERS.map((c) => c.id)).toEqual(['customer', 'anep', 'uncle']);
    expect(getCharacterDef('customer').name).toBe('HUNGRY KID');
    expect(getCharacterDef('anep').name).toBe('WAITER ANEP');
    expect(getCharacterDef('uncle').name).toBe('BATIK UNCLE');
  });

  it('assigns unique gameplay perks to all 3 playable heroes', () => {
    const kid = getCharacterDef('customer');
    expect(kid.perkLabel).toBe('-25% DASH CD');
    expect(kid.dashCooldownFactor).toBe(0.75);
    expect(kid.trayWidthBonus).toBe(0);
    expect(kid.bonusScoreFactor).toBe(1.0);

    const anep = getCharacterDef('anep');
    expect(anep.perkLabel).toBe('+20% TRAY WIDTH');
    expect(anep.dashCooldownFactor).toBe(1.0);
    expect(anep.trayWidthBonus).toBe(8);
    expect(anep.bonusScoreFactor).toBe(1.0);

    const uncle = getCharacterDef('uncle');
    expect(uncle.perkLabel).toBe('+25% TARIK/FEVER');
    expect(uncle.dashCooldownFactor).toBe(1.0);
    expect(uncle.trayWidthBonus).toBe(0);
    expect(uncle.bonusScoreFactor).toBe(1.25);
  });

  it('sanitizes valid and invalid character IDs', () => {
    expect(sanitizeCharacterId('customer')).toBe('customer');
    expect(sanitizeCharacterId('anep')).toBe('anep');
    expect(sanitizeCharacterId('uncle')).toBe('uncle');
    expect(sanitizeCharacterId('chef')).toBe('customer');
    expect(sanitizeCharacterId('')).toBe('customer');
    expect(sanitizeCharacterId(null)).toBe('customer');
    expect(sanitizeCharacterId(undefined)).toBe('customer');
    expect(sanitizeCharacterId(123)).toBe('customer');
  });

  it('evaluates unlock conditions for customer, anep, and uncle', () => {
    const fresh = createDefaultSaveData();
    expect(isCharacterUnlocked('customer', fresh)).toBe(true);
    expect(isCharacterUnlocked('anep', fresh)).toBe(false);
    expect(isCharacterUnlocked('uncle', fresh)).toBe(false);

    // Anep unlocks at 500 pts (mamak or pasar-malam) OR 2+ badges
    const anepByMamakScore = createDefaultSaveData();
    anepByMamakScore.bestScores.mamak = 499;
    expect(isCharacterUnlocked('anep', anepByMamakScore)).toBe(false);
    anepByMamakScore.bestScores.mamak = 500;
    expect(isCharacterUnlocked('anep', anepByMamakScore)).toBe(true);

    const anepByPasarScore = createDefaultSaveData();
    anepByPasarScore.bestScores['pasar-malam'] = 500;
    expect(isCharacterUnlocked('anep', anepByPasarScore)).toBe(true);

    const anepByBadges = createDefaultSaveData();
    anepByBadges.unlockedBadges = ['roti-master'];
    expect(isCharacterUnlocked('anep', anepByBadges)).toBe(false);
    anepByBadges.unlockedBadges = ['roti-master', 'teh-tarik-pro'];
    expect(isCharacterUnlocked('anep', anepByBadges)).toBe(true);

    // Uncle unlocks via pasarMalamUnlocked OR 1000+ pts
    const uncleByPasar = createDefaultSaveData();
    uncleByPasar.pasarMalamUnlocked = true;
    expect(isCharacterUnlocked('uncle', uncleByPasar)).toBe(true);

    const uncleByScore = createDefaultSaveData();
    uncleByScore.bestScores.mamak = 999;
    expect(isCharacterUnlocked('uncle', uncleByScore)).toBe(false);
    uncleByScore.bestScores.mamak = 1000;
    expect(isCharacterUnlocked('uncle', uncleByScore)).toBe(true);

    const uncleByPasarScore = createDefaultSaveData();
    uncleByPasarScore.bestScores['pasar-malam'] = 1000;
    expect(isCharacterUnlocked('uncle', uncleByPasarScore)).toBe(true);
  });
});

describe('StorageSystem character persistence', () => {
  it('defaults to customer and rejects selecting locked characters', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    expect(store.getSelectedCharacter()).toBe('customer');
    expect(store.setSelectedCharacter('anep')).toBe(false);
    expect(store.setSelectedCharacter('uncle')).toBe(false);
    expect(store.getSelectedCharacter()).toBe('customer');
  });

  it('persists unlocked character selection across instances', () => {
    const backend = createMemoryStorage();
    const store = new StorageSystem(backend);

    store.recordScore('mamak', 600);
    expect(store.setSelectedCharacter('anep')).toBe(true);
    expect(store.getSelectedCharacter()).toBe('anep');
    expect(store.setSelectedCharacter('uncle')).toBe(false);

    // Reload from same backend
    const reloaded = new StorageSystem(backend);
    expect(reloaded.getSelectedCharacter()).toBe('anep');

    // Unlock uncle via Pasar Malam unlock
    reloaded.unlockPasarMalam();
    expect(reloaded.setSelectedCharacter('uncle')).toBe(true);

    const reloadedAgain = new StorageSystem(backend);
    expect(reloadedAgain.getSelectedCharacter()).toBe('uncle');
  });

  it('falls back safely to customer when saved character is locked or legacy save omits field', () => {
    const backend = createMemoryStorage();
    backend.setItem(
      'mamak_mania_save_v1',
      JSON.stringify({
        bestScores: { mamak: 100, 'pasar-malam': 0 },
        pasarMalamUnlocked: false,
        muted: false,
        selectedCharacter: 'uncle',
      }),
    );

    const store = new StorageSystem(backend);
    expect(store.getSelectedCharacter()).toBe('customer');

    // Legacy save without selectedCharacter field
    backend.setItem(
      'mamak_mania_save_v1',
      JSON.stringify({
        bestScores: { mamak: 200, 'pasar-malam': 0 },
        pasarMalamUnlocked: false,
        muted: true,
      }),
    );
    const legacyStore = new StorageSystem(backend);
    expect(legacyStore.getSelectedCharacter()).toBe('customer');
    expect(legacyStore.isMuted()).toBe(true);
  });
});
