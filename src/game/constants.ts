import type { PowerUpType } from '../types/game';

export const LANE_WIDTH = 2.8;
export const LANE_X: readonly [number, number, number] = [-LANE_WIDTH, 0, LANE_WIDTH];

export const CHUNK_LENGTH = 26;
export const CHUNK_COUNT = 9; // 9 * 26 = 234m active track corridor

// Physics & movement
export const BASE_SPEED = 18.5; // m/s starting pace
export const MAX_SPEED = 42.0; // m/s terminal pace
export const SPEED_RAMP_PER_SEC = 0.22; // gentle progressive ramp
export const BOOST_MULTIPLIER = 1.65;

export const GRAVITY = -48.0;
export const JUMP_VELOCITY = 16.4;
export const FAST_FALL_VELOCITY = -28.0;

export const SLIDE_DURATION = 0.68;
export const LANE_DAMPING = 18.0;
export const JUMP_BUFFER_WINDOW = 0.14; // seconds before landing

// Hitbox dimensions (player center-bottom is at y=0 when grounded)
export const PLAYER_STANDING_HEIGHT = 1.78;
export const PLAYER_SLIDING_HEIGHT = 0.82;
export const PLAYER_HALF_WIDTH = 0.36;
export const PLAYER_HALF_DEPTH = 0.36;

// Power-up durations (seconds)
export const POWERUP_DURATIONS: Record<PowerUpType, number> = {
  magnet: 9.0,
  boost: 5.0,
  shield: 14.0,
  multiplier: 10.0,
};

export const POWERUP_META: Record<
  PowerUpType,
  { label: string; color: string; hex: number; shortLabel: string }
> = {
  magnet: { label: 'Coin Magnet', color: '#f43f5e', hex: 0xf43f5e, shortLabel: 'MAGNET' },
  boost: { label: 'Turbo Boost', color: '#06b6d4', hex: 0x06b6d4, shortLabel: 'BOOST' },
  shield: { label: 'Energy Shield', color: '#10b981', hex: 0x10b981, shortLabel: 'SHIELD' },
  multiplier: { label: '2x Score', color: '#f59e0b', hex: 0xf59e0b, shortLabel: '2X SCORE' },
};
