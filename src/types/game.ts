export type GameStatus = 'menu' | 'playing' | 'paused' | 'gameover';

export type GameMode = 'runner' | 'freeroam';

export type PowerUpType = 'magnet' | 'boost' | 'shield' | 'multiplier';

export type CharacterId = 'anime_crimson' | 'anime_cobalt' | 'anime_emerald' | 'anime_sakura';

export type RunnerAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'fall' | 'slide' | 'hit';

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  tagline: string;
  cost: number;
  jacketColor: string;
  trimColor: string;
  skirtColor: string;
  sockColor: string;
  shoeColor: string;
  hairColor: string;
  accentColor: string;
  speedFeel: string;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  cameraShake: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
}

export interface SavedProgress {
  highScore: number;
  totalCoins: number;
  bestDistance: number;
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  settings: GameSettings;
  completedAchievements: string[];
  totalRuns: number;
}

export interface ActivePowerUpState {
  magnet: number; // remaining seconds, 0 = inactive
  boost: number;
  shield: number;
  multiplier: number;
}

export interface HUDState {
  mode: GameMode;
  score: number;
  distance: number;
  coins: number;
  speedMultiplier: number;
  comboMultiplier: number;
  activePowerUps: ActivePowerUpState;
  movementState?: 'idle' | 'walking' | 'running' | 'airborne';
  walkOnly?: boolean;
}

export interface RunSummary {
  score: number;
  distance: number;
  coins: number;
  isNewBest: boolean;
  newAchievements: AchievementDefinition[];
  powerUpsCollected: number;
}
