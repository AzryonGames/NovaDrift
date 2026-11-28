import React, { useEffect, useMemo, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import {
  CAR_MODELS,
  CarModelId,
  Difficulty,
  loadSavedBestLaps,
  PLAYER_COLORS,
  RaceMode,
  TRACK_DEFINITIONS,
  TrackId,
} from '../types';
import { formatRaceTime } from './utils';

export type MainMenuAction = 'race' | 'championship' | 'garage' | 'howto';

interface MainMenuProps {
  carModelId: CarModelId;
  selectedColorHex: string;
  trackId: TrackId;
  raceMode: RaceMode;
  difficulty: Difficulty;
  muted: boolean;
  onNavigate: (action: MainMenuAction) => void;
  onToggleMute: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
}

const MENU_ITEMS: Array<{ id: MainMenuAction; label: string; subtitle: string }> = [
  { id: 'race', label: 'RACE', subtitle: 'Single 3-Lap Circuit' },
  { id: 'championship', label: 'CHAMPIONSHIP', subtitle: '3-Race Points Tour' },
  { id: 'garage', label: 'GARAGE', subtitle: 'Chassis & Livery' },
  { id: 'howto', label: 'HOW TO PLAY', subtitle: 'Controls & Systems' },
];

export const MainMenu: React.FC<MainMenuProps> = ({
  carModelId,
  selectedColorHex,
  trackId,
  raceMode,
  difficulty,
  muted,
  onNavigate,
  onToggleMute,
  onHoverSound,
  onClickSound,
}) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const carSpec = CAR_MODELS.find((m) => m.id === carModelId) ?? CAR_MODELS[0];
  const colorSpec = PLAYER_COLORS.find((c) => c.hex === selectedColorHex) ?? PLAYER_COLORS[0];
  const trackSpec = TRACK_DEFINITIONS.find((t) => t.id === trackId) ?? TRACK_DEFINITIONS[0];
  const savedBestLaps = useMemo(() => loadSavedBestLaps(), []);
  const bestLapMs = savedBestLaps[trackId] ?? null;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
          onHoverSound();
          return next;
        });
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev + 1) % MENU_ITEMS.length;
          onHoverSound();
          return next;
        });
      } else if (e.code === 'Enter') {
        e.preventDefault();
        onClickSound();
        onNavigate(MENU_ITEMS[selectedIndex].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIndex, onNavigate, onHoverSound, onClickSound]);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-4 sm:p-7 lg:p-10 [@media(max-height:540px)]:p-3">
      {/* Top Row: Title Top-Left + Sound Button Top-Right */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-3 mb-1 [@media(max-height:540px)]:hidden">
            <span className="block w-8 h-px bg-[#3FD0B6]" />
            <span className="text-xs font-semibold tracking-[0.22em] uppercase text-[#3FD0B6]">
              Orbital Grand Prix
            </span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl [@media(max-height:540px)]:text-2xl font-extrabold tracking-[0.16em] text-[#E9EEF2] leading-none">
            NOVA <span className="text-[#3FD0B6]">DRIFT</span>
          </h1>
        </div>

        <div className="pointer-events-auto flex items-center gap-3">
          <span className="hidden md:inline text-xs tracking-[0.16em] uppercase text-[#E9EEF2]/50">
            Drag to Rotate
          </span>
          <button
            type="button"
            onClick={() => {
              onClickSound();
              onToggleMute();
            }}
            onMouseEnter={onHoverSound}
            className="clip-chamfer-sm w-11 h-11 flex items-center justify-center bg-[#12171F]/85 border border-white/15 text-[#E9EEF2] hover:border-[#3FD0B6] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? (
              <VolumeX className="w-5 h-5 text-[#E8A24A]" />
            ) : (
              <Volume2 className="w-5 h-5 text-[#3FD0B6]" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom/Left Navigation & Setup Summary (Car sits open on centre-right desktop, upper-half portrait) */}
      <div className="flex flex-col md:flex-row [@media(max-height:540px)]:flex-row md:items-end [@media(max-height:540px)]:items-end justify-between gap-3 sm:gap-4 mt-auto">
        <div className="flex flex-col gap-3 sm:gap-6 [@media(max-height:540px)]:gap-2 max-w-sm w-full pointer-events-auto">
          {/* Vertical Navigation Menu with Percentage-Matched Animated Teal Indicator */}
          <nav aria-label="Main Navigation" className="relative flex flex-col">
            <div
              aria-hidden="true"
              className="absolute left-0 top-0 w-[3px] h-1/4 bg-[#3FD0B6] transition-transform duration-300 ease-out"
              style={{ transform: `translateY(${selectedIndex * 100}%)` }}
            />

            {MENU_ITEMS.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => {
                    if (selectedIndex !== idx) {
                      setSelectedIndex(idx);
                      onHoverSound();
                    }
                  }}
                  onFocus={() => setSelectedIndex(idx)}
                  onClick={() => {
                    onClickSound();
                    onNavigate(item.id);
                  }}
                  className={`group relative flex items-center justify-between h-11 sm:h-[52px] [@media(max-height:540px)]:h-9 pl-3.5 sm:pl-5 pr-3 sm:pr-4 text-left border-b border-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] ${
                    active ? 'bg-[#0F2A22]/55' : 'hover:bg-[#12171F]/45'
                  }`}
                >
                  <span
                    className={`font-display text-sm sm:text-xl [@media(max-height:540px)]:text-sm font-bold tracking-[0.14em] transition-transform duration-200 whitespace-nowrap ${
                      active
                        ? 'text-[#3FD0B6] translate-x-1'
                        : 'text-[#E9EEF2] group-hover:text-[#3FD0B6]'
                    }`}
                  >
                    {item.label}
                  </span>
                  <span className="text-xs text-[#E9EEF2]/60 whitespace-nowrap shrink-0 ml-3">
                    {item.subtitle}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Bottom-Left Selected Setup Summary */}
          <div className="clip-chamfer-sm bg-[#070B14]/80 border border-white/12 px-3.5 py-2.5 [@media(max-height:540px)]:py-1.5 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#E9EEF2]/55 uppercase tracking-wider">Machine</span>
              <span className="font-semibold text-[#E9EEF2] flex items-center gap-2 truncate">
                <span
                  className="inline-block w-2.5 h-2.5 rounded-full border border-white/30 shrink-0"
                  style={{ backgroundColor: selectedColorHex }}
                />
                <span className="truncate">
                  {carSpec.name} · {colorSpec.name}
                </span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#E9EEF2]/55 uppercase tracking-wider">
                {raceMode === 'championship' ? 'Series' : 'Circuit'}
              </span>
              <span className="font-semibold text-[#E9EEF2] truncate">
                {raceMode === 'championship' ? '3-Race Cup' : trackSpec.name}
                <span className="text-[#E8A24A] ml-2 uppercase">{difficulty}</span>
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs border-t border-white/10 pt-1 mt-0.5">
              <span className="text-[#E9EEF2]/55 uppercase tracking-wider">Track Best</span>
              <span className="font-display font-bold text-[#3FD0B6] tabular-nums">
                {formatRaceTime(bestLapMs)}
              </span>
            </div>
          </div>
        </div>

        {/* Desktop Subtle Keyboard Hint Bottom-Right */}
        <div className="hidden lg:flex items-center gap-4 text-xs text-[#E9EEF2]/55 tracking-wider">
          <span>↑↓ Navigate</span>
          <span aria-hidden="true">·</span>
          <span>Enter Select</span>
          <span aria-hidden="true">·</span>
          <span>Drag Car to Orbit</span>
        </div>
      </div>
    </div>
  );
};
