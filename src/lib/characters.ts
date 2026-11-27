import type { AchievementDefinition, CharacterDefinition } from '../types/game';

export const CHARACTERS: CharacterDefinition[] = [
  {
    id: 'anime_crimson',
    name: 'Akane',
    tagline: 'Crimson Jacket & Gold Trim',
    cost: 0,
    jacketColor: '#c82e4d',
    trimColor: '#f2b705',
    skirtColor: '#53423b',
    sockColor: '#4e3e38',
    shoeColor: '#1f8a88',
    hairColor: '#d12838',
    accentColor: '#f43f5e',
    speedFeel: 'Original Style',
  },
  {
    id: 'anime_cobalt',
    name: 'Akane · Cobalt',
    tagline: 'Azure Track & Silver Trim',
    cost: 60,
    jacketColor: '#2563eb',
    trimColor: '#38bdf8',
    skirtColor: '#1e293b',
    sockColor: '#1e293b',
    shoeColor: '#0ea5e9',
    hairColor: '#c92a3b',
    accentColor: '#38bdf8',
    speedFeel: 'Metro Dash',
  },
  {
    id: 'anime_emerald',
    name: 'Akane · Park',
    tagline: 'Forest Varsity & Cream Trim',
    cost: 140,
    jacketColor: '#15803d',
    trimColor: '#facc15',
    skirtColor: '#3f342d',
    sockColor: '#3f342d',
    shoeColor: '#10b981',
    hairColor: '#d93829',
    accentColor: '#10b981',
    speedFeel: 'Green Belt',
  },
  {
    id: 'anime_sakura',
    name: 'Akane · Dusk',
    tagline: 'Violet Plum & Amber Trim',
    cost: 260,
    jacketColor: '#7e22ce',
    trimColor: '#fbbf24',
    skirtColor: '#27272a',
    sockColor: '#27272a',
    shoeColor: '#ec4899',
    hairColor: '#be185d',
    accentColor: '#a855f7',
    speedFeel: 'Twilight Sprinter',
  },
];

export function getCharacterById(id: string): CharacterDefinition {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    id: 'first_dash',
    title: 'First Departure',
    description: 'Complete your first run on the skyline rails.',
    rewardCoins: 15,
  },
  {
    id: 'coin_collector',
    title: 'Crystal Hunter',
    description: 'Collect 35 crystals in a single run.',
    rewardCoins: 25,
  },
  {
    id: 'distance_500',
    title: 'Express Line',
    description: 'Sprint 500 meters in a single run.',
    rewardCoins: 35,
  },
  {
    id: 'power_surge',
    title: 'Overcharged',
    description: 'Pick up 3 power-ups in a single run.',
    rewardCoins: 30,
  },
  {
    id: 'high_score_2500',
    title: 'Track Legend',
    description: 'Reach a score of 2,500 points in one run.',
    rewardCoins: 50,
  },
  {
    id: 'full_crew',
    title: 'Full Wardrobe',
    description: 'Unlock all 4 Akane styles.',
    rewardCoins: 75,
  },
];
