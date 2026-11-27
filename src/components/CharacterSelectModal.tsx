import { Check, Lock, X } from 'lucide-react';
import { CHARACTERS } from '../lib/characters';
import type { CharacterDefinition, CharacterId } from '../types/game';

interface CharacterSelectModalProps {
  totalCoins: number;
  selectedCharacter: CharacterId;
  unlockedCharacters: CharacterId[];
  onSelect: (id: CharacterId) => void;
  onUnlock: (id: CharacterId) => void;
  onClose: () => void;
}

function AnimeStyleEmblem({ char }: { char: CharacterDefinition }) {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="14" fill="#131c31" />
      {/* Anime layered hair */}
      <path d="M21 18C21 10 26 7 32 7C38 7 43 10 43 18V32H21V18Z" fill={char.hairColor} />
      {/* Face */}
      <ellipse cx="32" cy="18" rx="6.5" ry="7.2" fill="#fce2d2" />
      {/* Parted bangs & side locks */}
      <path
        d="M23 16C23 10 27 8 32 8C37 8 41 10 41 16L39 24H37L34 15L32 18L30 15L27 24H25L23 16Z"
        fill={char.hairColor}
      />
      {/* Yellow collar */}
      <rect x="28" y="25" width="8" height="3.5" rx="1" fill={char.trimColor} />
      {/* Zip-up jacket */}
      <path d="M23 28L41 28L42 41H22L23 28Z" fill={char.jacketColor} />
      {/* White zipper */}
      <rect x="31.2" y="28" width="1.6" height="13" fill="#f8fafc" />
      {/* Yellow waist hem */}
      <rect x="22" y="39" width="20" height="2.5" fill={char.trimColor} />
      {/* Pleated skirt */}
      <path d="M22 41.5L42 41.5L44 48H20L22 41.5Z" fill={char.skirtColor} />
      {/* Legs & knee-high socks */}
      <rect x="24" y="48" width="6" height="4" fill="#fce2d2" />
      <rect x="34" y="48" width="6" height="4" fill="#fce2d2" />
      <rect x="24" y="51.5" width="6" height="5.5" fill={char.sockColor} />
      <rect x="34" y="51.5" width="6" height="5.5" fill={char.sockColor} />
      {/* Teal sneakers */}
      <rect x="23" y="56.5" width="7.5" height="3" rx="1.2" fill={char.shoeColor} />
      <rect x="33.5" y="56.5" width="7.5" height="3" rx="1.2" fill={char.shoeColor} />
    </svg>
  );
}

export function CharacterSelectModal({
  totalCoins,
  selectedCharacter,
  unlockedCharacters,
  onSelect,
  onUnlock,
  onClose,
}: CharacterSelectModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Runner Style Selection"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0f1628] p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Akane Styles</h2>
            <p className="mt-0.5 text-sm text-slate-400">
              Unlock outfit colorways using collected crystals
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#162038] px-3 py-1.5">
              <span className="text-xs font-semibold text-cyan-300 tabular-nums">
                {totalCoins.toLocaleString()} Crystals
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close style selection"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/12 bg-slate-800/80 text-slate-200 hover:bg-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {CHARACTERS.map((char) => {
            const isUnlocked = unlockedCharacters.includes(char.id);
            const isSelected = selectedCharacter === char.id;
            const canAfford = totalCoins >= char.cost;

            return (
              <div
                key={char.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-cyan-400 bg-[#15223d]'
                    : 'border-white/10 bg-[#121b30]'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <AnimeStyleEmblem char={char} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-white">{char.name}</h3>
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: char.accentColor }}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs font-medium text-slate-300">{char.tagline}</p>
                    <p className="mt-1 text-xs text-slate-400">{char.speedFeel}</p>
                  </div>
                </div>

                <div className="mt-4">
                  {isSelected ? (
                    <div className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-300">
                      <Check className="h-4 w-4" />
                      <span>Active Style</span>
                    </div>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelect(char.id)}
                      className="min-h-[40px] w-full rounded-lg bg-slate-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-600"
                    >
                      Equip Style
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onUnlock(char.id)}
                      className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                        canAfford
                          ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                          : 'cursor-not-allowed bg-slate-800 text-slate-500'
                      }`}
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span className="tabular-nums">Unlock · {char.cost} Crystals</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
