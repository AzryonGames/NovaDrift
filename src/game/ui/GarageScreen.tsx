import React, { useEffect } from 'react';
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Volume2, VolumeX } from 'lucide-react';
import { CAR_MODELS, CarModelId, PLAYER_COLORS } from '../types';

interface GarageScreenProps {
  carModelId: CarModelId;
  selectedColorHex: string;
  muted: boolean;
  onSelectCarModel: (modelId: CarModelId) => void;
  onSelectColor: (hex: string, value: number) => void;
  onConfirm: () => void;
  onBack: () => void;
  onToggleMute: () => void;
  onHoverSound: () => void;
  onClickSound: () => void;
  onBackSound: () => void;
}

export const GarageScreen: React.FC<GarageScreenProps> = ({
  carModelId,
  selectedColorHex,
  muted,
  onSelectCarModel,
  onSelectColor,
  onConfirm,
  onBack,
  onToggleMute,
  onHoverSound,
  onClickSound,
  onBackSound,
}) => {
  const currentIdx = Math.max(
    0,
    CAR_MODELS.findIndex((c) => c.id === carModelId)
  );
  const currentCar = CAR_MODELS[currentIdx];
  const currentColor = PLAYER_COLORS.find((c) => c.hex === selectedColorHex) ?? PLAYER_COLORS[0];

  const cycleCar = (dir: -1 | 1) => {
    const nextIdx = (currentIdx + dir + CAR_MODELS.length) % CAR_MODELS.length;
    onClickSound();
    onSelectCarModel(CAR_MODELS[nextIdx].id);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        const nextIdx = (currentIdx - 1 + CAR_MODELS.length) % CAR_MODELS.length;
        onClickSound();
        onSelectCarModel(CAR_MODELS[nextIdx].id);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        const nextIdx = (currentIdx + 1) % CAR_MODELS.length;
        onClickSound();
        onSelectCarModel(CAR_MODELS[nextIdx].id);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        onClickSound();
        onConfirm();
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onBackSound();
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [currentIdx, onSelectCarModel, onConfirm, onBack, onClickSound, onBackSound]);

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
              GARAGE
            </h2>
            <p className="text-xs text-[#E9EEF2]/60 mt-1 [@media(max-height:540px)]:hidden">
              Drag car to inspect · ← → switch chassis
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

      {/* Middle Row: Open Center for 3D Car + Right Stats & Livery Panel */}
      <div className="flex flex-col md:flex-row [@media(max-height:540px)]:flex-row md:items-center [@media(max-height:540px)]:items-center md:justify-end [@media(max-height:540px)]:justify-end my-auto gap-3">
        <div className="pointer-events-auto w-full md:w-80 lg:w-[340px] [@media(max-height:540px)]:w-72 mt-auto md:mt-0 [@media(max-height:540px)]:mt-0 clip-chamfer bg-[#070B14]/84 border border-[#3FD0B6]/25 p-4 sm:p-5 [@media(max-height:540px)]:p-3">
          <div className="flex items-baseline justify-between gap-2 border-b border-white/10 pb-2.5 [@media(max-height:540px)]:pb-1.5">
            <div>
              <h3 className="font-display text-lg sm:text-2xl [@media(max-height:540px)]:text-base font-bold tracking-wider text-[#E9EEF2]">
                {currentCar.name}
              </h3>
              <p className="text-xs text-[#3FD0B6] mt-0.5 truncate">{currentCar.tagline}</p>
            </div>
            <span className="font-display text-xs font-bold text-[#E9EEF2]/50 tabular-nums shrink-0">
              0{currentIdx + 1}/0{CAR_MODELS.length}
            </span>
          </div>

          {/* Animated Stat Bars (Visual differentiation only; physics remain +-3%) */}
          <div className="space-y-2.5 sm:space-y-3 [@media(max-height:540px)]:space-y-1.5 my-3 sm:my-4 [@media(max-height:540px)]:my-2">
            {[
              {
                label: 'Top Speed',
                value: currentCar.speedRating,
                color: '#3FD0B6',
                detail: `${Math.round(320 * currentCar.speedMult)} km/h`,
              },
              {
                label: 'Cornering',
                value: currentCar.handlingRating,
                color: '#E8A24A',
                detail: `${Math.round(currentCar.handlingMult * 100)}% grip`,
              },
              {
                label: 'Nitro Output',
                value: currentCar.nitroRating,
                color: '#4F7A5A',
                detail: `${Math.round(currentCar.nitroMult * 100)}% eff`,
              },
            ].map((stat) => (
              <div key={stat.label}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-[#E9EEF2]/80 font-medium">{stat.label}</span>
                  <span className="text-[#E9EEF2] font-semibold tabular-nums">{stat.detail}</span>
                </div>
                <div className="w-full h-2 [@media(max-height:540px)]:h-1.5 bg-[#12171F] border border-white/10 overflow-hidden">
                  <div
                    className="h-full origin-left transition-transform duration-400 ease-out"
                    style={{
                      width: '100%',
                      transform: `scaleX(${stat.value / 100})`,
                      backgroundColor: stat.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Hull Livery Swatches */}
          <div className="border-t border-white/10 pt-2.5 [@media(max-height:540px)]:pt-2">
            <div className="flex items-center justify-between text-xs mb-2 [@media(max-height:540px)]:mb-1.5">
              <span className="text-[#E9EEF2]/65 uppercase tracking-wider">Hull Livery</span>
              <span className="font-semibold text-[#E9EEF2]">{currentColor.name}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              {PLAYER_COLORS.map((c) => {
                const active = selectedColorHex === c.hex;
                return (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => {
                      onClickSound();
                      onSelectColor(c.hex, c.value);
                    }}
                    onMouseEnter={onHoverSound}
                    title={c.name}
                    aria-label={c.name}
                    className={`w-7 h-7 sm:w-8 sm:h-8 [@media(max-height:540px)]:w-6 [@media(max-height:540px)]:h-6 rounded-full transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] ${
                      active
                        ? 'scale-110 ring-2 ring-[#E9EEF2] ring-offset-2 ring-offset-[#070B14]'
                        : 'opacity-80 hover:opacity-100 hover:scale-105'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Row: Left/Right Arrows + 3 Car Cards + Confirm / Back */}
      <div className="pointer-events-auto flex flex-col lg:flex-row [@media(max-height:540px)]:flex-row items-stretch lg:items-center [@media(max-height:540px)]:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 flex-1">
          <button
            type="button"
            onClick={() => cycleCar(-1)}
            onMouseEnter={onHoverSound}
            aria-label="Previous Car"
            className="clip-chamfer-sm w-11 h-12 sm:h-16 [@media(max-height:540px)]:h-10 flex items-center justify-center bg-[#12171F]/88 border border-white/15 hover:border-[#3FD0B6] text-[#E9EEF2] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 flex-1 max-w-2xl">
            {CAR_MODELS.map((car) => {
              const active = car.id === carModelId;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => {
                    onClickSound();
                    onSelectCarModel(car.id);
                  }}
                  onMouseEnter={onHoverSound}
                  className={`clip-chamfer-sm px-2.5 py-2 sm:px-4 sm:py-3 [@media(max-height:540px)]:py-1.5 text-left border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6] ${
                    active
                      ? 'bg-[#0F2A22]/90 border-[#3FD0B6]'
                      : 'bg-[#12171F]/82 border-white/12 hover:border-white/35'
                  }`}
                >
                  <div className="font-display text-xs sm:text-sm font-bold tracking-wider text-[#E9EEF2] truncate">
                    {car.name}
                  </div>
                  <div className="text-xs text-[#E9EEF2]/65 truncate mt-0.5 hidden sm:block [@media(max-height:540px)]:hidden">
                    {car.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => cycleCar(1)}
            onMouseEnter={onHoverSound}
            aria-label="Next Car"
            className="clip-chamfer-sm w-11 h-12 sm:h-16 [@media(max-height:540px)]:h-10 flex items-center justify-center bg-[#12171F]/88 border border-white/15 hover:border-[#3FD0B6] text-[#E9EEF2] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>

        {/* Confirm & Back */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onBackSound();
              onBack();
            }}
            onMouseEnter={onHoverSound}
            className="clip-chamfer-sm h-11 sm:h-12 [@media(max-height:540px)]:h-10 px-4 sm:px-5 bg-[#12171F]/88 border border-white/20 hover:border-white/45 text-xs font-bold uppercase tracking-widest text-[#E9EEF2] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#3FD0B6]"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => {
              onClickSound();
              onConfirm();
            }}
            onMouseEnter={onHoverSound}
            className="clip-chamfer-sm h-11 sm:h-12 [@media(max-height:540px)]:h-10 px-6 sm:px-7 bg-[#3FD0B6] hover:brightness-110 text-[#070B14] font-display text-xs sm:text-sm font-bold uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer flex-1 lg:flex-initial focus-visible:outline-2 focus-visible:outline-[#E9EEF2]"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Confirm</span>
          </button>
        </div>
      </div>
    </div>
  );
};
