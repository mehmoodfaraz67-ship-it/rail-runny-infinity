import type { PowerUpType } from '../types/game';

export type ObstacleKind = 'train_static' | 'train_moving' | 'low_barrier' | 'high_gantry';

export interface ObstacleSpawn {
  lane: 0 | 1 | 2;
  localZ: number; // relative to chunk center (-CHUNK_LENGTH/2 to +CHUNK_LENGTH/2)
  kind: ObstacleKind;
}

export interface CoinSpawn {
  lane: 0 | 1 | 2;
  localZ: number;
  y: number;
}

export interface PowerUpSpawn {
  lane: 0 | 1 | 2;
  localZ: number;
  y: number;
  type: PowerUpType;
}

export interface ChunkPlan {
  isTunnel: boolean;
  obstacles: ObstacleSpawn[];
  coins: CoinSpawn[];
  powerUps: PowerUpSpawn[];
}

const POWERUP_TYPES: PowerUpType[] = ['magnet', 'boost', 'shield', 'multiplier'];

function randomLane(): 0 | 1 | 2 {
  return Math.floor(Math.random() * 3) as 0 | 1 | 2;
}

function addCoinTrail(
  coins: CoinSpawn[],
  lane: 0 | 1 | 2,
  startZ: number,
  count: number,
  spacing: number,
  arc = false,
): void {
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const y = arc ? 0.85 + Math.sin(t * Math.PI) * 1.55 : 0.85;
    coins.push({
      lane,
      localZ: startZ - i * spacing,
      y,
    });
  }
}

/**
 * Generates a guaranteed-solvable procedural chunk pattern.
 * Note: Player moves in -Z direction, so front of chunk is -Z and back is +Z.
 */
export function generateChunkPlan(chunkIndex: number, speedRatio: number): ChunkPlan {
  // First 2 chunks at start of run are gentle warm-up coin trails
  if (chunkIndex < 2) {
    const coins: CoinSpawn[] = [];
    addCoinTrail(coins, 1, 6, 5, 2.8, false);
    return {
      isTunnel: false,
      obstacles: [],
      coins,
      powerUps: [],
    };
  }

  const isTunnel = Math.floor(chunkIndex / 4) % 2 === 1;
  const obstacles: ObstacleSpawn[] = [];
  const coins: CoinSpawn[] = [];
  const powerUps: PowerUpSpawn[] = [];

  // Choose from 7 distinct, always-solvable encounter archetypes
  const maxPattern = speedRatio > 0.35 ? 7 : 6;
  const pattern = Math.floor(Math.random() * maxPattern);

  if (pattern === 0) {
    // Pattern 0: Two trains blocking 2 lanes, 1 clear express lane with coin trail
    const safeLane = randomLane();
    for (let l = 0; l < 3; l++) {
      if (l !== safeLane) {
        const moving = speedRatio > 0.25 && Math.random() < 0.38;
        obstacles.push({
          lane: l as 0 | 1 | 2,
          localZ: 0,
          kind: moving ? 'train_moving' : 'train_static',
        });
      }
    }
    addCoinTrail(coins, safeLane, 7, 6, 2.6, false);
  } else if (pattern === 1) {
    // Pattern 1: Single center or side train + jumpable low barrier in another lane
    const trainLane = randomLane();
    const barrierLane = ((trainLane + 1) % 3) as 0 | 1 | 2;
    const freeLane = ((trainLane + 2) % 3) as 0 | 1 | 2;

    obstacles.push({
      lane: trainLane,
      localZ: 0,
      kind: Math.random() < 0.4 ? 'train_moving' : 'train_static',
    });
    obstacles.push({
      lane: barrierLane,
      localZ: -1,
      kind: 'low_barrier',
    });
    // Coin arc over the jump barrier!
    addCoinTrail(coins, barrierLane, 3.5, 5, 2.2, true);
    addCoinTrail(coins, freeLane, 6, 4, 2.8, false);
  } else if (pattern === 2) {
    // Pattern 2: Full-width jump/slide combo (never blocks all 3 with unjumpable trains)
    // Two low barriers + one high slide gantry
    const slideLane = randomLane();
    for (let l = 0; l < 3; l++) {
      obstacles.push({
        lane: l as 0 | 1 | 2,
        localZ: 1,
        kind: l === slideLane ? 'high_gantry' : 'low_barrier',
      });
    }
    addCoinTrail(coins, slideLane, 6, 5, 2.5, false);
  } else if (pattern === 3) {
    // Pattern 3: Staggered slalom (two sequential single-lane trains forcing a clean weave)
    const laneA = randomLane();
    const laneB = ((laneA + (Math.random() < 0.5 ? 1 : 2)) % 3) as 0 | 1 | 2;
    obstacles.push({ lane: laneA, localZ: 5.5, kind: 'train_static' });
    obstacles.push({ lane: laneB, localZ: -6.5, kind: 'train_static' });

    const coinLaneA = ((laneA + 1) % 3) as 0 | 1 | 2;
    addCoinTrail(coins, coinLaneA, 8, 3, 2.2, false);
    addCoinTrail(coins, laneA, -3.5, 3, 2.2, false);
  } else if (pattern === 4) {
    // Pattern 4: Double Overhead Gantries (slide under) + 1 safe lane
    const clearLane = randomLane();
    for (let l = 0; l < 3; l++) {
      if (l !== clearLane) {
        obstacles.push({
          lane: l as 0 | 1 | 2,
          localZ: 2,
          kind: 'high_gantry',
        });
      }
    }
    const bonusLane = ((clearLane + 1) % 3) as 0 | 1 | 2;
    addCoinTrail(coins, bonusLane, 6, 5, 2.4, false);
  } else if (pattern === 5) {
    // Pattern 5: Jumpable barrier gauntlet with high reward coin arcs
    const lane1 = randomLane();
    const lane2 = ((lane1 + 1) % 3) as 0 | 1 | 2;
    obstacles.push({ lane: lane1, localZ: 4, kind: 'low_barrier' });
    obstacles.push({ lane: lane2, localZ: -5, kind: 'low_barrier' });
    addCoinTrail(coins, lane1, 8, 5, 2.0, true);
    addCoinTrail(coins, lane2, -1, 5, 2.0, true);
  } else {
    // Pattern 6: Express oncoming trains in 2 outer lanes, center gauntlet
    obstacles.push({ lane: 0, localZ: 0, kind: 'train_moving' });
    obstacles.push({ lane: 2, localZ: 0, kind: 'train_moving' });
    obstacles.push({
      lane: 1,
      localZ: -3,
      kind: Math.random() < 0.5 ? 'low_barrier' : 'high_gantry',
    });
    addCoinTrail(coins, 1, 6, 5, 2.4, obstacles[2].kind === 'low_barrier');
  }

  // Occasional power-up spawn (~28% of chunks after chunk 2)
  if (chunkIndex >= 3 && Math.random() < 0.3) {
    // Find a lane without a static/moving train at z = -8 or +8
    const blockedLanes = new Set<number>();
    for (const obs of obstacles) {
      if (obs.kind === 'train_static' || obs.kind === 'train_moving') {
        blockedLanes.add(obs.lane);
      }
    }
    const candidateLanes = ([0, 1, 2] as const).filter((l) => !blockedLanes.has(l));
    if (candidateLanes.length > 0) {
      const pLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
      const pType = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
      powerUps.push({
        lane: pLane,
        localZ: -9.5,
        y: 1.05,
        type: pType,
      });
    }
  }

  return {
    isTunnel,
    obstacles,
    coins,
    powerUps,
  };
}
