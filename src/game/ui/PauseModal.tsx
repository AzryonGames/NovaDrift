import React from 'react';
import { Camera, Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { CameraMode } from '../types';

interface PauseModalProps {
  cameraMode: CameraMode;
  muted: boolean;
  trackName: string;
  championshipLabel?: string;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  cameraMode,
  muted,
  trackName,
  championshipLabel,
  onResume,
  onRestart,
  onMainMenu,
  onToggleCamera,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-30 bg-[#070B14]/82 flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#12171F] border border-[#3FD0B6]/35 p-6 shadow-2xl">
        <h2 className="text-2xl font-bold tracking-[0.2em] uppercase text-[#E9EEF2] text-center mb-1">
          Race Paused
        </h2>
        <p className="text-xs uppercase tracking-[0.2em] text-[#3FD0B6] text-center mb-6">
          {championshipLabel ? `${championshipLabel} · ${trackName}` : trackName}
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-[#3FD0B6] text-[#070B14] font-bold tracking-widest uppercase flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Resume</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 rounded-xl bg-[#070B14] border border-white/15 text-[#E9EEF2] font-semibold tracking-wider uppercase text-sm flex items-center justify-center gap-2 hover:border-[#3FD0B6]/60 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#3FD0B6]" />
            <span>Restart Race</span>
          </button>

          <div className="grid grid-cols-2 gap-2 my-1">
            <button
              type="button"
              onClick={onToggleCamera}
              className="py-2 rounded-lg bg-[#070B14] border border-white/15 text-xs font-semibold uppercase text-[#E9EEF2] flex flex-col items-center gap-1 hover:border-[#3FD0B6]/60 cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#3FD0B6]" />
              <span>{cameraMode}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              className="py-2 rounded-lg bg-[#070B14] border border-white/15 text-xs font-semibold uppercase text-[#E9EEF2] flex flex-col items-center gap-1 hover:border-[#3FD0B6]/60 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#E8A24A]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#3FD0B6]" />
              )}
              <span>{muted ? 'Muted' : 'Audio'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 rounded-xl bg-transparent border border-white/15 text-[#E9EEF2]/80 font-semibold tracking-wider uppercase text-sm flex items-center justify-center gap-2 hover:text-[#E9EEF2] hover:border-white/35 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
};
