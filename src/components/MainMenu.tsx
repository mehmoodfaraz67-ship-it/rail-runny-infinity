import { Compass, HelpCircle, Play, Settings, Trophy, Users } from 'lucide-react';
import { getCharacterById } from '../lib/characters';
import type { SavedProgress } from '../types/game';

interface MainMenuProps {
  progress: SavedProgress;
  onPlay: () => void;
  onFreeRoam: () => void;
  onOpenCharacters: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onOpenAchievements: () => void;
}

export function MainMenu({
  progress,
  onPlay,
  onFreeRoam,
  onOpenCharacters,
  onOpenSettings,
  onOpenHowToPlay,
  onOpenAchievements,
}: MainMenuProps) {
  const activeChar = getCharacterById(progress.selectedCharacter);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-8 pointer-events-none">
      {/* Top Status Strip */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto rounded-xl border border-white/12 bg-[#0c1222]/90 px-4 py-2.5">
          <div className="text-xs font-medium text-slate-400">Best Score</div>
          <div className="mt-0.5 flex items-baseline gap-2.5">
            <span className="font-display text-xl font-bold text-white tabular-nums sm:text-2xl">
              {progress.highScore.toLocaleString()}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-xs font-medium text-slate-300 tabular-nums">
              {progress.bestDistance} m best
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#0c1222]/90 px-3.5 py-2">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <polygon points="12,2 21,10 12,22 3,10" fill="#38BDF8" />
              <polygon points="12,5 17,10 12,18 7,10" fill="#FEF08A" />
            </svg>
            <span className="font-display text-base font-bold text-cyan-300 tabular-nums">
              {progress.totalCoins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#0c1222]/90 text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom-aligned Title & Controls leaving center 3D anime runner clearly visible */}
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
        <div className="mb-2 select-none">
          <svg
            viewBox="0 0 420 96"
            className="h-14 w-auto sm:h-16"
            role="img"
            aria-label="Railrunner"
          >
            <defs>
              <linearGradient id="railTitleGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="65%" stopColor="#E2E8F0" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            <path d="M18 68L42 26H58L34 68H18Z" fill="#06B6D4" />
            <path d="M44 68L68 26H78L54 68H44Z" fill="#F59E0B" />
            <text
              x="92"
              y="62"
              fill="url(#railTitleGrad)"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="700"
              fontSize="46"
              letterSpacing="2"
            >
              RAILRUNNER
            </text>
            <rect x="94" y="74" width="298" height="3" rx="1.5" fill="#06B6D4" opacity="0.7" />
          </svg>
        </div>

        <p className="mb-4 text-sm font-medium text-slate-300">
          Active Runner: <span className="font-semibold text-white">{activeChar.name}</span>
          <span aria-hidden="true" className="mx-2 text-slate-500">
            ·
          </span>
          <span className="text-cyan-300">{activeChar.tagline}</span>
        </p>

        {/* Primary Play & Free Roam CTAs */}
        <div className="pointer-events-auto flex flex-col items-center gap-2.5 w-full max-w-md">
          <div className="grid w-full grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onPlay}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 font-display text-base font-bold tracking-wide text-slate-950 shadow-lg shadow-cyan-500/20 transition-all hover:bg-cyan-400 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 whitespace-nowrap"
            >
              <Play className="h-5 w-5 fill-slate-950" />
              <span>Start Run</span>
            </button>

            <button
              type="button"
              onClick={onFreeRoam}
              className="flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-5 py-3 font-display text-base font-bold tracking-wide text-emerald-200 transition-all hover:bg-emerald-500/30 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300 whitespace-nowrap"
            >
              <Compass className="h-5 w-5 text-emerald-300" />
              <span>Free Roam</span>
            </button>
          </div>

          {/* Secondary Menu Row */}
          <div className="grid w-full grid-cols-3 gap-2 sm:gap-3">
            <button
              type="button"
              onClick={onOpenCharacters}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/14 bg-[#0c1222]/90 px-3 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 sm:text-sm whitespace-nowrap"
            >
              <Users className="h-4 w-4 text-cyan-400 shrink-0" />
              <span>Styles</span>
            </button>

            <button
              type="button"
              onClick={onOpenAchievements}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/14 bg-[#0c1222]/90 px-3 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 sm:text-sm whitespace-nowrap"
            >
              <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Awards</span>
            </button>

            <button
              type="button"
              onClick={onOpenHowToPlay}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/14 bg-[#0c1222]/90 px-3 py-2.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-slate-800 sm:text-sm whitespace-nowrap"
            >
              <HelpCircle className="h-4 w-4 text-slate-300 shrink-0" />
              <span>Controls</span>
            </button>
          </div>
        </div>
      </div>

      <div className="text-center text-xs font-medium text-slate-400">
        Endless Run: A/D Lanes · W/Space Jump · S Slide · Free Roam: WASD / Arrows Walk & Run
      </div>
    </div>
  );
}
