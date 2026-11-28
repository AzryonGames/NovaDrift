import React, { useEffect, useState } from 'react';
import { LoadingProgress } from '../types';

interface LoadingScreenProps {
  progress: LoadingProgress;
  fadingOut: boolean;
  onContinue: () => void;
}

const DRIVING_TIPS = [
  'Hold SPACE in sharp hairpins to drift and rapidly charge your Nitro meter.',
  'Draft closely behind rival hypercars to engage Slipstream and surge past.',
  'Watch for amber beacons 70 meters ahead of drifting space debris — one lane is always clear.',
  'Collect Shield, Turbo, and EMP crystals on track and trigger them anytime with E.',
  'If your Shield hits zero, your systems slow for 2 seconds — hit green recharge pads to stay armored.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  progress,
  fadingOut,
  onContinue,
}) => {
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setTipIndex((i) => (i + 1) % DRIVING_TIPS.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!progress.ready || fadingOut) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onContinue();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [progress.ready, fadingOut, onContinue]);

  return (
    <div
      onClick={() => {
        if (progress.ready && !fadingOut) onContinue();
      }}
      className={`fixed inset-0 z-40 flex flex-col items-center justify-between px-6 py-6 sm:py-10 md:py-14 [@media(max-height:540px)]:py-3 bg-[#070B14]/82 transition-opacity duration-400 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      } ${progress.ready ? 'cursor-pointer' : 'cursor-wait'}`}
    >
      {/* Top hairline */}
      <div className="w-full max-w-2xl flex items-center justify-between text-xs tracking-[0.22em] uppercase text-[#E9EEF2]/55">
        <span>Orbital Highway Telemetry</span>
        <span>3500m Circuit</span>
      </div>

      {/* Centered Logo + Thin Progress Bar */}
      <div className="w-full max-w-xl flex flex-col items-center text-center my-auto">
        <div className="w-24 h-px bg-[#3FD0B6]/60 mb-4 [@media(max-height:540px)]:mb-2" />
        <h1 className="font-display text-4xl sm:text-6xl [@media(max-height:540px)]:text-3xl font-extrabold tracking-[0.22em] text-[#E9EEF2] leading-none">
          NOVA <span className="text-[#3FD0B6]">DRIFT</span>
        </h1>
        <p className="mt-2.5 [@media(max-height:540px)]:mt-1.5 text-xs sm:text-sm tracking-[0.28em] uppercase text-[#E9EEF2]/65">
          Deep Space Hypercar Grand Prix
        </p>

        {/* Progress Bar + Real Setup Percentage */}
        <div className="w-full max-w-md mt-8 [@media(max-height:540px)]:mt-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-[#E9EEF2]/75 tracking-wide truncate pr-3">
              {progress.stepLabel}
            </span>
            <span className="font-display font-bold text-[#3FD0B6] tabular-nums shrink-0">
              {progress.percent}%
            </span>
          </div>
          <div className="w-full h-[2px] bg-[#E9EEF2]/15 overflow-hidden">
            <div
              className="h-full bg-[#3FD0B6] transition-[width] duration-200 ease-out"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>

        {/* Ready Prompt */}
        <div className="mt-7 [@media(max-height:540px)]:mt-4 min-h-[46px] flex items-center justify-center">
          {progress.ready ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onContinue();
              }}
              className="clip-chamfer-sm px-8 py-3 bg-[#0F2A22]/90 border border-[#3FD0B6] font-display text-xs sm:text-sm font-bold tracking-[0.24em] uppercase text-[#E9EEF2] hover:bg-[#3FD0B6] hover:text-[#070B14] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] focus-visible:outline-offset-2"
            >
              Press Enter / Tap to Start
            </button>
          ) : (
            <span className="text-xs tracking-[0.2em] uppercase text-[#E9EEF2]/45">
              Preparing Orbital Grid
            </span>
          )}
        </div>
      </div>

      {/* Bottom Rotating Driving Tip */}
      <div className="w-full max-w-xl text-center border-t border-white/10 pt-3 [@media(max-height:540px)]:pt-2">
        <p className="text-xs sm:text-sm text-[#E9EEF2]/80 leading-relaxed">
          <span className="text-[#E8A24A] font-semibold uppercase tracking-wider mr-2">
            Pilot Tip:
          </span>
          {DRIVING_TIPS[tipIndex]}
        </p>
      </div>
    </div>
  );
};
