import { useRef, useState } from 'react';
import { Footprints, Magnet, Pause, Shield, Sparkles, Zap } from 'lucide-react';
import { POWERUP_DURATIONS, POWERUP_META } from '../game/constants';
import type { HUDState, PowerUpType } from '../types/game';

interface GameHUDProps {
  hud: HUDState;
  onPause: () => void;
  onFreeJoystick?: (x: number, y: number) => void;
  onFreeJump?: () => void;
  onToggleWalkMode?: () => void;
}

const POWERUP_KEYS: PowerUpType[] = ['magnet', 'boost', 'shield', 'multiplier'];

function PowerUpIcon({ type }: { type: PowerUpType }) {
  switch (type) {
    case 'magnet':
      return <Magnet className="h-4 w-4 text-rose-400" />;
    case 'boost':
      return <Zap className="h-4 w-4 text-cyan-400" />;
    case 'shield':
      return <Shield className="h-4 w-4 text-emerald-400" />;
    case 'multiplier':
      return <Sparkles className="h-4 w-4 text-amber-400" />;
  }
}

export function GameHUD({
  hud,
  onPause,
  onFreeJoystick,
  onFreeJump,
  onToggleWalkMode,
}: GameHUDProps) {
  const activeList = POWERUP_KEYS.filter((k) => hud.activePowerUps[k] > 0);
  const joyRef = useRef<HTMLDivElement | null>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el || !onFreeJoystick) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    onFreeJoystick(dx / maxR, dy / maxR);
  };

  if (hud.mode === 'freeroam') {
    const stateLabel =
      hud.movementState === 'airborne'
        ? 'Airborne'
        : hud.movementState === 'running'
          ? 'Running'
          : hud.movementState === 'walking'
            ? 'Walking'
            : 'Standing';

    return (
      <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
        {/* Top Bar */}
        <div className="flex items-start justify-between gap-3">
          <div className="rounded-xl border border-white/12 bg-[#0c1222]/90 px-3.5 py-2.5 shadow-lg">
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-lg font-bold tracking-tight text-white sm:text-xl">
                Free Roam
              </span>
              <span className="font-display text-xs font-semibold text-cyan-300 uppercase">
                {stateLabel}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-2 text-xs font-medium text-slate-300 tabular-nums">
              <span>{hud.distance} m</span>
              <span aria-hidden="true" className="text-slate-500">
                ·
              </span>
              <span>{hud.speedMultiplier.toFixed(1)} m/s</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#0c1222]/90 px-3 py-2 shadow-lg">
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <polygon points="12,2 21,10 12,22 3,10" fill="#38BDF8" />
                <polygon points="12,5 17,10 12,18 7,10" fill="#FEF08A" />
              </svg>
              <span className="font-display text-base font-bold text-cyan-300 tabular-nums">
                {hud.coins}
              </span>
            </div>

            {onToggleWalkMode && (
              <button
                type="button"
                onClick={onToggleWalkMode}
                className={`pointer-events-auto flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  hud.walkOnly
                    ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-[#0c1222]/90 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Footprints className="h-4 w-4" />
                <span>{hud.walkOnly ? 'Walk' : 'Run'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause game"
              className="pointer-events-auto flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#0c1222]/90 text-slate-100 transition-colors hover:bg-slate-800 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <Pause className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Bottom Controls: Virtual Joystick (touch/mouse) + Control Hint */}
        <div className="flex items-end justify-between gap-4">
          <div
            ref={joyRef}
            onPointerDown={(e) => {
              draggingRef.current = true;
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current) return;
              updateJoystick(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
              setKnobOffset({ x: 0, y: 0 });
              onFreeJoystick?.(0, 0);
            }}
            onPointerCancel={() => {
              draggingRef.current = false;
              setKnobOffset({ x: 0, y: 0 });
              onFreeJoystick?.(0, 0);
            }}
            className="pointer-events-auto relative flex h-24 w-24 touch-none items-center justify-center rounded-full border border-white/18 bg-[#0c1222]/75 sm:hidden"
            aria-label="Movement Joystick"
          >
            <div
              className="h-10 w-10 rounded-full border border-cyan-300/60 bg-cyan-400/35"
              style={{
                transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
              }}
            />
          </div>

          <div className="hidden sm:block mx-auto rounded-xl border border-white/10 bg-[#0c1222]/85 px-4 py-2 text-xs font-medium text-slate-300">
            W / A / S / D or Arrows Move · Hold Shift Walk · Space Jump · Esc Menu
          </div>

          {onFreeJump && (
            <button
              type="button"
              onClick={onFreeJump}
              className="pointer-events-auto flex h-14 w-16 items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-500/25 font-display text-xs font-bold text-cyan-200 sm:hidden"
            >
              JUMP
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar: Score, Active Power-Ups, Crystals + Pause */}
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-xl border border-white/12 bg-[#0c1222]/90 px-3.5 py-2.5 shadow-lg">
          <div className="flex items-baseline gap-2.5">
            <span className="font-display text-2xl font-bold tracking-tight text-white tabular-nums sm:text-3xl">
              {hud.score.toLocaleString()}
            </span>
            {hud.comboMultiplier > 1 && (
              <span className="font-display text-xs font-bold text-amber-400 tabular-nums">
                {hud.comboMultiplier}X
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs font-medium text-slate-300 tabular-nums">
            <span>{hud.distance} m</span>
            <span aria-hidden="true" className="text-slate-500">
              ·
            </span>
            <span className="text-cyan-400">{hud.speedMultiplier.toFixed(1)}x Pace</span>
          </div>
        </div>

        {/* Top-Center: Active Power-Up Timers */}
        {activeList.length > 0 && (
          <div className="hidden sm:flex flex-wrap items-center justify-center gap-2">
            {activeList.map((type) => {
              const remaining = hud.activePowerUps[type];
              const pct = Math.min(100, Math.max(0, (remaining / POWERUP_DURATIONS[type]) * 100));
              const meta = POWERUP_META[type];
              return (
                <div
                  key={type}
                  className="w-32 rounded-xl border border-white/12 bg-[#0c1222]/90 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-1.5 text-xs font-semibold text-white">
                    <span className="flex items-center gap-1.5">
                      <PowerUpIcon type={type} />
                      <span className="font-display tracking-wide">{meta.shortLabel}</span>
                    </span>
                    <span className="tabular-nums text-slate-300">{remaining.toFixed(1)}s</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-[width] duration-75"
                      style={{ width: `${pct}%`, backgroundColor: meta.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Top-Right: Crystal Counter & Pause Button */}
        <div className="flex items-center gap-2.5">
          <div className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-[#0c1222]/90 px-3.5 py-2 shadow-lg">
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <polygon points="12,2 21,10 12,22 3,10" fill="#38BDF8" />
              <polygon points="12,5 17,10 12,18 7,10" fill="#FEF08A" />
            </svg>
            <span className="font-display text-lg font-bold text-cyan-300 tabular-nums">
              {hud.coins}
            </span>
          </div>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="pointer-events-auto flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/15 bg-[#0c1222]/90 text-slate-100 transition-colors hover:bg-slate-800 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile Power-Up Row */}
      {activeList.length > 0 && (
        <div className="mt-2 flex sm:hidden flex-wrap justify-center gap-2">
          {activeList.map((type) => {
            const remaining = hud.activePowerUps[type];
            const pct = Math.min(100, Math.max(0, (remaining / POWERUP_DURATIONS[type]) * 100));
            const meta = POWERUP_META[type];
            return (
              <div
                key={type}
                className="w-28 rounded-lg border border-white/12 bg-[#0c1222]/90 px-2.5 py-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-semibold text-white">
                  <span className="flex items-center gap-1">
                    <PowerUpIcon type={type} />
                    <span>{meta.shortLabel}</span>
                  </span>
                  <span className="tabular-nums text-slate-300">{remaining.toFixed(0)}s</span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${pct}%`, backgroundColor: meta.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div />
    </div>
  );
}
