import { useCallback, useEffect, useState } from 'react';
import { ACHIEVEMENTS, getCharacterById } from '../lib/characters';
import { DEFAULT_PROGRESS, loadProgress, saveProgress } from '../lib/storage';
import type {
  AchievementDefinition,
  CharacterId,
  GameSettings,
  RunSummary,
  SavedProgress,
} from '../types/game';

export function useGameStorage() {
  const [progress, setProgress] = useState<SavedProgress>(DEFAULT_PROGRESS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loaded = loadProgress();
    setProgress(loaded);
    setHydrated(true);
  }, []);

  const updateAndPersist = useCallback((updater: (prev: SavedProgress) => SavedProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const recordRunResult = useCallback(
    (raw: {
      score: number;
      distance: number;
      coins: number;
      powerUpsCollected: number;
    }): RunSummary => {
      let computedSummary: RunSummary = {
        score: raw.score,
        distance: raw.distance,
        coins: raw.coins,
        isNewBest: false,
        newAchievements: [],
        powerUpsCollected: raw.powerUpsCollected,
      };

      setProgress((prev) => {
        const isNewBest = raw.score > prev.highScore;
        const completedSet = new Set(prev.completedAchievements);
        const newlyUnlocked: AchievementDefinition[] = [];
        let bonusCoins = 0;

        const check = (id: string, condition: boolean) => {
          if (condition && !completedSet.has(id)) {
            const def = ACHIEVEMENTS.find((a) => a.id === id);
            if (def) {
              completedSet.add(id);
              newlyUnlocked.push(def);
              bonusCoins += def.rewardCoins;
            }
          }
        };

        check('first_dash', true);
        check('coin_collector', raw.coins >= 35);
        check('distance_500', raw.distance >= 500);
        check('power_surge', raw.powerUpsCollected >= 3);
        check('high_score_2500', raw.score >= 2500);
        check('full_crew', prev.unlockedCharacters.length >= 4);

        computedSummary = {
          score: raw.score,
          distance: raw.distance,
          coins: raw.coins,
          isNewBest,
          newAchievements: newlyUnlocked,
          powerUpsCollected: raw.powerUpsCollected,
        };

        const next: SavedProgress = {
          ...prev,
          highScore: Math.max(prev.highScore, raw.score),
          bestDistance: Math.max(prev.bestDistance, raw.distance),
          totalCoins: prev.totalCoins + raw.coins + bonusCoins,
          totalRuns: prev.totalRuns + 1,
          completedAchievements: Array.from(completedSet),
        };
        saveProgress(next);
        return next;
      });

      return computedSummary;
    },
    [],
  );

  const selectCharacter = useCallback(
    (id: CharacterId) => {
      updateAndPersist((prev) => {
        if (!prev.unlockedCharacters.includes(id)) return prev;
        return { ...prev, selectedCharacter: id };
      });
    },
    [updateAndPersist],
  );

  const unlockCharacter = useCallback(
    (id: CharacterId): boolean => {
      const charDef = getCharacterById(id);
      let success = false;
      setProgress((prev) => {
        if (prev.unlockedCharacters.includes(id) || prev.totalCoins < charDef.cost) {
          return prev;
        }
        success = true;
        const unlocked = [...prev.unlockedCharacters, id];
        const completedSet = new Set(prev.completedAchievements);
        let bonus = 0;
        if (unlocked.length >= 4 && !completedSet.has('full_crew')) {
          const def = ACHIEVEMENTS.find((a) => a.id === 'full_crew');
          if (def) {
            completedSet.add('full_crew');
            bonus = def.rewardCoins;
          }
        }
        const next: SavedProgress = {
          ...prev,
          totalCoins: prev.totalCoins - charDef.cost + bonus,
          unlockedCharacters: unlocked,
          selectedCharacter: id,
          completedAchievements: Array.from(completedSet),
        };
        saveProgress(next);
        return next;
      });
      return success;
    },
    [],
  );

  const updateSettings = useCallback(
    (patch: Partial<GameSettings>) => {
      updateAndPersist((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
      }));
    },
    [updateAndPersist],
  );

  return {
    progress,
    hydrated,
    recordRunResult,
    selectCharacter,
    unlockCharacter,
    updateSettings,
  };
}
