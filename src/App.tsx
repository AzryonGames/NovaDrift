/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NovaDriftEngine } from './game/engine';
import {
  CarModelId,
  Difficulty,
  HudSnapshot,
  LoadingProgress,
  MenuScreen,
  PLAYER_COLORS,
  RaceMode,
  TrackId,
} from './game/types';
import { FinishScreen } from './game/ui/FinishScreen';
import { GarageScreen } from './game/ui/GarageScreen';
import { HowToPlayScreen } from './game/ui/HowToPlayScreen';
import { LoadingScreen } from './game/ui/LoadingScreen';
import { MainMenu, MainMenuAction } from './game/ui/MainMenu';
import { PauseModal } from './game/ui/PauseModal';
import { RaceHUD } from './game/ui/RaceHUD';
import { RaceSetupScreen } from './game/ui/RaceSetupScreen';

export default function App() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NovaDriftEngine | null>(null);

  const [loadingProgress, setLoadingProgress] = useState<LoadingProgress>({
    percent: 0,
    stepLabel: 'Initializing WebGL & cosmic lighting',
    ready: false,
  });
  const [loadingFading, setLoadingFading] = useState(false);
  const [menuScreen, setMenuScreen] = useState<MenuScreen>('loading');
  const [screenTransitioning, setScreenTransitioning] = useState(false);

  const [selectedColorHex, setSelectedColorHex] = useState<string>(PLAYER_COLORS[0].hex);
  const [selectedColorValue, setSelectedColorValue] = useState<number>(PLAYER_COLORS[0].value);
  const [carModelId, setCarModelId] = useState<CarModelId>('valkyrie');
  const [trackId, setTrackId] = useState<TrackId>('meridian');
  const [raceMode, setRaceMode] = useState<RaceMode>('single');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [hud, setHud] = useState<HudSnapshot | null>(null);

  const garageBackupRef = useRef<{
    carModelId: CarModelId;
    colorHex: string;
    colorValue: number;
  }>({
    carModelId: 'valkyrie',
    colorHex: PLAYER_COLORS[0].hex,
    colorValue: PLAYER_COLORS[0].value,
  });

  const dragStateRef = useRef<{ active: boolean; lastX: number }>({
    active: false,
    lastX: 0,
  });

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    const engine = new NovaDriftEngine(
      host,
      (snapshot) => {
        setHud(snapshot);
      },
      (progress) => {
        setLoadingProgress(progress);
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine camera preset synced with current menu screen
  useEffect(() => {
    engineRef.current?.setMenuScreen(menuScreen);
  }, [menuScreen]);

  const navigateMenuScreen = useCallback((next: MenuScreen) => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setMenuScreen(next);
      return;
    }
    setScreenTransitioning(true);
    window.setTimeout(() => {
      setMenuScreen(next);
      setScreenTransitioning(false);
    }, 170);
  }, []);

  const handleLoadingContinue = useCallback(() => {
    if (!loadingProgress.ready || loadingFading) return;
    const engine = engineRef.current;
    engine?.audio.unlock();
    engine?.audio.playUiClick();

    setLoadingFading(true);
    setMenuScreen('home');
    engine?.setMenuScreen('home');

    window.setTimeout(() => {
      setLoadingFading(false);
    }, 420);
  }, [loadingProgress.ready, loadingFading]);

  const handleHoverSound = useCallback(() => {
    engineRef.current?.audio.playUiHover();
  }, []);

  const handleClickSound = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playUiClick();
  }, []);

  const handleBackSound = useCallback(() => {
    engineRef.current?.audio.unlock();
    engineRef.current?.audio.playUiBack();
  }, []);

  const handleMainMenuNavigate = useCallback(
    (action: MainMenuAction) => {
      if (action === 'race') {
        setRaceMode('single');
        engineRef.current?.setRaceMode('single');
        navigateMenuScreen('setup');
      } else if (action === 'championship') {
        setRaceMode('championship');
        engineRef.current?.setRaceMode('championship');
        navigateMenuScreen('setup');
      } else if (action === 'garage') {
        garageBackupRef.current = {
          carModelId,
          colorHex: selectedColorHex,
          colorValue: selectedColorValue,
        };
        navigateMenuScreen('garage');
      } else if (action === 'howto') {
        navigateMenuScreen('howto');
      }
    },
    [carModelId, selectedColorHex, selectedColorValue, navigateMenuScreen]
  );

  const handleSelectColor = useCallback((hex: string, value: number) => {
    setSelectedColorHex(hex);
    setSelectedColorValue(value);
    engineRef.current?.setPlayerColor(hex, value);
  }, []);

  const handleSelectCarModel = useCallback((modelId: CarModelId) => {
    setCarModelId(modelId);
    engineRef.current?.setCarModel(modelId);
  }, []);

  const handleGarageConfirm = useCallback(() => {
    navigateMenuScreen('home');
  }, [navigateMenuScreen]);

  const handleGarageBack = useCallback(() => {
    const backup = garageBackupRef.current;
    setCarModelId(backup.carModelId);
    setSelectedColorHex(backup.colorHex);
    setSelectedColorValue(backup.colorValue);
    engineRef.current?.setCarModel(backup.carModelId);
    engineRef.current?.setPlayerColor(backup.colorHex, backup.colorValue);
    navigateMenuScreen('home');
  }, [navigateMenuScreen]);

  const handleSelectTrack = useCallback((nextTrack: TrackId) => {
    setTrackId(nextTrack);
    engineRef.current?.setTrackId(nextTrack);
  }, []);

  const handleSelectDifficulty = useCallback((diff: Difficulty) => {
    setDifficulty(diff);
    engineRef.current?.setDifficulty(diff);
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCamera();
  }, []);

  const handleStartSession = useCallback(() => {
    engineRef.current?.startNewSession();
  }, []);

  const handleRestartRace = useCallback(() => {
    engineRef.current?.startRace();
  }, []);

  const handleNextChampionshipRace = useCallback(() => {
    engineRef.current?.nextChampionshipRace();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseRace();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeRace();
  }, []);

  const handleMainMenu = useCallback(() => {
    setMenuScreen('home');
    engineRef.current?.setMenuScreen('home');
    engineRef.current?.returnToMenu();
  }, []);

  // Drag-to-rotate car & mouse parallax in menu showroom
  const handleStagePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (menuScreen === 'loading') return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select')) return;
    dragStateRef.current.active = true;
    dragStateRef.current.lastX = e.clientX;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, [menuScreen]);

  const handleStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const engine = engineRef.current;
    if (!engine) return;

    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    const nx = (e.clientX / w) * 2 - 1;
    const ny = -((e.clientY / h) * 2 - 1);
    engine.setPointerParallax(nx, ny);

    if (dragStateRef.current.active) {
      const dx = e.clientX - dragStateRef.current.lastX;
      dragStateRef.current.lastX = e.clientX;
      engine.addShowroomDrag(dx);
    }
  }, []);

  const handleStagePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  }, []);

  const engine = engineRef.current;
  const inMenu = !hud || hud.phase === 'menu';

  return (
    <div
      onPointerMove={inMenu && menuScreen !== 'loading' ? handleStagePointerMove : undefined}
      className="relative w-full h-full overflow-hidden bg-[#070B14]"
    >
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

      {/* Interactive Showroom Drag Layer (behind UI buttons) */}
      {inMenu && menuScreen !== 'loading' && (
        <div
          onPointerDown={handleStagePointerDown}
          onPointerUp={handleStagePointerUp}
          onPointerCancel={handleStagePointerUp}
          className="fixed inset-0 z-10 cursor-grab active:cursor-grabbing"
          aria-hidden="true"
        />
      )}

      {/* Screen 1: Loading */}
      {(menuScreen === 'loading' || loadingFading) && (
        <LoadingScreen
          progress={loadingProgress}
          fadingOut={loadingFading}
          onContinue={handleLoadingContinue}
        />
      )}

      {/* Menu Sub-Screens (Smooth 300ms opacity/translate transition) */}
      {inMenu && menuScreen !== 'loading' && (
        <div
          className={`fixed inset-0 z-20 pointer-events-none transition-all duration-300 ease-out ${
            screenTransitioning ? 'opacity-0 translate-y-1.5' : 'opacity-100 translate-y-0'
          }`}
        >
          {menuScreen === 'home' && hud && (
            <MainMenu
              carModelId={carModelId}
              selectedColorHex={selectedColorHex}
              trackId={trackId}
              raceMode={raceMode}
              difficulty={difficulty}
              muted={hud.muted}
              onNavigate={handleMainMenuNavigate}
              onToggleMute={handleToggleMute}
              onHoverSound={handleHoverSound}
              onClickSound={handleClickSound}
            />
          )}

          {menuScreen === 'garage' && hud && (
            <GarageScreen
              carModelId={carModelId}
              selectedColorHex={selectedColorHex}
              muted={hud.muted}
              onSelectCarModel={handleSelectCarModel}
              onSelectColor={handleSelectColor}
              onConfirm={handleGarageConfirm}
              onBack={handleGarageBack}
              onToggleMute={handleToggleMute}
              onHoverSound={handleHoverSound}
              onClickSound={handleClickSound}
              onBackSound={handleBackSound}
            />
          )}

          {menuScreen === 'setup' && hud && (
            <RaceSetupScreen
              raceMode={raceMode}
              trackId={trackId}
              difficulty={difficulty}
              muted={hud.muted}
              onSelectTrack={handleSelectTrack}
              onSelectDifficulty={handleSelectDifficulty}
              onStartRace={handleStartSession}
              onBack={() => navigateMenuScreen('home')}
              onToggleMute={handleToggleMute}
              onHoverSound={handleHoverSound}
              onClickSound={handleClickSound}
              onBackSound={handleBackSound}
            />
          )}

          {menuScreen === 'howto' && hud && (
            <HowToPlayScreen
              muted={hud.muted}
              onBack={() => navigateMenuScreen('home')}
              onToggleMute={handleToggleMute}
              onHoverSound={handleHoverSound}
              onClickSound={handleClickSound}
              onBackSound={handleBackSound}
            />
          )}
        </div>
      )}

      {/* In-Race HUD */}
      {hud && (hud.phase === 'countdown' || hud.phase === 'racing') && engine && (
        <RaceHUD
          hud={hud}
          input={engine.input}
          onToggleCamera={handleToggleCamera}
          onToggleMute={handleToggleMute}
          onPause={handlePause}
        />
      )}

      {/* Pause Modal */}
      {hud && hud.phase === 'paused' && (
        <PauseModal
          cameraMode={hud.cameraMode}
          muted={hud.muted}
          trackName={hud.trackName}
          championshipLabel={
            hud.championship.active
              ? `Cup Race ${hud.championship.raceIndex + 1}/${hud.championship.totalRaces}`
              : undefined
          }
          onResume={handleResume}
          onRestart={handleRestartRace}
          onMainMenu={handleMainMenu}
          onToggleCamera={handleToggleCamera}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Finish Screen */}
      {hud && hud.phase === 'finished' && (
        <FinishScreen
          hud={hud}
          onRestartRace={handleRestartRace}
          onNextChampionshipRace={handleNextChampionshipRace}
          onNewChampionship={handleStartSession}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
