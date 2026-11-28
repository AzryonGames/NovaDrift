import React, { useEffect } from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';

interface HowToPlayScreenProps {
  muted: boolean;
  onBack: () => void;
  onToggleMute: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
  onBackSound: () => void;
}

export const HowToPlayScreen: React.FC<HowToPlayScreenProps> = ({
  muted,
  onBack,
  onToggleMute,
  onHoverSound,
  onClickSound,
  onBackSound,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter') {
        e.preventDefault();
        onBackSound();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack, onBackSound]);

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
              HOW TO PLAY
            </h2>
            <p className="text-xs text-[#E9EEF2]/60 mt-1 [@media(max-height:540px)]:hidden">
              Driving controls, race tactics & shield systems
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

      {/* Left Content Panel (keeps 3D car visible on desktop right) */}
      <div className="pointer-events-auto w-full md:max-w-[650px] mt-auto md:my-auto [@media(max-height:540px)]:my-auto clip-chamfer bg-[#070B14]/86 border border-[#3FD0B6]/25 p-4 sm:p-6 [@media(max-height:540px)]:p-3 flex flex-col gap-3 sm:gap-4 [@media(max-height:540px)]:gap-2">
        <div>
          <h3 className="font-display text-xs sm:text-sm font-bold tracking-widest uppercase text-[#3FD0B6] mb-2 [@media(max-height:540px)]:mb-1.5">
            Controls
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 sm:gap-y-2 text-xs">
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Accelerate</span>
              <span className="font-semibold text-[#E9EEF2]">W / ↑</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Brake / Rev</span>
              <span className="font-semibold text-[#E9EEF2]">S / ↓</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Steer</span>
              <span className="font-semibold text-[#E9EEF2]">A D / ← →</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Drift (+Nitro)</span>
              <span className="font-semibold text-[#E8A24A]">SPACE</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Nitro Boost</span>
              <span className="font-semibold text-[#3FD0B6]">SHIFT</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Power-Up</span>
              <span className="font-semibold text-[#3FD0B6]">E</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Camera</span>
              <span className="font-semibold text-[#E9EEF2]">C</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Recenter</span>
              <span className="font-semibold text-[#E9EEF2]">R</span>
            </div>
            <div className="flex items-center justify-between border-b border-white/10 pb-1">
              <span className="text-[#E9EEF2]/70">Pause</span>
              <span className="font-semibold text-[#E9EEF2]">P / ESC</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 border-t border-white/10 pt-2.5 text-xs leading-relaxed text-[#E9EEF2]/80">
          <div>
            <div className="font-semibold text-[#E9EEF2] mb-0.5">Drift & Slipstream</div>
            <p>
              Hold SPACE into sharp corners to charge Nitro. Draft behind rivals for Slipstream speed.
            </p>
          </div>
          <div>
            <div className="font-semibold text-[#E9EEF2] mb-0.5">Shield & Hazards</div>
            <p>
              Debris and barriers drain Shield; green pads restore +40%. At 0%, speed drops for 2s.
            </p>
          </div>
          <div className="[@media(max-height:540px)]:hidden">
            <div className="font-semibold text-[#E9EEF2] mb-0.5">Power-Up Pickups (E)</div>
            <p>
              Collect crystals for Shield (+50% & immunity), Turbo overdrive, or EMP to slow the car ahead.
            </p>
          </div>
          <div className="[@media(max-height:540px)]:hidden">
            <div className="font-semibold text-[#E9EEF2] mb-0.5">Touch Controls</div>
            <p>
              Touch devices auto-accelerate and provide multi-touch steer, brake, drift, nitro, and item pads.
            </p>
          </div>
        </div>
      </div>

      <div className="hidden md:block [@media(max-height:540px)]:hidden text-xs text-[#E9EEF2]/50">
        Press Esc or Back to return to Main Menu
      </div>
    </div>
  );
};
