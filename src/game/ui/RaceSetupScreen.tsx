import React, { useEffect, useMemo } from 'react';
import { ArrowLeft, ArrowRight, Play, Trophy, Volume2, VolumeX } from 'lucide-react';
import { getTrackMinimapPath } from '../track';
import {
  Difficulty,
  loadSavedBestLaps,
  RaceMode,
  TRACK_DEFINITIONS,
  TrackId,
} from '../types';
import { formatRaceTime } from './utils';

interface RaceSetupScreenProps {
  raceMode: RaceMode;
  trackId: TrackId;
  difficulty: Difficulty;
  muted: boolean;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectDifficulty: (diff: Difficulty) => void;
  onStartRace: () => void;
  onBack: () => void;
  onToggleMute: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
  onBackSound: () => void;
}

const DIFFICULTY_INFO: Record<Difficulty, { label: string; range: string }> = {
  easy: { label: 'Easy', range: 'AI 285–300 km/h' },
  normal: { label: 'Normal', range: 'AI 300–318 km/h' },
  hard: { label: 'Hard', range: 'AI 315–332 km/h' },
};

export const RaceSetupScreen: React.FC<RaceSetupScreenProps> = ({
  raceMode,
  trackId,
  difficulty,
  muted,
  onSelectTrack,
  onSelectDifficulty,
  onStartRace,
  onBack,
  onToggleMute,
  onHoverSound,
  onClickSound,
  onBackSound,
}) => {
  const savedBestLaps = useMemo(() => loadSavedBestLaps(), []);
  const trackMinimaps = useMemo(
    () =>
      Object.fromEntries(
        TRACK_DEFINITIONS.map((t) => [
          t.id,
          getTrackMinimapPath(t.id)
            .map((pt) => `${(pt.x * 100).toFixed(1)},${(pt.y * 100).toFixed(1)}`)
            .join(' '),
        ])
      ) as Record<TrackId, string>,
    []
  );

  const currentTrackIdx = Math.max(
    0,
    TRACK_DEFINITIONS.findIndex((t) => t.id === trackId)
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (raceMode === 'single' && (e.code === 'ArrowLeft' || e.code === 'KeyA')) {
        e.preventDefault();
        const nextIdx = (currentTrackIdx - 1 + TRACK_DEFINITIONS.length) % TRACK_DEFINITIONS.length;
        onClickSound();
        onSelectTrack(TRACK_DEFINITIONS[nextIdx].id);
      } else if (raceMode === 'single' && (e.code === 'ArrowRight' || e.code === 'KeyD')) {
        e.preventDefault();
        const nextIdx = (currentTrackIdx + 1) % TRACK_DEFINITIONS.length;
        onClickSound();
        onSelectTrack(TRACK_DEFINITIONS[nextIdx].id);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        onClickSound();
        onStartRace();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onBackSound();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    raceMode,
    currentTrackIdx,
    onSelectTrack,
    onStartRace,
    onBack,
    onClickSound,
    onBackSound,
  ]);

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3.5 sm:p-6 lg:p-8 [@media(max-height:540px)]:p-2.5">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <div className="pointer-events-auto flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => {
              onBackSound();
              onBack();
            }}
            onMouseEnter={onHoverSound}
            className="clip-chamfer-sm h-11 [@media(max-height:540px)]:h-9 px-4 bg-[#12171F]/88 border border-white/15 hover:border-[#3FD0B6] text-xs font-semibold uppercase tracking-wider text-[#E9EEF2] flex items-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
          >
            <ArrowLeft className="w-4 h-4 text-[#3FD0B6]" />
            <span>Back</span>
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl [@media(max-height:540px)]:text-lg font-bold tracking-[0.18em] text-[#E9EEF2] leading-none">
              {raceMode === 'championship' ? 'CHAMPIONSHIP' : 'RACE SETUP'}
            </h2>
            <p className="text-xs text-[#E9EEF2]/60 mt-1 [@media(max-height:540px)]:hidden">
              {raceMode === 'championship'
                ? '3-Race Points Series · Fixed Circuit Order'
                : 'Select circuit and AI difficulty · ← → switch'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClickSound();
            onToggleMute();
          }}
          onMouseEnter={onHoverSound}
          className="pointer-events-auto clip-chamfer-sm w-11 h-11 [@media(max-height:540px)]:w-9 [@media(max-height:540px)]:h-9 flex items-center justify-center bg-[#12171F]/88 border border-white/15 hover:border-[#3FD0B6] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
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

      {/* Setup Content: Left-aligned on desktop so right-side 3D car remains open; stacked below car on portrait */}
      <div className="pointer-events-auto w-full md:max-w-[680px] lg:max-w-[740px] [@media(max-height:540px)]:max-w-[620px] mt-auto md:my-auto [@media(max-height:540px)]:my-auto flex flex-col gap-2.5 sm:gap-4 [@media(max-height:540px)]:gap-2">
        {raceMode === 'single' ? (
          /* Single Race: Three Large Track Cards with Real SVG Minimaps */
          <div className="grid grid-cols-3 gap-2 sm:gap-3.5">
            {TRACK_DEFINITIONS.map((track) => {
              const active = track.id === trackId;
              const bestMs = savedBestLaps[track.id] ?? null;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => {
                    onClickSound();
                    onSelectTrack(track.id);
                  }}
                  onMouseEnter={onHoverSound}
                  className={`clip-chamfer text-left p-2.5 sm:p-4 [@media(max-height:540px)]:p-2 border flex flex-col justify-between gap-2 [@media(max-height:540px)]:gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] ${
                    active
                      ? 'bg-[#0F2A22]/88 border-[#3FD0B6]'
                      : 'bg-[#070B14]/82 border-white/14 hover:border-white/40'
                  }`}
                >
                  {/* Real Track Curve Minimap */}
                  <div className="w-full h-18 sm:h-28 [@media(max-height:540px)]:h-12 flex items-center justify-center bg-[#12171F]/70 border border-white/8 p-1.5 sm:p-2">
                    <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
                      <polygon
                        points={trackMinimaps[track.id]}
                        fill="none"
                        stroke={active ? '#3FD0B6' : '#4F7A5A'}
                        strokeOpacity={active ? 0.95 : 0.7}
                        strokeWidth="4.2"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points={trackMinimaps[track.id]}
                        fill="none"
                        stroke="#E9EEF2"
                        strokeOpacity={active ? 0.85 : 0.35}
                        strokeWidth="1.2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div>
                    <h3
                      className={`font-display text-xs sm:text-base [@media(max-height:540px)]:text-xs font-bold tracking-wider truncate ${
                        active ? 'text-[#3FD0B6]' : 'text-[#E9EEF2]'
                      }`}
                    >
                      {track.name}
                    </h3>
                    <p className="text-xs text-[#E9EEF2]/65 mt-1 leading-snug hidden sm:block [@media(max-height:540px)]:hidden">
                      {track.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/10 pt-1.5 sm:pt-2 text-xs">
                    <span className="text-[#E9EEF2]/55 hidden sm:inline [@media(max-height:540px)]:hidden">
                      Best Lap
                    </span>
                    <span className="font-display font-bold text-[#E8A24A] tabular-nums">
                      {formatRaceTime(bestMs)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          /* Championship Mode: 3-Race Order Sequence */
          <div className="clip-chamfer bg-[#070B14]/84 border border-[#E8A24A]/35 p-3.5 sm:p-5 [@media(max-height:540px)]:p-2.5 flex flex-col gap-2.5 sm:gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 [@media(max-height:540px)]:pb-1.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#E8A24A]">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>Championship 3-Race Sequence</span>
              </div>
              <span className="text-xs text-[#E9EEF2]/65 hidden sm:inline">
                Points: 25 · 18 · 15 · 12 · 10 · 8 · 6 · 4
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
              {TRACK_DEFINITIONS.map((track, idx) => (
                <div
                  key={track.id}
                  className="clip-chamfer-sm bg-[#12171F]/80 border border-white/12 p-2.5 sm:p-3 [@media(max-height:540px)]:p-2 flex sm:flex-col items-center sm:items-stretch gap-2.5 sm:gap-2"
                >
                  <div className="w-12 h-12 sm:w-full sm:h-20 [@media(max-height:540px)]:h-11 shrink-0 bg-[#070B14]/70 border border-white/10 p-1.5 flex items-center justify-center">
                    <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
                      <polygon
                        points={trackMinimaps[track.id]}
                        fill="none"
                        stroke="#E8A24A"
                        strokeOpacity="0.85"
                        strokeWidth="4.2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1 text-xs text-[#3FD0B6] font-semibold">
                      <span>Race {idx + 1}</span>
                      {idx < TRACK_DEFINITIONS.length - 1 && (
                        <ArrowRight className="w-3.5 h-3.5 text-[#E9EEF2]/40 hidden sm:block" />
                      )}
                    </div>
                    <div className="font-display text-xs sm:text-sm font-bold text-[#E9EEF2] truncate mt-0.5">
                      {track.name}
                    </div>
                    <div className="text-xs text-[#E9EEF2]/60 truncate mt-0.5">
                      Best {formatRaceTime(savedBestLaps[track.id] ?? null)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Difficulty Selector + Large Start Race Button */}
        <div className="clip-chamfer-sm bg-[#070B14]/86 border border-white/14 p-3 sm:p-4 [@media(max-height:540px)]:p-2 flex flex-col sm:flex-row [@media(max-height:540px)]:flex-row items-stretch sm:items-center [@media(max-height:540px)]:items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between sm:justify-start gap-3 text-xs">
              <span className="text-[#E9EEF2]/60 uppercase tracking-wider">Difficulty</span>
              <span className="text-[#3FD0B6] font-medium tabular-nums">
                {DIFFICULTY_INFO[difficulty].range}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#12171F] p-1 border border-white/10">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => {
                const active = d === difficulty;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      onClickSound();
                      onSelectDifficulty(d);
                    }}
                    onMouseEnter={onHoverSound}
                    className={`px-3 sm:px-3.5 py-1.5 sm:py-2 [@media(max-height:540px)]:py-1 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] ${
                      active
                        ? 'bg-[#3FD0B6] text-[#070B14]'
                        : 'text-[#E9EEF2]/75 hover:text-[#E9EEF2]'
                    }`}
                  >
                    {DIFFICULTY_INFO[d].label}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onClickSound();
              onStartRace();
            }}
            onMouseEnter={onHoverSound}
            className="clip-chamfer-sm px-7 sm:px-8 py-3 sm:py-3.5 [@media(max-height:540px)]:py-2.5 bg-[#3FD0B6] hover:brightness-110 active:scale-[0.99] text-[#070B14] font-display text-xs sm:text-base font-extrabold uppercase tracking-[0.18em] flex items-center justify-center gap-2.5 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#E9EEF2]"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>{raceMode === 'championship' ? 'Start Cup' : 'Start Race'}</span>
          </button>
        </div>
      </div>

      {/* Subtle footer spacer on desktop */}
      <div className="hidden md:flex [@media(max-height:540px)]:hidden items-center justify-between text-xs text-[#E9EEF2]/50">
        <span>3 Laps · 8 Racers · Start P8</span>
        <span>Enter to Launch · Esc Back</span>
      </div>
    </div>
  );
};
