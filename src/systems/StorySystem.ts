import type { GameMode } from '../types/game';

export type StoryPortrait = 'chef-happy' | 'chef-angry' | 'hero';

export interface StoryBeat {
  speaker: string;
  portrait: StoryPortrait;
  text: string;
  showcaseKeys: string[];
  accentColor: string;
}

export function getStoryBeats(mode: GameMode, heroName: string): StoryBeat[] {
  const safeHeroName = heroName.trim().length > 0 ? heroName.trim() : 'HUNGRY KID';

  if (mode === 'pasar-malam') {
    return [
      {
        speaker: 'CHEF MAMAK',
        portrait: 'chef-happy',
        text: 'Welcome to PASAR MALAM! Bright lights, spicier speed & night market feasts!',
        showcaseKeys: ['ramly-burger', 'apam-balik', 'cendol', 'keropok-lekor'],
        accentColor: '#5B3FA6',
      },
      {
        speaker: safeHeroName,
        portrait: 'hero',
        text: 'Watch out for sparking Mercun firecrackers! Ready to feast under the stars?!',
        showcaseKeys: ['mercun', 'teh-tarik', 'durian'],
        accentColor: '#B8251A',
      },
    ];
  }

  return [
    {
      speaker: 'CHEF MAMAK',
      portrait: 'chef-happy',
      text: 'Welcome to MAMAK MANIA! Dinner rush is crazy tonight — ready for flying food?!',
      showcaseKeys: ['roti-canai', 'nasi-lemak', 'satay'],
      accentColor: '#A65412',
    },
    {
      speaker: safeHeroName,
      portrait: 'hero',
      text: 'Catch dishes on your tray! Grab curved Teh Tarik & build x5 Sambal Fever combos!',
      showcaseKeys: ['teh-tarik', 'milo-dino', 'kopi-o'],
      accentColor: '#2D6E23',
    },
    {
      speaker: 'ANGRY CHEF!',
      portrait: 'chef-angry',
      text: 'Watch out when Chef goes AMUK! Dodge bombs, monsoon rain & cheeky cat Oyen!',
      showcaseKeys: ['bomb', 'durian', 'oyen'],
      accentColor: '#B8251A',
    },
  ];
}
