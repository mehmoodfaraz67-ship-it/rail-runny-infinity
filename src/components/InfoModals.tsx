import { Check, Music, Smartphone, Trophy, Volume2, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../lib/characters';
import type { GameSettings } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  const toggleRow = (
    label: string,
    description: string,
    checked: boolean,
    onChange: (val: boolean) => void,
    icon: React.ReactNode,
  ) => (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#141d34] p-3.5">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-cyan-400">
          {icon}
        </div>
        <div>
          <div className="text-sm font-semibold text-white">{label}</div>
          <div className="text-xs text-slate-400">{description}</div>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-cyan-500' : 'bg-slate-700'
        }`}
      >
        <span
          className={`block h-5 w-5 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0f1628] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-2xl font-bold text-white">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {toggleRow(
            'Sound Effects',
            'Jump, slide, coin, and collision audio',
            settings.sfxEnabled,
            (val) => onUpdate({ sfxEnabled: val }),
            <Volume2 className="h-4 w-4" />,
          )}
          {toggleRow(
            'Synth Music',
            'Procedural arcade soundtrack during runs',
            settings.musicEnabled,
            (val) => onUpdate({ musicEnabled: val }),
            <Music className="h-4 w-4" />,
          )}
          {toggleRow(
            'Camera Shake',
            'Dynamic impact feedback on shield hit or crash',
            settings.cameraShake,
            (val) => onUpdate({ cameraShake: val }),
            <Smartphone className="h-4 w-4" />,
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Done
        </button>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How to Play"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0f1628] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-2xl font-bold text-white">How to Play</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close instructions"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#141d34] p-4">
            <h3 className="font-display text-sm font-bold text-cyan-300">Endless Run Controls</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
              <li className="flex justify-between">
                <span>Switch Lane</span>
                <span className="font-semibold text-white">A / D or Arrows / Swipe</span>
              </li>
              <li className="flex justify-between">
                <span>Jump</span>
                <span className="font-semibold text-white">W / Up / Space</span>
              </li>
              <li className="flex justify-between">
                <span>Slide / Fast Fall</span>
                <span className="font-semibold text-white">S / Down</span>
              </li>
              <li className="flex justify-between">
                <span>Pause</span>
                <span className="font-semibold text-white">Esc</span>
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#141d34] p-4">
            <h3 className="font-display text-sm font-bold text-emerald-300">Free Roam Controls</h3>
            <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
              <li className="flex justify-between">
                <span>Move Forward / Back</span>
                <span className="font-semibold text-white">W / S or Up / Down</span>
              </li>
              <li className="flex justify-between">
                <span>Move Left / Right</span>
                <span className="font-semibold text-white">A / D or Left / Right</span>
              </li>
              <li className="flex justify-between">
                <span>Walk Slowly</span>
                <span className="font-semibold text-white">Hold Shift</span>
              </li>
              <li className="flex justify-between">
                <span>Jump</span>
                <span className="font-semibold text-white">Space</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-3 rounded-xl border border-white/10 bg-[#141d34] p-4 text-xs text-slate-300 space-y-1.5">
          <div>
            <span className="font-semibold text-white">Obstacles:</span> Dodge full trains by switching lanes, jump over low striped barriers, and slide under high overhead gantries.
          </div>
          <div>
            <span className="font-semibold text-white">Power-Ups:</span> Grab Coin Magnet, Turbo Boost, Energy Shield (absorbs 1 hit), and 2x Score multipliers.
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-cyan-500 px-5 py-2.5 font-display text-sm font-bold text-slate-950 hover:bg-cyan-400"
        >
          Got It
        </button>
      </div>
    </div>
  );
}

export function AchievementsModal({
  completedIds,
  onClose,
}: {
  completedIds: string[];
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Achievements"
    >
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0f1628] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-2xl font-bold text-white">Achievements</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/12 bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 max-h-[58vh] space-y-2.5 overflow-y-auto pr-1">
          {ACHIEVEMENTS.map((ach) => {
            const done = completedIds.includes(ach.id);
            return (
              <div
                key={ach.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  done
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-white/10 bg-[#141d34]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-sm font-bold text-white">{ach.title}</span>
                    {done && <Check className="h-4 w-4 text-emerald-400" />}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{ach.description}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span
                    className={`text-xs font-semibold tabular-nums ${
                      done ? 'text-emerald-300' : 'text-amber-300'
                    }`}
                  >
                    +{ach.rewardCoins} Coins
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[44px] w-full rounded-xl bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Close
        </button>
      </div>
    </div>
  );
}
