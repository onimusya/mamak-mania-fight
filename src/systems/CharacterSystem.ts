import type { SaveData } from './StorageSystem';

export type CharacterId = 'customer' | 'anep' | 'uncle';

export interface CharacterDef {
  id: CharacterId;
  spriteKey: CharacterId;
  name: string;
  subtitle: string;
  unlockHint: string;
}

export const DEFAULT_CHARACTER_ID: CharacterId = 'customer';

export const PLAYABLE_CHARACTERS: readonly CharacterDef[] = [
  {
    id: 'customer',
    spriteKey: 'customer',
    name: 'HUNGRY KID',
    subtitle: 'Classic Tray Runner',
    unlockHint: 'UNLOCKED BY DEFAULT',
  },
  {
    id: 'anep',
    spriteKey: 'anep',
    name: 'WAITER ANEP',
    subtitle: 'Pro Mamak Server',
    unlockHint: '500 PTS OR 2 BADGES',
  },
  {
    id: 'uncle',
    spriteKey: 'uncle',
    name: 'BATIK UNCLE',
    subtitle: 'Pasar Malam Legend',
    unlockHint: 'UNLOCK PASAR OR 1000 PTS',
  },
];

export function sanitizeCharacterId(raw: unknown): CharacterId {
  if (raw === 'customer' || raw === 'anep' || raw === 'uncle') {
    return raw;
  }
  return DEFAULT_CHARACTER_ID;
}

export function getCharacterDef(id: CharacterId): CharacterDef {
  return PLAYABLE_CHARACTERS.find((c) => c.id === id) ?? PLAYABLE_CHARACTERS[0];
}

export function isCharacterUnlocked(id: CharacterId, saveData: SaveData): boolean {
  if (id === 'customer') {
    return true;
  }
  const topBest = Math.max(saveData.bestScores.mamak, saveData.bestScores['pasar-malam']);
  if (id === 'anep') {
    return topBest >= 500 || saveData.unlockedBadges.length >= 2;
  }
  if (id === 'uncle') {
    return saveData.pasarMalamUnlocked || topBest >= 1000;
  }
  return false;
}
