import { useEffect, useRef, useState } from 'react';
import { SubwayEngine } from '../game/SubwayEngine';
import { gameAudio } from '../lib/audio';
import type { CharacterId, GameMode, GameSettings, GameStatus, HUDState } from '../types/game';

interface GameCanvasProps {
  status: GameStatus;
  mode: GameMode;
  selectedCharacter: CharacterId;
  settings: GameSettings;
  engineRef: React.MutableRefObject<SubwayEngine | null>;
  onHudUpdate: (hud: HUDState) => void;
  onGameOver: (summary: {
    score: number;
    distance: number;
    coins: number;
    powerUpsCollected: number;
  }) => void;
  onLoadProgress?: (progress: number, label: string) => void;
  onReady?: () => void;
  onTogglePause: () => void;
  onQuickStart: () => void;
}

export function GameCanvas({
  status,
  mode,
  selectedCharacter,
  settings,
  engineRef,
  onHudUpdate,
  onGameOver,
  onLoadProgress,
  onReady,
  onTogglePause,
  onQuickStart,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(status);
  const modeRef = useRef(mode);
  const callbacksRef = useRef({
    onHudUpdate,
    onGameOver,
    onLoadProgress,
    onReady,
    onTogglePause,
    onQuickStart,
  });
  const [contextLost, setContextLost] = useState(false);

  statusRef.current = status;
  modeRef.current = mode;
  callbacksRef.current = {
    onHudUpdate,
    onGameOver,
    onLoadProgress,
    onReady,
    onTogglePause,
    onQuickStart,
  };

  // Mount WebGL engine once inside isolated ref container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new SubwayEngine(container, selectedCharacter, settings, {
      onHudUpdate: (hud) => callbacksRef.current.onHudUpdate(hud),
      onGameOver: (summary) => callbacksRef.current.onGameOver(summary),
      onLoadProgress: (pct, label) => callbacksRef.current.onLoadProgress?.(pct, label),
      onReady: () => callbacksRef.current.onReady?.(),
      onContextLost: () => setContextLost(true),
    });

    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync character & settings to live engine
  useEffect(() => {
    engineRef.current?.setCharacter(selectedCharacter);
  }, [selectedCharacter, engineRef]);

  useEffect(() => {
    engineRef.current?.setSettings(settings);
  }, [settings, engineRef]);

  // Keyboard & window lifecycle controls
  useEffect(() => {
    const clearFreeInputs = () => {
      engineRef.current?.setFreeInput({
        forward: false,
        backward: false,
        left: false,
        right: false,
        walkHold: false,
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const currentStatus = statusRef.current;
      const currentMode = modeRef.current;
      const engine = engineRef.current;
      if (!engine) return;

      gameAudio.unlock();

      if (e.code === 'Escape' && !e.repeat) {
        if (currentStatus === 'playing' || currentStatus === 'paused') {
          e.preventDefault();
          clearFreeInputs();
          callbacksRef.current.onTogglePause();
        }
        return;
      }

      if (currentStatus === 'menu' && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'BUTTON' && tag !== 'INPUT') {
          e.preventDefault();
          callbacksRef.current.onQuickStart();
        }
        return;
      }

      if (currentStatus !== 'playing') return;

      // Free Roam: continuous 4-directional movement (Up/W, Down/S, Left/A, Right/D)
      if (currentMode === 'freeroam') {
        switch (e.code) {
          case 'ArrowUp':
          case 'KeyW':
            e.preventDefault();
            engine.setFreeInput({ forward: true });
            break;
          case 'ArrowDown':
          case 'KeyS':
            e.preventDefault();
            engine.setFreeInput({ backward: true });
            break;
          case 'ArrowLeft':
          case 'KeyA':
            e.preventDefault();
            engine.setFreeInput({ left: true });
            break;
          case 'ArrowRight':
          case 'KeyD':
            e.preventDefault();
            engine.setFreeInput({ right: true });
            break;
          case 'ShiftLeft':
          case 'ShiftRight':
            engine.setFreeInput({ walkHold: true });
            break;
          case 'Space':
            if (!e.repeat) {
              e.preventDefault();
              engine.jump();
            }
            break;
        }
        return;
      }

      // Endless Runner: discrete low-latency lane, jump & slide actions
      if (e.repeat) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          e.preventDefault();
          engine.moveLeft();
          break;
        case 'ArrowRight':
        case 'KeyD':
          e.preventDefault();
          engine.moveRight();
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          engine.jump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          e.preventDefault();
          engine.slide();
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || modeRef.current !== 'freeroam') return;

      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
          engine.setFreeInput({ forward: false });
          break;
        case 'ArrowDown':
        case 'KeyS':
          engine.setFreeInput({ backward: false });
          break;
        case 'ArrowLeft':
        case 'KeyA':
          engine.setFreeInput({ left: false });
          break;
        case 'ArrowRight':
        case 'KeyD':
          engine.setFreeInput({ right: false });
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          engine.setFreeInput({ walkHold: false });
          break;
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && statusRef.current === 'playing') {
        clearFreeInputs();
        callbacksRef.current.onTogglePause();
      }
    };

    const onBlur = () => {
      clearFreeInputs();
      if (statusRef.current === 'playing') {
        callbacksRef.current.onTogglePause();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
    };
  }, [engineRef]);

  // Low-latency mobile touch swipe controls (Endless Runner mode)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let swipeTriggered = false;
    const SWIPE_THRESHOLD = 26;

    const onTouchStart = (e: TouchEvent) => {
      if (statusRef.current !== 'playing' || modeRef.current !== 'runner' || e.touches.length === 0)
        return;
      gameAudio.unlock();
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      swipeTriggered = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (
        statusRef.current !== 'playing' ||
        modeRef.current !== 'runner' ||
        swipeTriggered ||
        e.touches.length === 0
      )
        return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

      swipeTriggered = true;
      const engine = engineRef.current;
      if (!engine) return;

      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) engine.moveRight();
        else engine.moveLeft();
      } else {
        if (dy < 0) engine.jump();
        else engine.slide();
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [engineRef]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0b101d]">
      <div ref={mountRef} className="w-full h-full touch-none" />
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0b101d]/95 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-white/15 bg-[#121a2d] p-6">
            <h2 className="font-display text-xl font-bold text-white">Graphics Context Paused</h2>
            <p className="mt-2 text-sm text-slate-300">
              WebGL rendering was interrupted by the browser. Reload the page to restore the 3D track.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[44px] rounded-lg bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
            >
              Reload Game
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
