import React, { useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Flame,
  Gamepad2,
  Pause,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { InputManager } from '../input';
import { HudSnapshot, PowerUpType } from '../types';
import { formatRaceTime, ordinalSuffix } from './utils';

interface RaceHUDProps {
  hud: HudSnapshot;
  input: InputManager;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

function powerUpMeta(type: PowerUpType | null): {
  label: string;
  accent: string;
  border: string;
  bg: string;
} {
  if (type === 'shield') {
    return {
      label: 'SHIELD',
      accent: 'text-[#3FD0B6]',
      border: 'border-[#3FD0B6]',
      bg: 'bg-[#0F2A22]/90',
    };
  }
  if (type === 'turbo') {
    return {
      label: 'TURBO',
      accent: 'text-[#E8A24A]',
      border: 'border-[#E8A24A]',
      bg: 'bg-[#12171F]/92',
    };
  }
  if (type === 'emp') {
    return {
      label: 'EMP',
      accent: 'text-[#E8A24A]',
      border: 'border-[#E8A24A]',
      bg: 'bg-[#12171F]/92',
    };
  }
  return {
    label: 'EMPTY',
    accent: 'text-[#E9EEF2]/35',
    border: 'border-white/15',
    bg: 'bg-[#070B14]/84',
  };
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  hud,
  input,
  onToggleCamera,
  onToggleMute,
  onPause,
}) => {
  const [forceTouchPads, setForceTouchPads] = useState(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  });

  const bindTouch = (control: 'left' | 'right' | 'brake' | 'drift' | 'nitro') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      input.setTouchControl(control, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      input.setTouchControl(control, false);
    },
    onPointerCancel: () => input.setTouchControl(control, false),
    onLostPointerCapture: () => input.setTouchControl(control, false),
  });

  const minimapPoints = hud.minimapPath
    .map((pt) => `${(pt.x * 100).toFixed(1)},${(pt.y * 100).toFixed(1)}`)
    .join(' ');

  const pMeta = powerUpMeta(hud.heldPowerUp);

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-5 z-20">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left: Position, Lap, Gaps & Status */}
        <div className="flex flex-col gap-2">
          <div className="flex items-stretch gap-2">
            <div className="rounded-xl bg-[#070B14]/88 border border-[#3FD0B6]/30 px-3.5 py-2 flex items-baseline gap-1.5">
              <span className="text-3xl sm:text-4xl font-bold leading-none text-[#E9EEF2] tabular-nums">
                {hud.position}
              </span>
              <span className="text-xs font-bold text-[#3FD0B6]">
                {ordinalSuffix(hud.position)}
              </span>
              <span className="text-xs text-[#E9EEF2]/45 ml-0.5 tabular-nums">
                /{hud.totalCars}
              </span>
            </div>

            <div className="rounded-xl bg-[#070B14]/88 border border-white/15 px-3.5 py-2 flex flex-col justify-center">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#E9EEF2]/55">
                Lap
              </span>
              <span className="text-lg sm:text-xl font-bold leading-tight text-[#E9EEF2] tabular-nums">
                {hud.lap}
                <span className="text-sm text-[#E9EEF2]/45">/{hud.totalLaps}</span>
              </span>
            </div>

            {/* Gaps Ahead / Behind */}
            <div className="rounded-xl bg-[#070B14]/88 border border-white/15 px-3 py-1.5 hidden sm:flex flex-col justify-center text-[11px] tabular-nums">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#E9EEF2]/50 uppercase tracking-wider">Ahead</span>
                <span className="font-bold text-[#3FD0B6]">
                  {hud.gapAheadSec !== null ? `-${hud.gapAheadSec.toFixed(2)}s` : 'LEAD'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#E9EEF2]/50 uppercase tracking-wider">Behind</span>
                <span className="font-bold text-[#E8A24A]">
                  {hud.gapBehindSec !== null ? `+${hud.gapBehindSec.toFixed(2)}s` : '--'}
                </span>
              </div>
            </div>
          </div>

          {/* Championship & Circuit Badge + Active Driving State Indicators */}
          <div className="flex flex-wrap items-center gap-1.5">
            {hud.championship.active && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#12171F]/92 border border-[#E8A24A]/50 text-[10px] font-bold tracking-widest uppercase text-[#E8A24A]">
                Cup {hud.championship.raceIndex + 1}/{hud.championship.totalRaces} · {hud.trackName}
              </span>
            )}
            {hud.isSlipstreaming && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#0F2A22]/92 border border-[#3FD0B6]/55 text-[10px] font-bold tracking-widest uppercase text-[#3FD0B6]">
                Slipstream
              </span>
            )}
            {hud.isDrifting && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#12171F]/92 border border-[#E8A24A]/60 text-[10px] font-bold tracking-widest uppercase text-[#E8A24A]">
                Drift +Nitro
              </span>
            )}
            {hud.isBoosting && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#0F2A22]/92 border border-[#3FD0B6] text-[10px] font-bold tracking-widest uppercase text-[#E9EEF2]">
                Boost Engaged
              </span>
            )}
            {hud.shieldImmune && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#0F2A22]/92 border border-[#3FD0B6] text-[10px] font-bold tracking-widest uppercase text-[#3FD0B6]">
                Shield Immune
              </span>
            )}
            {hud.empSlowed && (
              <span className="px-2.5 py-0.5 rounded-md bg-[#2A1414]/92 border border-[#E8A24A] text-[10px] font-bold tracking-widest uppercase text-[#E8A24A]">
                EMP Disrupted
              </span>
            )}
          </div>
        </div>

        {/* Top-Right: Timers + Minimap + Utility Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <div className="rounded-xl bg-[#070B14]/88 border border-white/15 px-3 py-1.5 text-right hidden sm:block">
              <div className="text-[10px] uppercase tracking-[0.18em] text-[#E9EEF2]/55">
                Time · Best · Record
              </div>
              <div className="text-sm font-bold text-[#E9EEF2] tabular-nums">
                {formatRaceTime(hud.raceTimeMs)}
                <span className="text-[#3FD0B6] ml-2 text-xs">
                  {formatRaceTime(hud.bestLapMs)}
                </span>
                <span className="text-[#E8A24A] ml-2 text-xs">
                  {formatRaceTime(hud.savedBestLapMs)}
                </span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleCamera}
                className="p-2 rounded-lg bg-[#070B14]/88 border border-white/15 text-[#E9EEF2] hover:border-[#3FD0B6]/60 transition-colors cursor-pointer"
                title={`Camera: ${hud.cameraMode.toUpperCase()} (C)`}
              >
                <Camera className="w-4 h-4 text-[#3FD0B6]" />
              </button>
              <button
                type="button"
                onClick={() => setForceTouchPads((v) => !v)}
                className={`p-2 rounded-lg bg-[#070B14]/88 border transition-colors cursor-pointer ${
                  forceTouchPads ? 'border-[#3FD0B6] text-[#3FD0B6]' : 'border-white/15 text-[#E9EEF2]/70'
                }`}
                title="Toggle On-Screen Touch Controls"
              >
                <Gamepad2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                className="p-2 rounded-lg bg-[#070B14]/88 border border-white/15 text-[#E9EEF2] hover:border-[#3FD0B6]/60 transition-colors cursor-pointer"
                title={hud.muted ? 'Unmute' : 'Mute'}
              >
                {hud.muted ? (
                  <VolumeX className="w-4 h-4 text-[#E8A24A]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#3FD0B6]" />
                )}
              </button>
              <button
                type="button"
                onClick={onPause}
                className="p-2 rounded-lg bg-[#070B14]/88 border border-white/15 text-[#E9EEF2] hover:border-[#E8A24A]/70 transition-colors cursor-pointer"
                title="Pause (P)"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Minimap */}
          <div className="rounded-xl bg-[#070B14]/84 border border-[#3FD0B6]/25 p-1.5 w-24 h-24 sm:w-28 sm:h-28">
            <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
              <polygon
                points={minimapPoints}
                fill="none"
                stroke="#4F7A5A"
                strokeOpacity="0.6"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <polygon
                points={minimapPoints}
                fill="none"
                stroke="#E9EEF2"
                strokeOpacity="0.3"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {hud.minimapDots.map((dot, idx) =>
                dot.isPlayer ? null : (
                  <circle
                    key={idx}
                    cx={dot.x * 100}
                    cy={dot.y * 100}
                    r="2.4"
                    fill={dot.colorHex}
                    opacity="0.88"
                  />
                )
              )}
              {hud.minimapDots
                .filter((d) => d.isPlayer)
                .map((dot, idx) => (
                  <circle
                    key={`p-${idx}`}
                    cx={dot.x * 100}
                    cy={dot.y * 100}
                    r="4.2"
                    fill="#3FD0B6"
                    stroke="#070B14"
                    strokeWidth="1.5"
                  />
                ))}
            </svg>
          </div>
        </div>
      </div>

      {/* Center Announcements: Countdown / Wrong Way / Hazard / Notifications */}
      <div className="flex flex-col items-center justify-center my-auto gap-2">
        {hud.phase === 'countdown' && (
          <div className="text-center">
            <div className="text-7xl sm:text-8xl font-bold tracking-wider text-[#E9EEF2] drop-shadow-[0_0_28px_rgba(63,208,182,0.55)] tabular-nums">
              {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
            </div>
            <div className="text-xs uppercase tracking-[0.35em] text-[#3FD0B6] mt-1">
              {hud.trackName}
            </div>
          </div>
        )}

        {hud.phase === 'racing' && hud.wrongWay && (
          <div className="px-6 py-2.5 rounded-xl bg-[#2B1014]/94 border-2 border-[#E8A24A] text-center shadow-lg">
            <div className="flex items-center justify-center gap-2 text-xl sm:text-2xl font-bold tracking-[0.25em] uppercase text-[#E8A24A]">
              <AlertTriangle className="w-6 h-6" />
              <span>WRONG WAY</span>
            </div>
            <div className="text-[11px] font-semibold tracking-[0.2em] uppercase text-[#E9EEF2]">
              Accelerate Forward (W / ↑)
            </div>
          </div>
        )}

        {hud.phase === 'racing' && !hud.wrongWay && hud.hazardAheadDist !== null && (
          <div className="px-4 py-1.5 rounded-xl bg-[#1F170B]/90 border border-[#E8A24A]/80 text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold tracking-[0.2em] uppercase text-[#E8A24A] tabular-nums">
              <AlertTriangle className="w-4 h-4" />
              <span>DEBRIS AHEAD · {hud.hazardAheadDist}M</span>
            </div>
          </div>
        )}

        {hud.phase === 'racing' && hud.shieldBroken && (
          <div className="px-4 py-1.5 rounded-xl bg-[#2A1214]/92 border border-[#E8A24A]/70 text-center">
            <div className="text-xs font-bold tracking-[0.22em] uppercase text-[#E8A24A]">
              SHIELD DEPLETED · SPEED REDUCED (RECHARGING)
            </div>
          </div>
        )}

        {hud.phase === 'racing' && hud.notification && (
          <div
            key={hud.notification.id}
            className={`px-5 py-2 rounded-xl bg-[#070B14]/90 border text-center transition-all ${
              hud.notification.tone === 'amber'
                ? 'border-[#E8A24A]/70 text-[#E8A24A]'
                : hud.notification.tone === 'red'
                  ? 'border-[#E85A4A]/80 text-[#E8A24A]'
                  : hud.notification.tone === 'teal'
                    ? 'border-[#3FD0B6]/70 text-[#3FD0B6]'
                    : 'border-white/30 text-[#E9EEF2]'
            }`}
          >
            <div className="text-lg sm:text-xl font-bold tracking-widest uppercase">
              {hud.notification.text}
            </div>
            {hud.notification.subtext && (
              <div className="text-[11px] font-semibold tracking-[0.22em] uppercase text-[#E9EEF2]/80">
                {hud.notification.subtext}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Row: Touch Pads (optional/mobile) + Telemetry (Speed, Nitro, Shield, Power-Up) */}
      <div className="flex items-end justify-between gap-3">
        {/* Left Touch Steer Cluster */}
        {forceTouchPads ? (
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              {...bindTouch('left')}
              className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-[#070B14]/88 border border-[#3FD0B6]/40 active:bg-[#3FD0B6]/30 flex items-center justify-center text-2xl font-bold text-[#E9EEF2] select-none"
            >
              ◀
            </button>
            <button
              type="button"
              {...bindTouch('right')}
              className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-[#070B14]/88 border border-[#3FD0B6]/40 active:bg-[#3FD0B6]/30 flex items-center justify-center text-2xl font-bold text-[#E9EEF2] select-none"
            >
              ▶
            </button>
          </div>
        ) : (
          <div className="hidden sm:block text-[11px] uppercase tracking-[0.18em] text-[#E9EEF2]/45">
            {hud.cameraMode === 'chase' ? 'Chase Cam' : 'Hood Cam'} · E Power-Up · R Recenter
          </div>
        )}

        {/* Center/Right Speedometer + Nitro + Shield + Power-Up Slot */}
        <div className="pointer-events-auto rounded-2xl bg-[#070B14]/90 border border-[#3FD0B6]/30 px-3.5 py-2.5 sm:px-5 sm:py-3 flex items-center gap-3.5 sm:gap-5 ml-auto">
          {/* Speed + Bars */}
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-4xl font-bold leading-none text-[#E9EEF2] tabular-nums">
                {hud.speedKmh}
              </span>
              <span className="text-[10px] sm:text-[11px] font-semibold tracking-widest text-[#E9EEF2]/55">
                KM/H
              </span>
            </div>

            {/* Nitro Bar */}
            <div className="mt-1.5 flex items-center gap-2">
              <Flame
                className={`w-3.5 h-3.5 ${
                  hud.isBoosting ? 'text-[#E8A24A]' : 'text-[#3FD0B6]'
                }`}
              />
              <div className="w-24 sm:w-36 h-2 rounded-full bg-[#12171F] overflow-hidden border border-white/10">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${hud.nitro}%`,
                    background: hud.isBoosting
                      ? 'linear-gradient(90deg, #3FD0B6, #E8A24A)'
                      : 'linear-gradient(90deg, #4F7A5A, #3FD0B6)',
                  }}
                />
              </div>
              <span className="text-[10px] font-bold text-[#3FD0B6] tabular-nums w-7 text-right">
                {hud.nitro}%
              </span>
            </div>

            {/* Shield Bar */}
            <div className="mt-1 flex items-center gap-2">
              <Shield
                className={`w-3.5 h-3.5 ${
                  hud.shieldBroken || hud.shield < 30 ? 'text-[#E8A24A]' : 'text-[#4F7A5A]'
                }`}
              />
              <div className="w-24 sm:w-36 h-2 rounded-full bg-[#12171F] overflow-hidden border border-white/10">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${hud.shield}%`,
                    background:
                      hud.shieldBroken || hud.shield < 30
                        ? '#E8A24A'
                        : hud.shieldImmune
                          ? '#3FD0B6'
                          : 'linear-gradient(90deg, #0F2A22, #4F7A5A)',
                  }}
                />
              </div>
              <span
                className={`text-[10px] font-bold tabular-nums w-7 text-right ${
                  hud.shieldBroken || hud.shield < 30 ? 'text-[#E8A24A]' : 'text-[#E9EEF2]/80'
                }`}
              >
                {hud.shield}%
              </span>
            </div>
          </div>

          {/* Power-Up Slot (Click or Press E) */}
          <button
            type="button"
            onClick={() => input.triggerPowerUp()}
            disabled={!hud.heldPowerUp}
            className={`w-16 h-16 sm:w-18 sm:h-18 rounded-xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${pMeta.bg} ${pMeta.border} ${
              hud.heldPowerUp ? 'cursor-pointer hover:brightness-110' : 'cursor-default opacity-75'
            }`}
            title="Activate Power-Up (E)"
          >
            {hud.heldPowerUp === 'shield' ? (
              <Shield className="w-5 h-5 text-[#3FD0B6]" />
            ) : hud.heldPowerUp === 'turbo' ? (
              <Flame className="w-5 h-5 text-[#E8A24A]" />
            ) : (
              <Zap className={`w-5 h-5 ${pMeta.accent}`} />
            )}
            <span className={`text-[10px] font-bold tracking-wider uppercase ${pMeta.accent}`}>
              {pMeta.label}
            </span>
            <span className="text-[9px] font-semibold tracking-widest uppercase text-[#E9EEF2]/55">
              {hud.heldPowerUp ? 'KEY E' : 'ITEM'}
            </span>
          </button>
        </div>

        {/* Right Touch Action Cluster */}
        {forceTouchPads && (
          <div className="pointer-events-auto flex items-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                input.triggerPowerUp();
              }}
              disabled={!hud.heldPowerUp}
              className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border flex flex-col items-center justify-center text-[10px] font-bold uppercase tracking-wider select-none ${
                hud.heldPowerUp
                  ? 'bg-[#0F2A22]/92 border-[#3FD0B6] text-[#3FD0B6] active:bg-[#3FD0B6]/30'
                  : 'bg-[#070B14]/75 border-white/15 text-[#E9EEF2]/35'
              }`}
            >
              <Zap className="w-4 h-4 mb-0.5" />
              <span>{hud.heldPowerUp ? hud.heldPowerUp : 'Item'}</span>
            </button>
            <button
              type="button"
              {...bindTouch('brake')}
              className="w-13 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#070B14]/88 border border-white/25 active:bg-white/20 flex items-center justify-center text-[11px] font-bold uppercase tracking-wider text-[#E9EEF2] select-none"
            >
              Brake
            </button>
            <button
              type="button"
              {...bindTouch('drift')}
              className="w-14 h-16 sm:w-18 sm:h-18 rounded-2xl bg-[#070B14]/88 border border-[#E8A24A]/55 active:bg-[#E8A24A]/30 flex items-center justify-center text-xs font-bold uppercase tracking-wider text-[#E8A24A] select-none"
            >
              Drift
            </button>
            <button
              type="button"
              {...bindTouch('nitro')}
              className="w-15 h-20 sm:w-20 sm:h-24 rounded-2xl bg-[#0F2A22]/92 border border-[#3FD0B6]/70 active:bg-[#3FD0B6]/35 flex items-center justify-center text-xs font-bold uppercase tracking-wider text-[#3FD0B6] select-none"
            >
              Nitro
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
