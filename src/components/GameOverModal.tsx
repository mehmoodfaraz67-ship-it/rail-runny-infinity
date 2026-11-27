import { Home, RotateCcw, Trophy } from 'lucide-react';
import type { RunSummary } from '../types/game';

interface GameOverModalProps {
  summary: RunSummary;
  bestScore: number;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  bestScore,
  onRestart,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Over"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1628] p-6 shadow-2xl">
        <div className="text-center">
          {summary.isNewBest ? (
            <div className="mb-1 text-xs font-bold tracking-wider text-amber-400 uppercase">
              New High Score
            </div>
          ) : (
            <div className="mb-1 text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Run Complete
            </div>
          )}
          <h2 className="font-display text-3xl font-bold text-white tabular-nums">
            {summary.score.toLocaleString()}
          </h2>
          <p className="mt-1 text-xs text-slate-400">Final Score</p>
        </div>

        {/* Stat Summary Grid */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-[#141d34] p-3 text-center">
            <div className="text-xs text-slate-400">Distance</div>
            <div className="mt-1 font-display text-lg font-bold text-white tabular-nums">
              {summary.distance} m
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#141d34] p-3 text-center">
            <div className="text-xs text-slate-400">Coins</div>
            <div className="mt-1 font-display text-lg font-bold text-amber-300 tabular-nums">
              +{summary.coins}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#141d34] p-3 text-center">
            <div className="text-xs text-slate-400">Best</div>
            <div className="mt-1 font-display text-lg font-bold text-cyan-300 tabular-nums">
              {bestScore.toLocaleString()}
            </div>
          </div>
        </div>

        {/* Newly Unlocked Achievements */}
        {summary.newAchievements.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Trophy className="h-4 w-4 shrink-0" />
              <span>Achievements Unlocked</span>
            </div>
            <div className="mt-2 space-y-1.5">
              {summary.newAchievements.map((ach) => (
                <div key={ach.id} className="flex items-center justify-between text-xs">
                  <span className="font-medium text-white">{ach.title}</span>
                  <span className="font-semibold text-amber-300 tabular-nums">
                    +{ach.rewardCoins} coins
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 font-display text-base font-bold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>

          <button
            type="button"
            onClick={onMainMenu}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
          >
            <Home className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
