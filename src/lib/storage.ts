import type { CharacterId, GameSettings, SavedProgress } from '../types/game';
import { ACHIEVEMENTS, CHARACTERS } from './characters';

const STORAGE_KEY = 'railrunner_progress_v1';

const VALID_CHARACTER_IDS = new Set<CharacterId>(CHARACTERS.map((c) => c.id));
const VALID_ACHIEVEMENT_IDS = new Set<string>(ACHIEVEMENTS.map((a) => a.id));

const LEGACY_CHAR_MAP: Record<string, CharacterId> = {
  sophia_classic: 'anime_crimson',
  sophia_metro: 'anime_cobalt',
  sophia_sunset: 'anime_emerald',
  sophia_night: 'anime_sakura',
};

export const DEFAULT_SETTINGS: GameSettings = {
  sfxEnabled: true,
  musicEnabled: true,
  cameraShake: true,
};

export const DEFAULT_PROGRESS: SavedProgress = {
  highScore: 0,
  totalCoins: 0,
  bestDistance: 0,
  selectedCharacter: 'anime_crimson',
  unlockedCharacters: ['anime_crimson'],
  settings: { ...DEFAULT_SETTINGS },
  completedAchievements: [],
  totalRuns: 0,
};

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.floor(value);
}

function mapCharId(rawId: unknown): CharacterId | null {
  if (typeof rawId !== 'string') return null;
  if (VALID_CHARACTER_IDS.has(rawId as CharacterId)) return rawId as CharacterId;
  if (rawId in LEGACY_CHAR_MAP) return LEGACY_CHAR_MAP[rawId];
  return null;
}

export function sanitizeProgress(raw: unknown): SavedProgress {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_SETTINGS } };
  }

  const obj = raw as Record<string, unknown>;

  const unlockedRaw = Array.isArray(obj.unlockedCharacters)
    ? obj.unlockedCharacters
    : ['anime_crimson'];
  const unlockedSet = new Set<CharacterId>(['anime_crimson']);
  for (const item of unlockedRaw) {
    const mapped = mapCharId(item);
    if (mapped) {
      unlockedSet.add(mapped);
    }
  }
  const unlockedCharacters = Array.from(unlockedSet);

  let selectedCharacter: CharacterId = 'anime_crimson';
  const mappedSelected = mapCharId(obj.selectedCharacter);
  if (mappedSelected && unlockedSet.has(mappedSelected)) {
    selectedCharacter = mappedSelected;
  }

  const rawSettings =
    obj.settings && typeof obj.settings === 'object'
      ? (obj.settings as Record<string, unknown>)
      : {};
  const settings: GameSettings = {
    sfxEnabled:
      typeof rawSettings.sfxEnabled === 'boolean'
        ? rawSettings.sfxEnabled
        : DEFAULT_SETTINGS.sfxEnabled,
    musicEnabled:
      typeof rawSettings.musicEnabled === 'boolean'
        ? rawSettings.musicEnabled
        : DEFAULT_SETTINGS.musicEnabled,
    cameraShake:
      typeof rawSettings.cameraShake === 'boolean'
        ? rawSettings.cameraShake
        : DEFAULT_SETTINGS.cameraShake,
  };

  const completedRaw = Array.isArray(obj.completedAchievements) ? obj.completedAchievements : [];
  const completedSet = new Set<string>();
  for (const item of completedRaw) {
    if (typeof item === 'string' && VALID_ACHIEVEMENT_IDS.has(item)) {
      completedSet.add(item);
    }
  }

  return {
    highScore: sanitizeNonNegInt(obj.highScore, 0),
    totalCoins: sanitizeNonNegInt(obj.totalCoins, 0),
    bestDistance: sanitizeNonNegInt(obj.bestDistance, 0),
    selectedCharacter,
    unlockedCharacters,
    settings,
    completedAchievements: Array.from(completedSet),
    totalRuns: sanitizeNonNegInt(obj.totalRuns, 0),
  };
}

export function loadProgress(): SavedProgress {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_SETTINGS } };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_SETTINGS } };
    }
    const parsed: unknown = JSON.parse(raw);
    return sanitizeProgress(parsed);
  } catch {
    return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_SETTINGS } };
  }
}

export function saveProgress(progress: SavedProgress): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const safe = sanitizeProgress(progress);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignore quota or private-browsing storage errors gracefully
  }
}
