import { useCallback, useRef, useState } from 'react';
import { AchievementsModal, HowToPlayModal, SettingsModal } from './components/InfoModals';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { GameCanvas } from './components/GameCanvas';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { MainMenu } from './components/MainMenu';
import { PauseModal } from './components/PauseModal';
import type { SubwayEngine } from './game/SubwayEngine';
import { useGameStorage } from './hooks/useGameStorage';
import { gameAudio } from './lib/audio';
import type { CharacterId, GameMode, GameStatus, HUDState, RunSummary } from './types/game';

const INITIAL_HUD: HUDState = {
  mode: 'runner',
  score: 0,
  distance: 0,
  coins: 0,
  speedMultiplier: 1.0,
  comboMultiplier: 1,
  activePowerUps: { magnet: 0, boost: 0, shield: 0, multiplier: 0 },
  movementState: 'idle',
  walkOnly: false,
};

type ActiveModal = 'none' | 'characters' | 'settings' | 'howto' | 'achievements';

export default function App() {
  const engineRef = useRef<SubwayEngine | null>(null);
  const { progress, recordRunResult, selectCharacter, unlockCharacter, updateSettings } =
    useGameStorage();

  const [status, setStatus] = useState<GameStatus>('menu');
  const [mode, setMode] = useState<GameMode>('runner');
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [hud, setHud] = useState<HUDState>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  const [isReady, setIsReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState(10);
  const [loadLabel, setLoadLabel] = useState('Initializing 3D track...');

  const handleLoadProgress = useCallback((pct: number, label: string) => {
    setLoadProgress(pct);
    setLoadLabel(label);
  }, []);

  const handleReady = useCallback(() => {
    setIsReady(true);
  }, []);

  const handleStartRun = useCallback(() => {
    if (!isReady) return;
    gameAudio.unlock();
    gameAudio.playClick();
    setActiveModal('none');
    setRunSummary(null);
    setMode('runner');
    setHud({ ...INITIAL_HUD, mode: 'runner' });
    setStatus('playing');
    engineRef.current?.startNewRun();
  }, [isReady]);

  const handleStartFreeRoam = useCallback(() => {
    if (!isReady) return;
    gameAudio.unlock();
    gameAudio.playClick();
    setActiveModal('none');
    setRunSummary(null);
    setMode('freeroam');
    setHud({ ...INITIAL_HUD, mode: 'freeroam' });
    setStatus('playing');
    engineRef.current?.startFreeRoam();
  }, [isReady]);

  const handleTogglePause = useCallback(() => {
    setStatus((prev) => {
      if (prev === 'playing') {
        engineRef.current?.setPaused(true);
        return 'paused';
      }
      if (prev === 'paused') {
        setActiveModal('none');
        engineRef.current?.setPaused(false);
        return 'playing';
      }
      return prev;
    });
  }, []);

  const handleRestart = useCallback(() => {
    if (mode === 'freeroam') {
      handleStartFreeRoam();
    } else {
      handleStartRun();
    }
  }, [mode, handleStartFreeRoam, handleStartRun]);

  const handleReturnToMenu = useCallback(() => {
    gameAudio.playClick();
    setActiveModal('none');
    setRunSummary(null);
    setMode('runner');
    setStatus('menu');
    engineRef.current?.returnToMenu();
  }, []);

  const handleGameOver = useCallback(
    (raw: {
      score: number;
      distance: number;
      coins: number;
      powerUpsCollected: number;
    }) => {
      const summary = recordRunResult(raw);
      setRunSummary(summary);
      setStatus('gameover');
    },
    [recordRunResult],
  );

  const handleSelectChar = useCallback(
    (id: CharacterId) => {
      gameAudio.playClick();
      selectCharacter(id);
    },
    [selectCharacter],
  );

  const handleUnlockChar = useCallback(
    (id: CharacterId) => {
      gameAudio.playClick();
      unlockCharacter(id);
    },
    [unlockCharacter],
  );

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0b101d] select-none">
      {/* Dedicated WebGL 3D Canvas */}
      <GameCanvas
        status={status}
        mode={mode}
        selectedCharacter={progress.selectedCharacter}
        settings={progress.settings}
        engineRef={engineRef}
        onHudUpdate={setHud}
        onGameOver={handleGameOver}
        onLoadProgress={handleLoadProgress}
        onReady={handleReady}
        onTogglePause={handleTogglePause}
        onQuickStart={handleStartRun}
      />

      {/* Lightweight non-blocking bottom progress pill while assets initialize */}
      {!isReady && (
        <div className="pointer-events-none fixed inset-x-0 bottom-8 z-40 flex justify-center px-4">
          <div className="w-full max-w-xs rounded-xl border border-white/15 bg-[#0c1222]/95 px-4 py-3 shadow-2xl">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>{loadLabel}</span>
              <span className="tabular-nums text-cyan-400">{loadProgress}%</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-cyan-400 transition-[width] duration-150"
                style={{ width: `${loadProgress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Menu Overlay */}
      {isReady && status === 'menu' && (
        <MainMenu
          progress={progress}
          onPlay={handleStartRun}
          onFreeRoam={handleStartFreeRoam}
          onOpenCharacters={() => {
            gameAudio.playClick();
            setActiveModal('characters');
          }}
          onOpenSettings={() => {
            gameAudio.playClick();
            setActiveModal('settings');
          }}
          onOpenHowToPlay={() => {
            gameAudio.playClick();
            setActiveModal('howto');
          }}
          onOpenAchievements={() => {
            gameAudio.playClick();
            setActiveModal('achievements');
          }}
        />
      )}

      {/* Active In-Game HUD */}
      {status === 'playing' && (
        <GameHUD
          hud={hud}
          onPause={handleTogglePause}
          onFreeJoystick={(x, y) => engineRef.current?.setFreeInput({ joyX: x, joyY: y })}
          onFreeJump={() => engineRef.current?.jump()}
          onToggleWalkMode={() => engineRef.current?.toggleWalkMode()}
        />
      )}

      {/* Pause Modal */}
      {status === 'paused' && activeModal === 'none' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleRestart}
          onOpenSettings={() => {
            gameAudio.playClick();
            setActiveModal('settings');
          }}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Game Over Modal */}
      {status === 'gameover' && runSummary && (
        <GameOverModal
          summary={runSummary}
          bestScore={progress.highScore}
          onRestart={handleStartRun}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Secondary Modals */}
      {activeModal === 'characters' && (
        <CharacterSelectModal
          totalCoins={progress.totalCoins}
          selectedCharacter={progress.selectedCharacter}
          unlockedCharacters={progress.unlockedCharacters}
          onSelect={handleSelectChar}
          onUnlock={handleUnlockChar}
          onClose={() => {
            gameAudio.playClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsModal
          settings={progress.settings}
          onUpdate={updateSettings}
          onClose={() => {
            gameAudio.playClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'howto' && (
        <HowToPlayModal
          onClose={() => {
            gameAudio.playClick();
            setActiveModal('none');
          }}
        />
      )}

      {activeModal === 'achievements' && (
        <AchievementsModal
          completedIds={progress.completedAchievements}
          onClose={() => {
            gameAudio.playClick();
            setActiveModal('none');
          }}
        />
      )}
    </main>
  );
}
